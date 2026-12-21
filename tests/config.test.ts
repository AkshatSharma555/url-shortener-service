import { describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { databaseUrl, loadConfig, readConfig } from '../src/core/config';
import { destination } from '../src/modules/urls/url.schema';

const env = { API_KEY: randomUUID(), DATABASE_URL: 'postgresql://db/test', REDIS_URL: 'redis://cache' };
describe('configuration', () => {
  it('defaults to loopback and permits explicit container binding', () => {
    expect(readConfig(env).HOST).toBe('127.0.0.1');
    expect(readConfig({ ...env, HOST: '0.0.0.0' }).HOST).toBe('0.0.0.0');
  });
  it('loads dotenv before parsing and preserves process overrides', () => {
    for (const [k,v] of Object.entries({...env, PORT:'3210', NODE_ENV:'test'})) vi.stubEnv(k,v);
    vi.stubEnv('HOST', undefined);
    vi.stubEnv('RATE_LIMIT_MAX', undefined);
    try {
      expect(loadConfig('.env.example')).toMatchObject({PORT:3210, API_KEY:env.API_KEY, NODE_ENV:'test'});
      expect(process.env.HOST).toBe('127.0.0.1');
      expect(process.env.RATE_LIMIT_MAX).toBe('5');
    } finally { vi.unstubAllEnvs(); }
  });
  it.each(['API_KEY','HOST','PORT','DATABASE_URL','REDIS_URL','NODE_ENV','RATE_LIMIT_MAX','CORS_ORIGINS','RATE_LIMIT_WINDOW_MS'])('rejects invalid %s safely', field => {
    expect(() => readConfig({...env,[field]:'bad value'})).toThrow(new Error('Invalid configuration fields: '+field));
  });
  it('requires stores and authentication', () => {
    expect(() => readConfig({})).toThrow(/API_KEY.*DATABASE_URL.*REDIS_URL/);
  });
  it('forces bounded Prisma settings', () => {
    const url = new URL(databaseUrl(env.DATABASE_URL+'?socket_timeout=0&schema=test'));
    expect(url.searchParams.get('socket_timeout')).toBe('8');
    expect(url.searchParams.get('schema')).toBe('test');
  });
});
it.each(['ftp://example.org','javascript:void(0)','https://a:b@example.org','http://@host','https:///host','https://','http://a b', 'http://a\nb',null])('rejects invalid input %#', value => {
  expect(destination.safeParse(value).success).toBe(false);
});
it.each(['http://localhost:3010/x','https://example.org/a?q=test#frag'])('accepts HTTP(S) %#', value => {
  expect(destination.parse(' '+value+' ')).toBe(value);
});
