import { randomUUID } from 'node:crypto';
import { beforeAll, beforeEach, afterAll, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { readHttp } from '../src/core/config';
import { reserved } from '../src/modules/urls/url.schema';

const { db, redis, generate } = vi.hoisted(() => ({
  db: { create: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn(), delete: vi.fn() },
  redis: { get: vi.fn(), set: vi.fn(), del: vi.fn(), rateLimit: (...args: any[]) => args.at(-1)(null,[1,60000]), rateLimitRead: vi.fn() },
  generate: vi.fn(),
}));
vi.mock('../src/core/prisma', () => ({ prisma: { url: db } }));
vi.mock('../src/core/redis', () => ({ redis }));
vi.mock('../src/utils/base62', () => ({ generateShortCode: generate }));

const API_KEY = randomUUID();
const headers = { 'x-api-key': API_KEY, host: 'ignored.invalid' };
const api = '/api/v1/urls';
const base = 'https://gateway.example.org/go';
const app = buildApp(readHttp({ API_KEY, PUBLIC_BASE_URL: base + '///' }));
const originalUrl = 'https://example.com/';
const alias = 'Sale_01';
const item = api + '/' + alias;
const location = '/' + alias;
const create = (body: object = {originalUrl, alias}) => app.inject({method:'POST', url:api, headers, payload:body});
const patch = (payload: object) => app.inject({method:'PATCH',url:item,headers,payload});
const read = (url = item) => app.inject({url,headers});
const now = Date.parse('2030-01-01T00:00:00Z');
const iso = (ms: number) => new Date(now + ms).toISOString();
type Link = { id: string; originalUrl: string; shortCode: string; clickCount: number; expiresAt: Date | null };
const rows = new Map<string,Link>();
beforeAll(async () => { await app.ready(); });
afterAll(async () => { await app.close(); app.metrics.client.register.clear(); });
beforeEach(() => {
  vi.resetAllMocks();
  rows.clear();
  generate.mockReturnValue('abcdefg');
  redis.get.mockResolvedValue(null);
  db.create.mockImplementation(async ({data}) => {
    if (rows.has(data.shortCode)) throw { code:'P2002' };
    const row = { id: randomUUID(), createdAt: new Date(), updatedAt: new Date(), clickCount:0, ...data, expiresAt:data.expiresAt ?? null };
    rows.set(data.shortCode,row);
    return row;
  });
  db.findUnique.mockImplementation(async ({where}) => rows.get(where.shortCode));
  db.delete.mockImplementation(async ({where}) => {
    if (!rows.delete(where.shortCode)) throw {code:'P2025'};
  });
  db.update.mockImplementation(async ({where,data}) => {
    const row = rows.get(where.shortCode);
    if (!row) throw {code:'P2025'};
    if (data.clickCount) row.clickCount += data.clickCount.increment;
    else Object.assign(row,data);
    return row;
  });
});

it('uses configured gateway prefix, independent of Host and cache', async () => {
  const created = await create();
  expect(created.statusCode).toBe(201);
  const record = created.json().data;
  expect(record.shortUrl).toBe(base+location);
  for (const value of [null,originalUrl,'https://stale.example/']) {
    redis.get.mockResolvedValue(value);
    expect((await read()).json().data).toEqual(record);
  }
  expect(db.update).not.toHaveBeenCalled();
});
it.each(['ftp://bad','https://x/?q=1','https://x/#a','https://u:p@x','//example.org','https://x/../go'])('rejects malformed public prefix %#', value => {
  expect(() => readHttp({ API_KEY, PUBLIC_BASE_URL:value })).toThrow(/PUBLIC_BASE_URL/);
});
it.each([...reserved,'MeTrIcS','ab','x'.repeat(33),'bad.code','bad/alias'])('rejects reserved or invalid alias %s', async value => {
  expect((await create({originalUrl,alias:value})).statusCode).toBe(400);
  expect(db.create).not.toHaveBeenCalled();
});
it('lets the unique constraint settle concurrent alias conflicts', async () => {
  const responses = await Promise.all([create(),create()]);
  expect(responses.map(r=>r.statusCode).sort()).toEqual([201,409]);
  expect(generate).not.toHaveBeenCalled();
  expect((await create({originalUrl,alias:alias.toLowerCase()})).statusCode).toBe(201);
});
it('retries only generated collisions and accepts duplicate destinations', async () => {
  await create();
  generate.mockReturnValueOnce(alias);
  const response = await create({originalUrl});
  expect(response.statusCode).toBe(201);
  expect(response.json().data.shortCode).toBe('abcdefg');
  expect(generate).toHaveBeenCalledTimes(2);
});
it('bounds collision retries', async () => {
  await create();
  generate.mockReturnValue(alias);
  expect((await create({originalUrl})).statusCode).toBe(503);
  expect(generate).toHaveBeenCalledTimes(5);
});
it('does not retry ambiguous inserts', async () => {
  db.create.mockRejectedValue(new Error('uncertain'));
  expect((await create({originalUrl})).statusCode).toBe(503);
  expect(db.create).toHaveBeenCalledOnce();
});
it('counts one atomic increment per GET under concurrency and excludes HEAD', async () => {
  await create();
  await app.inject({method:'HEAD',url:location});
  const results = await Promise.all(Array.from({length:6},()=>app.inject(location)));
  expect(results.every(r=>r.statusCode===302)).toBe(true);
  expect(db.update).toHaveBeenCalledTimes(6);
  for (const [query] of db.update.mock.calls) {
    expect(query.data).toEqual({clickCount:{increment:1}});
    expect(query.where).toMatchObject({id:rows.get(alias)!.id,shortCode:alias,originalUrl,expiresAt:null});
  }
  expect((await read()).json().data.clickCount).toBe(6);
});
it('preserves redirects on uncertain counter writes without retry', async () => {
  await create();
  db.update.mockRejectedValue(new Error('unknown'));
  expect((await app.inject(location)).statusCode).toBe(302);
  expect(db.update).toHaveBeenCalledOnce();
});
it('rejects a concurrently replaced snapshot', async () => {
  await create();
  db.update.mockRejectedValue({code:'P2025'});
  expect((await app.inject(location)).statusCode).toBe(404);
});
it.each([-1,0,1])('enforces exact expiry boundary at offset %i', async offset => {
  const clock = vi.spyOn(Date,'now').mockReturnValue(now);
  try {
    expect((await create({originalUrl,alias,expiresAt:iso(offset)})).statusCode).toBe(201);
    redis.get.mockResolvedValue(originalUrl);
    expect((await read()).json().data.expiresAt).toBe(iso(offset));
    expect((await app.inject(location)).statusCode).toBe(offset>0 ? 302 : 410);
    expect(db.update).toHaveBeenCalledTimes(offset>0 ? 1 : 0);
  } finally { clock.mockRestore(); }
});
it('caps TTL and permits clearing expiry', async () => {
  const clock = vi.spyOn(Date,'now').mockReturnValue(now);
  try {
    await create({originalUrl,alias,expiresAt:iso(4500)});
    expect(redis.set).toHaveBeenCalledWith('url:'+alias,originalUrl,'EX',4);
    await patch({expiresAt:iso(0)});
    expect((await app.inject(location)).statusCode).toBe(410);
    expect((await patch({expiresAt:null})).json().data.expiresAt).toBeNull();
    expect((await app.inject(location)).statusCode).toBe(302);
  } finally { clock.mockRestore(); }
});
it.each(['2030-02-30T00:00:00Z','2030-01-01','bad',123])('rejects invalid expiry %#', async expiresAt => {
  expect((await create({originalUrl,expiresAt})).statusCode).toBe(400);
  expect((await patch({expiresAt})).statusCode).toBe(400);
});
it('never serves a stale target after edit or delete even when cache maintenance fails', async () => {
  await create();
  redis.get.mockResolvedValue(originalUrl);
  redis.set.mockRejectedValue(new Error());
  redis.del.mockRejectedValue(new Error());
  const changed = 'https://changed.example/';
  expect((await patch({originalUrl:changed})).json().data.clickCount).toBe(0);
  expect((await app.inject(location)).headers.location).toBe(changed);
  expect((await app.inject({url:item,method:'DELETE',headers})).statusCode).toBe(204);
  expect(redis.del).toHaveBeenCalledWith('url:'+alias);
  expect((await app.inject(location)).statusCode).toBe(404);
  expect((await read()).statusCode).toBe(404);
  expect(db.update).toHaveBeenCalledTimes(2);
});
it.each([{}, {shortCode:'new'}, {alias:'new'}, {clickCount:100}])('rejects immutable or empty patches %#', async payload => {
  expect((await patch(payload)).statusCode).toBe(400);
});
it.each(['limit=101','page=0','page=1001','status=bad','unknown=1'])('bounds list query %s', async q => {
  expect((await read(api+'?'+q)).statusCode).toBe(400);
  expect(db.findMany).not.toHaveBeenCalled();
});
it.each(['active','expired'])('passes bounded literal search and %s predicates to Prisma', async status => {
  await create();
  db.findMany.mockResolvedValue([...rows.values()]);
  const res = await read(api+'?page=2&limit=5&search=Sale_&status='+status);
  expect(res.json()).toMatchObject({page:2,limit:5,data:[{shortCode:alias,clickCount:0}]});
  const query = db.findMany.mock.calls[0][0];
  expect(query).toMatchObject({skip:5,take:5,orderBy:[{createdAt:'desc'},{id:'desc'}]});
  expect(query.where.AND[0].OR).toEqual(['shortCode','originalUrl'].map(k=>({[k]:{contains:'Sale\\_',mode:'insensitive'}})));
  if (status==='active') expect(query.where.OR).toEqual([{expiresAt:null},{expiresAt:{gt:expect.any(Date)}}]);
  else expect(query.where.expiresAt).toEqual({lte:expect.any(Date)});
  expect(db.update).not.toHaveBeenCalled();
});
it.each(['GET','POST','PATCH','DELETE'] as const)('requires a key for %s management', async method => {
  const url = method==='GET'||method==='POST'?api:item;
  expect((await app.inject({method,url})).statusCode).toBe(401);
});
it('publishes management schemas, redirect semantics and probes', async () => {
  const res = await app.inject('/docs/json');
  expect(res.statusCode).toBe(200);
  const paths = res.json().paths;
  for (const [path,methods] of [[api,['get','post']],[api+'/{code}',['get','patch','delete']]] as const) {
    for (const method of methods) {
      expect(paths[path][method].security).toEqual([{ApiKeyAuth:[]}]);
      expect(paths[path][method].responses['429']).toBeDefined();
    }
  }
  expect(paths[api].post.requestBody.content['application/json'].schema.properties.alias).toBeDefined();
  expect(paths[api].get.parameters).toHaveLength(4);
  expect(paths['/{code}'].get.responses['410']).toBeDefined();
  expect(paths['/health'].get.responses['200']).toBeDefined();
  expect(paths['/ready'].get.responses['503']).toBeDefined();
});

it('ignores an unsafe stale cache entry when the authoritative target is valid', async () => {
  await create();
  redis.get.mockResolvedValue('ftp://invalid.example');
  const res = await app.inject(location);
  expect(res.statusCode).toBe(302);
  expect(res.headers.location).toBe(originalUrl);
  expect(res.headers['cache-control']).toBe('no-store');
});
it('never counts a missing, malformed or unsafe destination', async () => {
  redis.get.mockResolvedValue(originalUrl);
  expect((await app.inject(location)).statusCode).toBe(404);
  expect((await app.inject('/bad.code')).statusCode).toBe(404);
  db.findUnique.mockResolvedValue({originalUrl:'file:///invalid'});
  expect((await app.inject(location)).statusCode).toBe(404);
  expect(db.update).not.toHaveBeenCalled();
});
it('preserves the local dashboard, docs and probe paths', async () => {
  for (const path of ['/','/index.html','/health','/docs/json']) {
    expect((await app.inject(path)).statusCode).toBe(200);
  }
  expect(db.findUnique).not.toHaveBeenCalled();
});
it('returns 404 for mutations against missing codes', async () => {
  expect((await patch({expiresAt:null})).statusCode).toBe(404);
  expect((await app.inject({url:item,method:'DELETE',headers})).statusCode).toBe(404);
});
it('rejects unverified integration targets before client import', async () => {
  const { disposableApp } = await import('./integration/disposable');
  vi.stubEnv('DATABASE_URL','postgresql://localhost/development');
  vi.stubEnv('REDIS_URL','redis://localhost:6379');
  try { await expect(disposableApp()).rejects.toThrow('Disposable test targets required'); }
  finally { vi.unstubAllEnvs(); }
});
