import type { FastifyReply, FastifyRequest } from 'fastify';

const messages: Record<number, string> = {
  400: 'VALIDATION_FAILED', 401: 'UNAUTHORIZED', 403: 'FORBIDDEN', 404: 'URL_NOT_FOUND',
  409: 'ALIAS_UNAVAILABLE', 410: 'URL_EXPIRED', 413: 'PAYLOAD_TOO_LARGE', 415: 'UNSUPPORTED_MEDIA_TYPE', 429: 'TOO_MANY_REQUESTS',
  500: 'INTERNAL_SERVER_ERROR', 503: 'SERVICE_UNAVAILABLE',
};

export function failure(reply: FastifyReply, status: number) {
  return reply.code(status).send({ error: messages[status] ?? 'REQUEST_FAILED' });
}

export function handleAppError(error: unknown, request: FastifyRequest, reply: FastifyReply) {
  const status = (error as { statusCode?: number })?.statusCode;
  const code = typeof status === 'number' && Number.isInteger(status) && status >= 400 && status <= 599 ? status : 500;
  if (code >= 500) request.log.error({ status: code, route: request.routeOptions.url }, 'Request failed');
  return failure(reply, code);
}
