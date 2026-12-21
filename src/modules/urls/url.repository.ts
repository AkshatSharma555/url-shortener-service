import { observe } from '../../core/telemetry';
import type { Prisma, Url } from '@prisma/client';
import { prisma } from '../../core/prisma';
import type { List, Patch } from './url.schema';

export function createUrlRecord(data: Prisma.UrlCreateInput) {
  return observe('postgresql', 'create', () => prisma.url.create({ data }));
}

export function getUrlByShortCode(shortCode: string) {
  return observe('postgresql', 'read', () => prisma.url.findUnique({ where: { shortCode } }));
}

export function changeUrl(shortCode: string, data: Patch) {
  return observe('postgresql', 'update', () => prisma.url.update({ where: { shortCode }, data }));
}

export function deleteUrl(shortCode: string) {
  return observe('postgresql', 'delete', () => prisma.url.delete({ where: { shortCode } }));
}

export function incrementClickCount(row: Url) {
  // Match the snapshot without matching clickCount or updatedAt. Other clicks may race.
  const { id, shortCode, originalUrl, expiresAt } = row;
  return observe('postgresql', 'click', () => prisma.url.update({
    where: { id, shortCode, originalUrl, expiresAt },
    data: { clickCount: { increment: 1 } },
    select: { id: true },
  }));
}

export function listUrls({ page, limit, search, status }: List) {
  const now = new Date();
  const where: Prisma.UrlWhereInput = {};
  if (status === 'active') where.OR = [{ expiresAt: null }, { expiresAt: { gt: now } }];
  if (status === 'expired') where.expiresAt = { lte: now };
  if (search) {
    const contains = search.replace(/[\\%_]/g, '\\$&');
    where.AND = [{ OR: [
      { shortCode: { contains, mode: 'insensitive' } },
      { originalUrl: { contains, mode: 'insensitive' } },
    ] }];
  }
  return observe('postgresql', 'list', () => prisma.url.findMany({
    where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * limit, take: limit,
  }));
}
