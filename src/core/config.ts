import { readFileSync } from 'node:fs';
import { config } from 'dotenv';
import { isIP } from 'node:net';
import { z } from 'zod';

const number = (max: number) => z.string().regex(/^\d+$/).transform(Number).pipe(z.int().min(1).max(max));
const key = z.string().regex(/^[!-~]{16,256}$/);
const origin = z.string().refine(value => {
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) && url.origin === value && !value.includes('*');
  } catch { return false; }
});
const publicBase = z.string().max(2048).refine(value => {
  try {
    const url = new URL(value);
    return /^https?:\/\/[^/]/i.test(value) && !/[?#@\\\s*]/.test(value) && url.port !== '0' &&
      !url.username && !url.password && !/\/(?:\.|%2e){1,2}(?:\/|$)/i.test(value);
  } catch { return false; }
}).transform(value => new URL(value).href.replace(/\/+$/, ''));

const http = z.object({
  PUBLIC_BASE_URL: publicBase.optional(),
  PORT: number(65535).prefault('3000'),
  API_KEY: key,
  METRICS_TOKEN: key.optional(),
  RATE_LIMIT_MAX: number(10000).prefault('5'),
  RATE_LIMIT_WINDOW_MS: number(3600000).pipe(z.number().min(1000)).prefault('60000'),
  CORS_ORIGINS: z.string().default('').transform(s => s ? s.split(',').map(v => v.trim()) : []).pipe(z.array(origin)),
});
const connection = (pattern: RegExp) => z.string().refine(value => {
  try {
    const url = new URL(value);
    return pattern.test(value) && !!url.hostname && !/[\s\\#]/.test(value) &&
      url.port !== '0' && (url.protocol.startsWith('postgres') ? url.pathname.length > 1 : /^\/?\d*$/.test(url.pathname) && !url.search);
  } catch { return false; }
});
const runtime = http.extend({
  TELEMETRY_ENV: z.enum(['normal','lab','development','production','test']).optional(),
  SERVICE_INSTANCE: z.string().regex(/^[a-z0-9-]{1,40}$/).optional(),
  NODE_ENV: z.enum(['development','test','production']).default('development'),
  HOST: z.string().refine(v => v === 'localhost' || !!isIP(v)).default('127.0.0.1'),
  DATABASE_URL: connection(/^postgres(ql)?:\/\/[^/]/),
  REDIS_URL: connection(/^rediss?:\/\/[^/]/),
});

function parse<T extends z.ZodType>(schema: T, env: NodeJS.ProcessEnv): z.output<T> {
  const result = schema.safeParse(env);
  if (!result.success) {
    throw new Error('Invalid configuration fields: ' + result.error.issues.map(i => i.path[0]).join(', '));
  }
  return result.data;
}

export function readHttp(env = process.env) { return parse(http, env); }
export function readConfig(env = process.env) { return parse(runtime, env); }
export type Runtime = z.output<typeof runtime>;

export function loadConfig(path?: string) {
  config({ path, override: false, quiet: true });
  if (process.env.METRICS_TOKEN_FILE) {
    process.env.METRICS_TOKEN = readFileSync(process.env.METRICS_TOKEN_FILE, 'utf8').trim();
  }
  return readConfig();
}

export function databaseUrl(value: string) {
  const url = new URL(value);
  for (const [name, seconds] of Object.entries({ connect_timeout: 5, pool_timeout: 5, socket_timeout: 8 })) {
    url.searchParams.set(name, String(seconds));
  }
  return url.href;
}
