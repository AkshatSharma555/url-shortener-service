// Reject inherited development settings before loading any database client.
export async function disposableApp() {
  const env = process.env;
  const blocked = () => new Error('Disposable test targets required');
  let db: URL, cache: URL;
  try {
    db = new URL(env.DATABASE_URL ?? '');
    cache = new URL(env.REDIS_URL ?? '');
  } catch { throw blocked(); }
  const local = (url: URL) => ['127.0.0.1', 'localhost'].includes(url.hostname) && !url.search && !url.hash;
  const ci = env.GITHUB_ACTIONS === 'true' && env.RUNNER_ENVIRONMENT === 'github-hosted' &&
    db.pathname === '/testdb' && (db.port || '5432') === '5432' && (cache.port || '6379') === '6379';
  const run = env.ATLAS_TEST_RUN ?? '';
  const isolated = /^[a-f0-9]{32}$/.test(run) && db.pathname === '/atlas_test_' + run &&
    db.username === 'atlas_test' && db.password && cache.password &&
    Number(db.port) > 1024 && Number(cache.port) > 1024 &&
    db.port !== '5432' && cache.port !== '6379' && db.port !== cache.port;
  if (env.NODE_ENV !== 'test' || !env.API_KEY || !local(db) || !local(cache) ||
      !['postgres:', 'postgresql:'].includes(db.protocol) || cache.protocol !== 'redis:' ||
      !(ci || isolated)) throw blocked();

  const { buildApp } = await import('../../src/app');
  const { readHttp } = await import('../../src/core/config');
  const app = buildApp(readHttp({ ...env, RATE_LIMIT_MAX: '100' }));
  try { await app.ready(); }
  catch { await app.close(); throw new Error('Test stores unavailable'); }
  return app;
}
