import { randomUUID } from 'node:crypto';
import { afterAll, expect, it, vi } from 'vitest';

const constructors = vi.hoisted(() => ({ redis: vi.fn(), prisma: vi.fn() }));
vi.mock('ioredis', () => ({
  default: class {
    constructor(_url: string, options: unknown) { constructors.redis(options); }
    on() {}
  },
}));
vi.mock('@prisma/client', () => ({
  PrismaClient: class {
    constructor(options: { datasourceUrl: string }) {
      constructors.prisma(new URL(options.datasourceUrl).searchParams);
    }
  },
}));

afterAll(() => vi.unstubAllEnvs());
it('validates before loading clients and bounds both drivers', async () => {
  const { readConfig } = await import('../src/core/config');
  const env = { API_KEY: randomUUID(), REDIS_URL: 'redis://cache', DATABASE_URL: 'postgresql://db/test' };
  readConfig(env);
  expect(constructors.redis).not.toHaveBeenCalled();
  expect(constructors.prisma).not.toHaveBeenCalled();
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  await import('../src/core/redis');
  await import('../src/core/prisma');
  const options = constructors.redis.mock.calls[0][0];
  expect(options).toMatchObject({
    lazyConnect: true, enableOfflineQueue: false, maxRetriesPerRequest: 0,
    autoResendUnfulfilledCommands: false, connectTimeout: 2000, commandTimeout: 1500, socketTimeout: 3000,
  });
  expect(options.retryStrategy(1)).toBe(250);
  expect(options.retryStrategy(6)).toBeNull();
  const params = constructors.prisma.mock.calls[0][0];
  expect(params.get('connect_timeout')).toBe('5');
  expect(params.get('pool_timeout')).toBe('5');
  expect(params.get('socket_timeout')).toBe('8');
});
