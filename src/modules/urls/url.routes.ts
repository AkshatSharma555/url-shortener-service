import type { FastifyInstance } from 'fastify';
import { requireAuth } from '../../core/auth';
import { failure } from '../../core/errors';
import { management } from './url.controller';
import { codeSchema } from './url.schema';

export async function urlRoutes(app: FastifyInstance, options: { apiKey: string; base: string }) {
  const handlers = management(options.base);
  app.addHook('preHandler', requireAuth(options.apiKey));
  app.addHook('preHandler', async (req, reply) => {
    const { code } = req.params as { code?: string };
    if (code !== undefined && !codeSchema.safeParse(code).success) return failure(reply, 400);
    reply.header('cache-control', 'no-store');
  });
  app.post('/', handlers.create);
  app.get('/', handlers.list);
  app.get('/:code', handlers.read);
  app.patch('/:code', handlers.patch);
  app.delete('/:code', handlers.remove);
}
