import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { readConfig } from '../src/core/config';

const local = { API_KEY: 'x'.repeat(32), DATABASE_URL: 'postgresql://db/links', REDIS_URL: 'redis://cache' };

it('runs without a telemetry backend or experimental clients', () => {
  expect(readConfig(local).HOST).toBe('127.0.0.1');
  expect(readFileSync('docker-compose.yml','utf8')).not.toMatch(/grafana|alloy|prometheus|toxiproxy|loki|cohere|external:/i);
  const pkg = JSON.parse(readFileSync('package.json','utf8'));
  expect(Object.keys(pkg.dependencies).join(' ')).not.toMatch(/cohere|toxiproxy|axios/);
});

it('separates lab identity from application mode', () => {
  const config = readConfig({...local, TELEMETRY_ENV:'lab', SERVICE_INSTANCE:'shortener-lab'});
  expect(config.TELEMETRY_ENV).toBe('lab');
  expect(config.NODE_ENV).toBe('development');
  expect(() => readConfig({...local, SERVICE_INSTANCE:'user/input'})).toThrow();
  expect(() => readConfig({...local, TELEMETRY_ENV:'unknown'})).toThrow();
});
