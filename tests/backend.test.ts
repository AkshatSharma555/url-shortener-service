import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { readHttp } from '../src/core/config';
import { shutdownOnce } from '../src/core/lifecycle';

const { redis, prisma } = vi.hoisted(() => ({
  redis: { status: 'wait', connect: vi.fn(), disconnect: vi.fn(), get: vi.fn(), set: vi.fn(), ping: vi.fn(), rateLimit: vi.fn(), rateLimitRead: vi.fn() },
  prisma: { $connect: vi.fn(), $disconnect: vi.fn(), url: { create: vi.fn(), findUnique: vi.fn(), update: vi.fn() }, $queryRaw: vi.fn() },
}));
vi.mock('../src/core/redis', () => ({ redis }));
vi.mock('../src/core/prisma', () => ({ prisma }));

const key = randomUUID();
const token = randomUUID();
const origin = 'http://localhost:5173';
const app = buildApp(readHttp({ API_KEY: key, METRICS_TOKEN: token, CORS_ORIGINS: origin, RATE_LIMIT_MAX: '2' }));
const originalUrl = 'https://example.org/path';
const url = '/api/v1/urls';
const headers = { 'x-api-key': key };
const create = (value = originalUrl) => app.inject({ method: 'POST', url, headers, payload: { originalUrl: value } });
const unavailable = new Error('private-db-detail');
beforeAll(async () => {
  await app.ready();
  expect(redis.connect).toHaveBeenCalledOnce();
  expect(prisma.$connect).toHaveBeenCalledOnce();
});
afterAll(async () => {
  const stop = shutdownOnce(() => app.close(), vi.fn());
  await Promise.all([stop(), stop()]);
  expect(redis.disconnect).toHaveBeenCalledOnce();
  expect(prisma.$disconnect).toHaveBeenCalledOnce();
  app.metrics.client.register.clear();
});
beforeEach(() => {
  vi.resetAllMocks();
  redis.rateLimit.mockImplementation((...args) => args.at(-1)(null, [1, 60000]));
  redis.get.mockResolvedValue(null);
  redis.set.mockResolvedValue('OK');
  redis.ping.mockResolvedValue('PONG');
  prisma.$queryRaw.mockResolvedValue([{result:1}]);
  prisma.url.findUnique.mockResolvedValue({ originalUrl });
  prisma.url.create.mockImplementation(async ({data}) => data);
  prisma.url.update.mockResolvedValue({});
});

