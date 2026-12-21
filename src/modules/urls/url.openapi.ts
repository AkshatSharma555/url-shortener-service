import type { SwaggerTransform } from '@fastify/swagger';
import { reserved } from './url.schema';

const text = { type: 'string' };
const integer = { type: 'integer' };
const timestamp = { ...text, format: 'date-time' };
const expiresAt = { ...timestamp, nullable: true, description: 'UTC ISO 8601 ending in Z. Null clears expiry. At or before now returns 410 on redirect only.' };
const originalUrl = { ...text, format: 'uri', maxLength: 8192, description: 'HTTP(S) without embedded credentials' };
const code = { ...text, pattern: '^[A-Za-z0-9_-]{3,32}$', description: 'Case-sensitive. Reserved in any case: ' + reserved.join(', ') };
function object(properties: Record<string, unknown>, required = Object.keys(properties)) {
  return { type: 'object', properties, required, additionalProperties: false };
}
const link = object({ id: text, shortCode: code, shortUrl: text, originalUrl, clickCount: integer,
  createdAt: timestamp, updatedAt: timestamp, expiresAt });
const error = object({ error: text });
const failures = { 400: error, 403: error, 404: error, 429: { ...error, description: 'Rate exceeded. See Retry-After in seconds.' }, 503: error };
const admin = { ...failures, 401: error };
const input = { originalUrl, expiresAt };
const bodyErrors = { 413: error, 415: error };
const contracts = {
  POST: { summary: 'Create a link. Duplicate destinations allowed. Alias conflicts return 409.',
    body: object({ ...input, alias: code }, ['originalUrl']),
    response: { 201: object({ data: link, message: text }), ...admin, ...bodyErrors, 409: error } },
  LIST: { summary: 'Newest first, then descending ID. Includes expired records by default.',
    querystring: object({
      page: { ...integer, minimum: 1, maximum: 1000, default: 1 },
      limit: { ...integer, minimum: 1, maximum: 100, default: 20 },
      search: { ...text, minLength: 1, maxLength: 128, description: 'Case-insensitive literal substring of code or destination' },
      status: { ...text, enum: ['all','active','expired'], default: 'all' },
    }, []),
    response: { 200: object({ data: { type: 'array', items: link }, page: integer, limit: integer }), ...admin } },
  GET: { summary: 'Read metadata including expired links without counting a click',
    response: { 200: object({ data: link, message: text }), ...admin } },
  PATCH: { summary: 'Update destination or expiration. Code is immutable.',
    body: { ...object(input, []), minProperties: 1 },
    response: { 200: object({ data: link }), ...admin, ...bodyErrors } },
  DELETE: { summary: 'Delete a link', response: { 204: { type: 'null', description: 'Deleted' }, ...admin } },
};

// Documentation only. Zod validates the original request without AJV coercion.
export const describeRoute: SwaggerTransform = ({ url, route, schema }) => {
  if (url === '/health' || url === '/ready') {
    const response = url === '/health'
      ? { 200: object({ status: text, timestamp }) }
      : { 200: object({ status: text }), 503: error };
    return { url, schema: { response } };
  }
  const params = object({ code });
  if (url === '/:code') return { url, schema: {
    summary: 'Public redirect. Missing 404, expired 410. Subject to shared IP limit.',
    params, response: { 302: { type: 'null', description: 'Redirect to Location' }, ...failures, 410: error },
  } };
  if (!url.startsWith('/api/v1/urls')) return { url, schema };
  const single = url.endsWith('/:code');
  const method = !single && route.method === 'GET' ? 'LIST' : route.method;
  const contract = contracts[method as keyof typeof contracts];
  return { url: url.replace(/\/$/, ''), schema: {
    ...contract, ...(single ? { params } : {}), security: [{ ApiKeyAuth: [] }],
    description: 'Administrative API key required. Shares the redirect IP quota. Limiter outage returns 503.',
  } };
};
