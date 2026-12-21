import { observe } from '../../core/telemetry';
import type { Url } from '@prisma/client';
import { generateShortCode } from '../../utils/base62';
import { redis } from '../../core/redis';
import * as repository from './url.repository';
import { destination, reserved, type CreateUrlInput, type Patch } from './url.schema';

export function isDbError(error: unknown, code: string) {
  return (error as { code?: string })?.code === code;
}

export function expired(row: Url) {
  return row.expiresAt != null && row.expiresAt.getTime() <= Date.now();
}

// Legacy destination mirror only. Never authorize a redirect from this key.
async function refresh(code: string, row?: Url) {
  const key = 'url:' + code;
  const ttl = row?.expiresAt ? Math.min(86400, Math.floor((row.expiresAt.getTime() - Date.now()) / 1000)) : 86400;
  try {
    if (!row || ttl < 1) await observe('redis', 'mirror_delete', () => redis.del(key));
    else await observe('redis', 'mirror_set', () => redis.set(key, row.originalUrl, 'EX', ttl));
  } catch { /* Failure recorded by observe. */ }
}

export async function shortenUrl({ alias, originalUrl, expiresAt }: CreateUrlInput) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const shortCode = alias ?? generateShortCode();
    if (reserved.includes(shortCode.toLowerCase())) continue;
    try {
      const record = await repository.createUrlRecord({ shortCode, originalUrl, expiresAt });
      await refresh(shortCode, record);
      return record;
    } catch (error) {
      if (!isDbError(error, 'P2002')) throw error;
      if (alias) return null;
    }
  }
  throw new Error('Code allocation failed');
}

export async function updateUrl(code: string, patch: Patch) {
  const record = await repository.changeUrl(code, patch);
  await refresh(code, record);
  return record;
}

export async function removeUrl(code: string) {
  await repository.deleteUrl(code);
  await refresh(code);
}

export async function resolveRedirect(code: string, count: boolean) {
  const [row, cached] = await Promise.all([
    repository.getUrlByShortCode(code),
    observe('redis', 'mirror_read', () => redis.get('url:' + code)).catch(() => null),
  ]);
  if (!row) return { status: 404 } as const;
  if (expired(row)) return { status: 410 } as const;
  const parsed = destination.safeParse(row.originalUrl);
  if (!parsed.success) return { status: 404 } as const;
  if (cached !== row.originalUrl) await refresh(code, row);
  if (expired(row)) return { status: 410 } as const;
  if (count) {
    try {
      await repository.incrementClickCount(row);
    } catch (error) {
      // A concurrent edit or deletion invalidates this snapshot.
      if (isDbError(error, 'P2025')) return { status: 404 } as const;
      // Failure recorded by observe. No ambiguous retry.
    }
  }
  return { status: 302, location: parsed.data } as const;
}