it.each(['ftp://example.org','http://user@example.org','file:///tmp','bad'])('rejects invalid POST %#', async value => {
  expect((await create(value)).statusCode).toBe(400);
  expect(prisma.url.create).not.toHaveBeenCalled();
});
it('requires authentication', async () => {
  const response = await app.inject({method:'GET', url:url+'/abc'});
  expect(response.statusCode).toBe(401);
  expect(response.json()).toEqual({error:'UNAUTHORIZED'});
});
it('does not reflect malformed JSON', async () => {
  const result = await app.inject({method:'POST',url,headers:{...headers,'content-type':'application/json'},payload:'{invalid'});
  expect(result.statusCode).toBe(400);
  expect(result.json()).toEqual({error:'VALIDATION_FAILED'});
});
it.each(['/abc',url+'/abc'])('limits %s without trusting forwarding headers', async path => {
  redis.rateLimit.mockImplementation((...args) => args.at(-1)(null,[3,60000]));
  const response = await app.inject({url:path, headers:{...headers,'x-forwarded-for':'192.0.2.99'}});
  expect(response.statusCode).toBe(429);
  expect(response.json()).toEqual({error:'TOO_MANY_REQUESTS'});
  expect(response.headers['retry-after']).toBe('60');
  expect(response.headers['x-ratelimit-limit']).toBe('2');
  expect(redis.rateLimit.mock.calls[0][0]).toContain('127.0.0.1');
  expect(redis.get).not.toHaveBeenCalled();
});
it('limits creation', async () => {
  redis.rateLimit.mockImplementation((...args) => args.at(-1)(null,[3,60000]));
  expect((await create()).statusCode).toBe(429);
});
it('fails closed on limiter failure', async () => {
  redis.rateLimit.mockImplementation((...args) => args.at(-1)(unavailable));
  const response = await app.inject('/abc');
  expect(response.statusCode).toBe(503);
  expect(response.json()).toEqual({error:'SERVICE_UNAVAILABLE'});
  expect(redis.get).not.toHaveBeenCalled();
});
it('permits configured preflight', async () => {
  const response = await app.inject({method:'OPTIONS',url,headers:{origin,'access-control-request-method':'POST'}});
  expect(response.statusCode).toBe(204);
  expect(response.headers['access-control-allow-origin']).toBe(origin);
});
it('allows same origin', async () => {
  expect((await app.inject({url:'/health',headers:{host:'localhost:3000',origin:'http://localhost:3000'}})).statusCode).toBe(200);
});
it('denies other origins', async () => {
  expect((await app.inject({url,method:'POST',headers:{...headers,origin:'https://other.invalid'}})).statusCode).toBe(403);
});
it.each(['/metrics','/docs','/docs/json'])('restricts remote %s', async path => {
  expect((await app.inject({url:path,remoteAddress:'192.0.2.1'})).statusCode).toBe(403);
});
it('permits authenticated scraping', async () => {
  expect((await app.inject({url:'/metrics',remoteAddress:'192.0.2.1',headers:{authorization:'Bearer '+token}})).statusCode).toBe(200);
});
it('falls back after cache timeout and tolerates failed refill', async () => {
  redis.get.mockRejectedValue(new Error('Command timed out'));
  redis.set.mockRejectedValue(unavailable);
  const result = await app.inject('/abc');
  expect(result.statusCode).toBe(302);
  expect(result.headers.location).toBe(originalUrl);
  expect(prisma.url.findUnique).toHaveBeenCalledOnce();
});
it('preserves successful creation after cache failure', async () => {
  redis.set.mockRejectedValue(unavailable);
  expect((await create()).statusCode).toBe(201);
  expect(prisma.url.create).toHaveBeenCalledOnce();
});
it('populates cache after miss', async () => {
  expect((await app.inject('/abc')).statusCode).toBe(302);
  expect(redis.set).toHaveBeenCalledWith('url:abc',originalUrl,'EX',86400);
});
it('refuses unsafe stored URLs', async () => {
  redis.get.mockResolvedValue('ftp://example.org');
  prisma.url.findUnique.mockResolvedValue({ originalUrl: 'ftp://example.org' });
  expect((await app.inject('/abc')).statusCode).toBe(404);
});
it('hides database errors', async () => {
  prisma.url.findUnique.mockRejectedValue(unavailable);
  const response = await app.inject('/abc');
  expect(response.statusCode).toBe(503);
  expect(response.json()).toEqual({error:'SERVICE_UNAVAILABLE'});
});
it('reports readiness only with both dependencies', async () => {
  expect((await app.inject('/ready')).statusCode).toBe(200);
  prisma.$queryRaw.mockRejectedValueOnce(unavailable);
  expect((await app.inject('/ready')).statusCode).toBe(503);
  redis.ping.mockRejectedValueOnce(unavailable);
  expect((await app.inject('/ready')).statusCode).toBe(503);
  expect((await app.inject('/health')).statusCode).toBe(200);
});
it('drains once even on repeated shutdown', async () => {
  const steps: string[] = [];
  const stop = shutdownOnce(async()=>steps.push('http'),vi.fn());
  await Promise.all([stop(),stop()]);
  expect(steps).toEqual(['http']);
});
it('enforces the shutdown deadline', async () => {
  vi.useFakeTimers();
  try {
    const terminal = vi.fn();
    let finish!: () => void;
    const promise = new Promise<void>(resolve => { finish = resolve; });
    const stop = shutdownOnce(()=>promise,terminal,100);
    const pending = stop();
    vi.advanceTimersByTime(100);
    expect(terminal).toHaveBeenCalledOnce();
    finish();
    await pending;
  } finally { vi.useRealTimers(); }
});

it('keeps HTTP and dependency telemetry bounded and correlates safely', async () => {
  const marker = randomUUID();
  redis.get.mockResolvedValueOnce(originalUrl);
  const redirect = await app.inject({ url: '/' + marker.replaceAll('-', ''), headers: { 'request-id': marker } });
  expect(redirect.statusCode).toBe(302);
  expect(redirect.headers['x-request-id']).toBeTruthy();
  expect(redirect.headers['x-request-id']).not.toBe(marker);
  redis.get.mockRejectedValueOnce(new Error('Command timed out'));
  await app.inject('/timeout');
  const scrape = await app.inject({url:'/metrics',headers:{authorization:'Bearer '+token}});
  expect(scrape.statusCode).toBe(200);
  expect(scrape.body).toContain('http_requests_total{method="GET",route="/:code",status_code="302"}');
  expect(scrape.body).toContain('http_request_duration_seconds_bucket');
  expect(scrape.body).toContain('dependency_operation_duration_seconds_count{dependency="redis",operation="mirror_read",outcome="timeout"}');
  expect(scrape.body).toContain('dependency_operation_duration_seconds_count{dependency="postgresql",operation="click",outcome="success"}');
  expect(scrape.body).toContain('redis_mirror_reads_total{result="hit"}');
  for (const value of [marker.replaceAll('-', ''),token,key,originalUrl,String(redirect.headers['x-request-id'])]) {
    expect(scrape.body.includes(value)).toBe(false);
  }
});
