import { PrismaClient } from '@prisma/client';
import { databaseUrl, readConfig } from './config';

export const prisma = new PrismaClient({
  datasourceUrl: databaseUrl(readConfig().DATABASE_URL),
  errorFormat: 'minimal',
  log: [],
});
