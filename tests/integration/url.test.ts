import { randomUUID } from 'node:crypto';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { disposableApp } from './disposable';

describe('Disposable URL stores', () => {
  let app: FastifyInstance;
  const url = '/api/v1/urls';
  const originalUrl = 'https://github.com';
  const headers = { 'x-api-key': process.env.API_KEY! };
  const alias = () => randomUUID().replaceAll('-', '');
  const create = (code?: string) => app.inject({
    method: 'POST', url, headers, payload: { originalUrl, alias: code },
  });
  beforeAll(async () => { app = await disposableApp(); });
  afterAll(async () => { await app?.close(); });

  it('rejects creation without a key', async () => {
    const response = await app.inject({method:'POST',url,payload:{originalUrl}});
    expect(response.statusCode).toBe(401);
    expect(response.json().error).toBe('UNAUTHORIZED');
  });
  it('requires successful creation', async () => {
    const response = await create();
    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body.message).toBe('URL shortened successfully');
    expect(body.data.shortCode).toMatch(/^[A-Za-z0-9]{7}$/);
    expect(body.data.originalUrl).toBe(originalUrl);
  });
  it('checks stores and concurrent alias uniqueness', async () => {
    expect((await app.inject('/ready')).statusCode).toBe(200);
    const code = alias();
    const results = await Promise.all([create(code), create(code)]);
    expect(results.map(r=>r.statusCode).sort()).toEqual([201,409]);
  });
  it('persists concurrent increments, updates, expiration and deletion', async () => {
    const { redis } = await import('../../src/core/redis');
    const code = alias();
    const path = '/' + code;
    const item = url + path;
    const key = 'url:' + code;
    expect((await create(code)).statusCode).toBe(201);
    expect(await redis.get(key)).toBe(originalUrl);
    const results = await Promise.all([app.inject(path), app.inject(path), app.inject(path)]);
    expect(results.every(r=>r.statusCode === 302)).toBe(true);
    const metadata = () => app.inject({url:item, headers});
    expect((await metadata()).json().data.clickCount).toBe(3);
    await redis.del(key);
    expect((await metadata()).json().data.clickCount).toBe(3);
    const patch = (payload: object) => app.inject({method:'PATCH',url:item,headers,payload});
    const target = 'https://example.org/updated';
    expect((await patch({originalUrl:target})).statusCode).toBe(200);
    expect(await redis.get(key)).toBe(target);
    expect((await app.inject(path)).headers.location).toBe(target);
    expect((await patch({expiresAt:'2000-01-01T00:00:00Z'})).statusCode).toBe(200);
    expect((await app.inject(path)).statusCode).toBe(410);
    expect(await redis.get(key)).toBeNull();
    expect((await metadata()).json().data.clickCount).toBe(4);
    expect((await app.inject({method:'DELETE',url:item,headers})).statusCode).toBe(204);
    expect((await app.inject(path)).statusCode).toBe(404);
  });
});
