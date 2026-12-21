import { randomUUID } from 'node:crypto';
import { Socket } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';

const outbound = vi.hoisted(() => vi.fn((): never => {
  throw new Error('Outbound request blocked in containment test');
}));
vi.mock('axios', () => ({ default: Object.assign(outbound, { get: outbound, post: outbound }) }));

const rows = new Map<string, object>();
const cache = new Map<string, string>();
vi.mock('../src/core/redis', () => ({
  redis: {
    get: async (key: string) => cache.get(key),
    set: async (key: string, value: string) => cache.set(key, value),
    rateLimit: (...args: any[]) => args.at(-1)(null, [1, 60000]),
    rateLimitRead: vi.fn(),
  },
}));
vi.mock('../src/core/prisma', () => ({
  prisma: { url: {
    create: async ({ data }: { data: { originalUrl: string; shortCode: string } }) =>
      {
        const row = { ...data, id: randomUUID(), createdAt: new Date() };
        rows.set(data.shortCode, row);
        return row;
      },
    findUnique: async ({ where }: { where: { shortCode: string } }) => rows.get(where.shortCode),
    update: vi.fn().mockResolvedValue({}),
  } },
}));

const key = randomUUID();
const scenarios = [
  ['default', undefined, undefined],
  ['production', 'production', 'true'],
  ['malformed', 'unexpected', 'invalid'],
] as const;

describe.each(scenarios)('%s containment', (_, mode, flag) => {
  let app: FastifyInstance;

  beforeAll(async () => {
    vi.resetModules();
    vi.stubEnv('NODE_ENV', mode);
    // Sentinel values only. The service intentionally defines no enable switch.
    vi.stubEnv('ENABLE_CHAOS', flag);
    vi.stubEnv('ENABLE_ATLAS', flag);
    vi.stubEnv('COHERE_API_KEY', randomUUID());
    vi.stubEnv('API_KEY', key);
    vi.stubGlobal('fetch', outbound);
    vi.spyOn(Socket.prototype, 'connect').mockImplementation(outbound);
    const { buildApp } = await import('../src/app');
    app = buildApp();
    await app.ready();
  }, 30000);

  afterAll(async () => {
    try {
      await app?.close();
      expect(outbound.mock.calls.length).toBe(0);
    } finally {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
      app?.metrics?.client.register.clear();
      cache.clear();
      rows.clear();
    }
  });

  it('initializes without outbound requests', () => {
    expect(outbound.mock.calls.length).toBe(0);
  });

  // Check exact registrations without dispatching to any experimental handler.
  it('excludes fault handlers while keeping the redirect route', () => {
    expect(app.hasRoute({ method: 'GET', url: '/:code' })).toBe(true);
    for (const name of ['cpu-spike', 'latency', 'error']) {
      expect(app.hasRoute({ method: 'GET', url: '/api/v1/chaos/' + name })).toBe(false);
    }
  });

  it('excludes experimental analysis', () => {
    expect(app.hasRoute({ method: 'GET', url: '/api/v1/atlas/analyze' })).toBe(false);
  });

  it.each(['/', '/index.html'])('serves an inert dashboard at %s', async (url) => {
    const response = await app.inject({ method: 'GET', url });
    expect(response.statusCode).toBe(200);
    expect(response.body).toContain('Fault injection is disabled');
    expect(response.body).toContain('AI diagnostics are disabled');
    expect(response.body).not.toMatch(/<(script|button|form|iframe|a)\b|\son\w+\s*=|innerHTML|marked\.parse|\/api\/v1\/(chaos|atlas)/i);
  });

  it('preserves health', async () => {
    const response = await app.inject({ method: 'GET', url: '/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ status: 'ok', timestamp: expect.any(String) });
  });

  it('creates a link and redirects to the original destination', async () => {
    const originalUrl = 'https://example.com/path';
    const created = await app.inject({
      method: 'POST', url: '/api/v1/urls',
      headers: { 'x-api-key': key }, payload: { originalUrl },
    });
    expect(created.statusCode).toBe(201);
    const { shortCode } = created.json().data;
    expect(shortCode).toMatch(/^[a-zA-Z0-9]{7}$/);
    const redirect = await app.inject({ method: 'GET', url: '/' + shortCode });
    expect(redirect.statusCode).toBe(302);
    expect(redirect.headers.location).toBe(originalUrl);
  });
});
