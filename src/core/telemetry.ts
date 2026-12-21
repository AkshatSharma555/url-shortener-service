import type { FastifyInstance, FastifyRequest } from 'fastify';
import { AsyncLocalStorage } from 'node:async_hooks';
import { appendFile, rename, stat } from 'node:fs/promises';

type Store = 'postgresql' | 'redis';
type Operation = 'probe' | 'create' | 'read' | 'list' | 'update' | 'delete' | 'click'
  | 'mirror_read' | 'mirror_set' | 'mirror_delete' | 'admission';

function instruments(app: FastifyInstance, redisStatus: () => boolean) {
  const { Counter, Histogram, Gauge } = app.metrics.client;
  const buckets = [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10];
  const labels = ['method', 'route', 'status_code'];
  return {
    requests: new Counter({ name:'http_requests_total', help:'Completed HTTP requests', labelNames:labels }),
    duration: new Histogram({ name:'http_request_duration_seconds', help:'HTTP duration', labelNames:labels, buckets }),
    active: new Gauge({ name:'http_active_requests', help:'Requests in flight' }),
    operations: new Histogram({ name:'dependency_operation_duration_seconds', help:'Logical store operation duration',
      labelNames:['dependency','operation','outcome'], buckets }),
    mirror: new Counter({ name:'redis_mirror_reads_total', help:'Mirror lookups before database comparison', labelNames:['result'] }),
    ready: new Gauge({ name:'dependency_ready', help:'Last probe or connection result', labelNames:['dependency'] }),
    connected: new Gauge({ name:'redis_connected', help:'Redis driver ready state', collect() {
      this.set(redisStatus() ? 1 : 0);
    } }),
    state: new Map<string,boolean>(),
  };
}

type Metrics = ReturnType<typeof instruments>;
const context = new AsyncLocalStorage<{ metrics: Metrics; request: FastifyRequest }>();

function state(app: FastifyInstance, metrics: Metrics, dependency: Store, ok: boolean) {
  metrics.ready.set({dependency}, Number(ok));
  if (metrics.state.get(dependency) !== ok) {
    metrics.state.set(dependency, ok);
    app.log[ok ? 'info' : 'warn']({ event:'dependency_state', dependency, ready:ok });
  }
}

export async function observe<T>(dependency: Store, operation: Operation, run: () => PromiseLike<T>): Promise<T> {
  const current = context.getStore();
  if (!current) return run();
  const { metrics, request } = current;
  const start = performance.now();
  let outcome = 'success';
  try {
    const value = await run();
    if (operation === 'mirror_read') metrics.mirror.inc({result:value == null ? 'miss' : 'hit'});
    if (operation === 'probe') state(request.server, metrics, dependency, dependency === 'postgresql' || value === 'PONG');
    return value;
  } catch (error) {
    const e = error as { code?: string; message?: string };
    if (operation === 'admission' && (error as {statusCode?: number})?.statusCode === 429) throw error;
    outcome = ['P1002','P1008','P2024','ETIMEDOUT'].includes(e?.code ?? '') || /timed?\s*out/i.test(e?.message ?? '') ? 'timeout' : 'error';
    if (operation === 'probe') state(request.server, metrics, dependency, false);
    if (operation === 'mirror_read') metrics.mirror.inc({result:'error'});
    request.log.warn({ event:'dependency_failure', requestId:request.id, dependency, operation,
      durationMs:performance.now()-start, errorCode:outcome === 'timeout' ? 'TIMEOUT' : 'STORE_ERROR' });
    throw error;
  } finally {
    metrics.operations.observe({ dependency, operation, outcome }, (performance.now()-start)/1000);
  }
}

const methods = new Set(['GET','HEAD','POST','PATCH','DELETE','OPTIONS','PUT']);
function routeName(req: FastifyRequest) {
  const route = req.routeOptions.url;
  return route?.startsWith('/docs') ? '/docs' : route || 'unmatched';
}

export function telemetry(app: FastifyInstance, connected: () => boolean) {
  let metrics: Metrics;

  app.after(() => { metrics = instruments(app, connected); });
  const pending = new WeakSet<FastifyRequest>();
  function release(request: FastifyRequest) {
    if (pending.delete(request)) metrics.active.dec();
  }
  app.addHook('onRequest', (request, reply, done) => {
    pending.add(request);
    metrics.active.inc();
    reply.header('x-request-id', request.id);
    reply.raw.once('close', () => release(request));
    context.run({ metrics, request }, done);
  });
  app.addHook('onResponse', async (req, reply) => {
    release(req);
    const route = routeName(req);
    const method = methods.has(req.method) ? req.method : 'OTHER';
    const statusCode = reply.statusCode;
    const labels = { method, route, status_code:String(statusCode) };
    metrics.requests.inc(labels);
    metrics.duration.observe(labels, reply.elapsedTime/1000);
    const operation = route === '/:code' ? 'redirect' : route.startsWith('/api/v1/urls')
      ? ({POST:'create', PATCH:'update', DELETE:'delete', GET:route === '/api/v1/urls' ? 'list' : 'read'} as Record<string,string>)[method] : undefined;
    const errorCode = statusCode === 401 ? 'AUTH_FAILED' : statusCode === 400 ? 'INVALID_REQUEST'
      : statusCode === 429 ? 'RATE_LIMITED' : statusCode >= 400 ? 'HTTP_' + statusCode : undefined;
    req.log[statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info']({
      event:'request_completed', requestId:req.id, method, route, statusCode, operation, errorCode,
      durationMs:reply.elapsedTime,
    });
  });
  return (store: Store, ok: boolean) => state(app, metrics, store, ok);
}

// Only allow structured event fields into the collector. Bound pending writes and local disk.
export function logStream(file?: string) {
  let queue = Promise.resolve();
  let pending = 0;
  let bytes: number | undefined;
  const fields = ['timestamp','service','environment','instance','version','level','event','requestId','method','route',
    'statusCode','durationMs','dependency','operation','errorCode','ready'];
  return {
    write(line: string) {
      process.stdout.write(line);
      if (!file || pending >= 512) return;
      const record = JSON.parse(line);
      if (!record.event) return;
      const data = JSON.stringify(record, fields) + '\n';
      pending++;
      queue = queue.then(async () => {
        bytes ??= await stat(file).then(s => s.size, () => 0);
        if (bytes + Buffer.byteLength(data) > 8 * 1024 * 1024) {
          await rename(file, file + '.1');
          bytes = 0;
        }
        await appendFile(file, data, {mode:0o644});
        bytes += Buffer.byteLength(data);
      }).catch(() => { bytes = undefined; }).finally(() => { pending--; });
    },
    flushWrites: () => queue,
  };
}
