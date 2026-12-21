import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Url } from '@prisma/client';
import { failure } from '../../core/errors';
import { codeSchema, createUrlSchema, listSchema, patchSchema } from './url.schema';
import { getUrlByShortCode, listUrls } from './url.repository';
import { isDbError, removeUrl, resolveRedirect, shortenUrl, updateUrl } from './url.service';

type ByCode = FastifyRequest<{ Params: { code: string } }>;

async function operation(reply: FastifyReply, run: () => Promise<unknown>) {
  try { return await run(); }
  catch (error) {
    if (isDbError(error, 'P2025')) return failure(reply, 404);
    reply.log.error('URL operation failed');
    return failure(reply, 503);
  }
}

export function management(base: string) {
  function view(row: Url) {
    const { id, shortCode, originalUrl, clickCount, expiresAt, createdAt, updatedAt } = row;
    return { id, shortCode, originalUrl, clickCount, expiresAt, createdAt, updatedAt,
      shortUrl: base + '/' + shortCode };
  }
  return {
    async create(req: FastifyRequest, reply: FastifyReply) {
      const input = createUrlSchema.safeParse(req.body);
      if (!input.success) return failure(reply, 400);
      return operation(reply, async () => {
        const row = await shortenUrl(input.data);
        if (!row) return failure(reply, 409);
        return reply.code(201).send({ message: 'URL shortened successfully', data: view(row) });
      });
    },
    async list(req: FastifyRequest, reply: FastifyReply) {
      const input = listSchema.safeParse(req.query);
      if (!input.success) return failure(reply, 400);
      return operation(reply, async () => {
        const rows = await listUrls(input.data);
        const { page, limit } = input.data;
        return { data: rows.map(view), page, limit };
      });
    },
    async read(req: ByCode, reply: FastifyReply) {
      return operation(reply, async () => {
        const row = await getUrlByShortCode(req.params.code);
        if (!row) return failure(reply, 404);
        return { message: 'URL retrieved successfully', data: view(row) };
      });
    },
    async patch(req: ByCode, reply: FastifyReply) {
      const input = patchSchema.safeParse(req.body);
      if (!input.success) return failure(reply, 400);
      return operation(reply, async () => ({ data: view(await updateUrl(req.params.code, input.data)) }));
    },
    async remove(req: ByCode, reply: FastifyReply) {
      return operation(reply, async () => {
        await removeUrl(req.params.code);
        return reply.code(204).send();
      });
    },
  };
}

export async function redirectUrlHandler(req: ByCode, reply: FastifyReply) {
  if (!codeSchema.safeParse(req.params.code).success) return failure(reply, 404);
  reply.header('cache-control', 'no-store');
  return operation(reply, async () => {
    const result = await resolveRedirect(req.params.code, req.method === 'GET');
    if (result.status !== 302) return failure(reply, result.status);
    return reply.redirect(result.location);
  });
}
