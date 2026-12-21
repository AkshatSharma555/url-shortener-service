import type { FastifyRequest, FastifyReply } from 'fastify';
import { failure } from './errors';

export function requireAuth(key: string) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    if (request.headers['x-api-key'] !== key) return failure(reply, 401);
  };
}
