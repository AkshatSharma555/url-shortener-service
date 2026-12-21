import { logStream, observe, telemetry } from './core/telemetry';
import { describeRoute } from './modules/urls/url.openapi';
import Fastify from 'fastify';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import fastifyMetrics from 'fastify-metrics';
import path from 'node:path';
import { urlRoutes } from './modules/urls/url.routes';
import { redirectUrlHandler } from './modules/urls/url.controller';
import { redis } from './core/redis';
import { prisma } from './core/prisma';
import { readHttp } from './core/config';
import { failure, handleAppError } from './core/errors';

export function buildApp(settings = readHttp()) {
  const stream = logStream(process.env.SERVICE_LOG_FILE ?? process.env.ATLAS_LOG_FILE);
  const app = Fastify({
    trustProxy: false,
    disableRequestLogging: true,
    requestIdHeader: false,
    genReqId: () => crypto.randomUUID(),
    logger: {
      stream,
      timestamp: () => ',"timestamp":"' + new Date().toISOString() + '"',
      base: { service: 'url-shortener-service', environment: process.env.TELEMETRY_ENV || process.env.NODE_ENV || 'development', instance: process.env.SERVICE_INSTANCE || 'local', version: '1.0.0' },
      redact: ['req.headers.authorization', 'req.headers["x-api-key"]', 'API_KEY', 'METRICS_TOKEN', 'DATABASE_URL', 'REDIS_URL', 'err'],
    },
  });
  app.setErrorHandler(handleAppError);
  app.register(fastifyMetrics, { endpoint: '/metrics', defaultMetrics: { enabled: true }, routeMetrics: { enabled: false } });
  const state = telemetry(app, () => redis.status === 'ready');
  // The application that starts the lazy client owns both singleton clients.
  let ownsClients = false;
  app.addHook('onReady', async () => {
    if (redis.status !== 'wait') return;
    ownsClients = true;
    const onRedis = () => state('redis', redis.status === 'ready');
    redis.on?.('error', () => app.log.warn({event:'dependency_failure', dependency:'redis', operation:'connect', errorCode:'CONNECTION_ERROR'}));
    redis.on?.('ready', onRedis);
    redis.on?.('close', onRedis);
    try {
      await Promise.all([prisma.$connect(), redis.connect()]);
      state('postgresql', true);
      state('redis', true);
    } catch {
      app.log.error({event:'startup_failed', errorCode:'CONNECT_FAILED'});
      throw new Error('Dependency initialization failed');
    }
  });
  app.addHook('onClose', async () => {
    app.log.info({event:'shutdown_started'});
    await stream.flushWrites();
    if (!ownsClients) return;
    try { redis.disconnect(); }
    finally { await prisma.$disconnect(); }
    state('postgresql', false);
    state('redis', false);
    app.log.info({event:'shutdown_complete'});
    await stream.flushWrites();
  });
  app.setNotFoundHandler((_, reply) => failure(reply, 404));
  app.addHook('onRequest', async (req, reply) => {
    const origin = req.headers.origin;
    if (origin !== undefined && (origin === 'null' || (origin !== req.protocol + '://' + req.host &&
        !settings.CORS_ORIGINS.includes(origin)))) return failure(reply, 403);
    const route = req.routeOptions.url;
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.ip);
    if (route === '/metrics') {
      const allowed = settings.METRICS_TOKEN
        ? req.headers.authorization === 'Bearer ' + settings.METRICS_TOKEN
        : local;
      if (!allowed) return failure(reply, 403);
    }
    if (route?.startsWith('/docs') && !local) return failure(reply, 403);
  });
  app.register(cors, { methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE'], origin: settings.CORS_ORIGINS, credentials: false });

  app.register(fastifyStatic, { root: path.join(__dirname, '../public'), serve: false });
  for (const url of ['/', '/index.html']) {
    app.get(url, async (_, reply) => reply.sendFile('index.html'));
  }
  app.register(swagger, { transform: describeRoute, openapi: {
    info: { title: 'URL Shortener Microservice API', version: '1.0.0' },
    servers: [{ url: '/' }],
    components: { securitySchemes: { ApiKeyAuth: { type: 'apiKey', name: 'x-api-key', in: 'header' } } },
  } });
  app.register(swaggerUi, { routePrefix: '/docs', uiConfig: { docExpansion: 'list', deepLinking: false } });

  app.register(async probes => {
    probes.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }));
    probes.get('/ready', async (_, reply) => {
      try {
        const [, pong] = await Promise.all([observe('postgresql', 'probe', () => prisma.$queryRaw`SELECT 1`), observe('redis', 'probe', () => redis.ping())]);
        if (pong === 'PONG') return { status: 'ready' };
      } catch { /* Avoid logging dependency messages. */ }
      return failure(reply, 503);
    });
  });

  // Register both URL paths inside the limiter scope, after the plugin is ready.
  app.register(async scope => {
    await scope.register(rateLimit, {
      max: settings.RATE_LIMIT_MAX,
      timeWindow: settings.RATE_LIMIT_WINDOW_MS,
      global: false, redis, skipOnError: false,
      errorResponseBuilder: () => ({ statusCode: 429 }),
    });
    const limit = scope.rateLimit();
    scope.addHook('onRequest', async (req, reply) => {
      try {
        await observe('redis', 'admission', async () => limit.call(scope, req, reply));
      } catch (error) {
        if ((error as { statusCode?: number })?.statusCode === 429) throw error;
        req.log.warn('Rate limit store unavailable');
        return failure(reply, 503);
      }
    });
    const base = settings.PUBLIC_BASE_URL ?? 'http://127.0.0.1:' + settings.PORT;
    scope.register(urlRoutes, { prefix: '/api/v1/urls', apiKey: settings.API_KEY, base });
    scope.get('/:code', redirectUrlHandler);
  });
  return app;
}
