import Redis from 'ioredis';
import { readConfig } from './config';

export const redis = new Redis(readConfig().REDIS_URL, {
  lazyConnect: true,
  connectTimeout: 2000,
  commandTimeout: 1500,
  socketTimeout: 3000,
  enableOfflineQueue: false,
  autoResendUnfulfilledCommands: false,
  maxRetriesPerRequest: 0,
  retryStrategy: attempt => attempt <= 5 ? Math.min(250 * attempt, 1000) : null,
});
