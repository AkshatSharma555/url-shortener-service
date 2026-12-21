import { z } from 'zod';

export const destination = z.string().trim().max(8192).refine(value => {
  if (!/^https?:\/\/[^/?#]/i.test(value) || /[\s\\\x00-\x1f\x7f]/.test(value)) return false;
  try {
    const url = new URL(value);
    return !!url.hostname && !url.username && !url.password && !value.split('/')[2].split(/[?#]/)[0].includes('@');
  } catch { return false; }
});

export const reserved = ['api', 'docs', 'health', 'ready', 'metrics', 'index', 'atlas', 'chaos'];
export const codeSchema = z.string().regex(/^[A-Za-z0-9_-]{3,32}$/);
const alias = codeSchema.refine(value => !reserved.includes(value.toLowerCase()));
const expiresAt = z.iso.datetime().refine(s => Number.isFinite(Date.parse(s)))
  .transform(s => new Date(s)).nullable().optional();

export const createUrlSchema = z.strictObject({ originalUrl: destination, alias: alias.optional(), expiresAt });
export const patchSchema = z.strictObject({ originalUrl: destination.optional(), expiresAt })
  .refine(data => data.originalUrl !== undefined || data.expiresAt !== undefined);
const positive = (max: number) => z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.int().max(max));
export const listSchema = z.strictObject({
  page: positive(1000).prefault('1'),
  limit: positive(100).prefault('20'),
  search: z.string().trim().min(1).max(128).regex(/^[^\x00-\x1f]+$/).optional(),
  status: z.enum(['active', 'expired', 'all']).default('all'),
});
export type CreateUrlInput = z.infer<typeof createUrlSchema>;
export type Patch = z.infer<typeof patchSchema>;
export type List = z.infer<typeof listSchema>;
