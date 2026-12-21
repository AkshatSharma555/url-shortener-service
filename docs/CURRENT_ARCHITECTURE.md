# Batch 05 | 2026-12-21

The standalone short05 project runs API, one-shot migration, PostgreSQL and Redis. The optional compose.monitoring.yml attaches only HTTP to atlas05_normal. Shared monitoring and disposable experiments are separate repositories. The static landing page is informational. Inert Atlas and chaos sources are preserved in archive/batch01 outside the build.

## Earlier checkpoints

# Working tree architecture | Batch 04

## Startup and configuration

Node.js and strict TypeScript with Fastify 5. Development uses tsx watch on src/server.ts. The production entry is dist/server.js. src/core/config.ts loads dotenv with override disabled and validates via Zod before dynamic application imports. Configuration-only parsing instantiates no clients. Errors identify fields only.

| Setting | Contract |
|---|---|
| NODE_ENV | development (default), test or production |
| HOST, PORT | IP literal or localhost, default 127.0.0.1. Port 1–65535, default 3000. Compose explicitly binds 0.0.0.0 inside its network. |
| PUBLIC_BASE_URL | Optional absolute HTTP(S) prefix without credentials, query or fragment. Trailing slashes normalized. Default http://127.0.0.1 with configured PORT. Incoming Host is ignored. |
| DATABASE_URL | Required PostgreSQL URL with host and database path. Prisma overrides connect_timeout and pool_timeout to 5 seconds and socket_timeout to 8 seconds. |
| REDIS_URL | Required redis or rediss URL with host, optional numeric database, no query. |
| API_KEY | Required 16–256 visible ASCII characters. Supply high-entropy random material. |
| METRICS_TOKEN | Optional independent bearer secret with the same length constraints. Omit for loopback-only access. |
| RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS | 1–10000 requests (default 5) per 1000–3600000 ms (default 60000). Shared across protected URL routes by direct peer IP. |
| CORS_ORIGINS | Optional comma-separated exact canonical HTTP(S) origins without trailing slashes. Same-origin requests and non-browser traffic without Origin supported. |
| POSTGRES_PASSWORD | Legacy setting only. The separate atlas04 stack uses dedicated files for its atlas user and atlas_links database. Direct execution uses DATABASE_URL. |

See .env.example for direct use. For Compose use [local setup](../README.md). METRICS_TOKEN_FILE supplies the dedicated token and ATLAS_LOG_FILE enables the bounded structured sink. Keep all existing development stores separate.

## Lifecycle and failure policies

One serving app per process. Fastify onReady connects Prisma and lazy Redis before listening. Startup fails on rejection. SIGINT and SIGTERM share an idempotent close path. Fastify drains and onClose disconnects Redis and Prisma. A 12-second watchdog forces process termination if drain stalls. Signal listeners belong only to the executable.

Redis connect, command and socket timeouts are 2, 1.5 and 3 seconds. No offline queue or automatic replay. Five reconnect delays per outage, then operator restart may be required. Limiter failure returns 503 before URL processing. After admission a failed cache read falls back to PostgreSQL and failed cache writes leave successful persistence intact. A complete Redis outage blocks URL traffic. Prisma uses driver limits without application retries. Timeouts do not guarantee server-side cancellation or establish whether a write committed.

## HTTP surface

| Route | Behavior |
|---|---|
| POST /api/v1/urls | 201. HTTP(S) originalUrl up to 8192 characters after trim. Optional alias and expiresAt. |
| GET /api/v1/urls | 200 with data array, page and limit. Page 1–1000, limit 1–100, defaults 1 and 20. Newest creation then descending ID. Case-insensitive literal search across code and destination (1–128 chars). Status all, active or expired. |
| GET /api/v1/urls/:code | 200 with full metadata, including expired links. |
| PATCH /api/v1/urls/:code | 200. At least one of originalUrl or expiresAt. No code changes. |
| DELETE /api/v1/urls/:code | 204. Physical removal. Code can subsequently be reused. |
| GET /:code | Public 302, expired 410, missing or unsafe 404. HEAD never increments. No destination fetch. |
| GET /health, /ready | Liveness timestamp and separate PostgreSQL SELECT 1 plus Redis PING readiness. Failed readiness returns 503. |
| GET /metrics | Loopback by default. When configured the bearer token is required for all peers. |
| GET /docs and assets | Loopback Swagger UI with relative server URL. |
| GET / and /index.html | Static disabled notices. No Atlas or chaos registration. |

Errors use a string error field. Rate exhaustion preserves 429 and retry headers. Forwarding headers are untrusted. Automatic request logging is disabled. Pino emits safe route/status diagnostics with sensitive field redaction.

Management uses the shared administrative x-api-key. No tenant isolation. Create/read/patch return data with id, originalUrl, shortCode, shortUrl, clickCount, expiresAt, createdAt and updatedAt. Only create/read add message. Unknown fields and invalid inputs return 400. Missing keys return 401. Unavailable alias returns 409. Exhausted generation or unavailable storage returns 503. Swagger is generated from url.openapi.ts. Validation uses strict Zod schemas.

### Integrity rules

- Existing Url.shortCode unique index arbitrates concurrent inserts. Random Base62 codes have seven characters and up to five attempts on unique collisions. Aliases use 3–32 ASCII letters, digits, underscores or hyphens. Case-sensitive except reserved names api, docs, health, ready, metrics, index, atlas and chaos. Dots and slashes are excluded. Duplicate destinations allowed.
- Expiry accepts UTC ISO timestamps ending in Z, with database millisecond precision. Null clears it. At or before now is expired, including immediately expired submissions. No automatic removal. No migration, data reset or index change.
- Metadata and lists read PostgreSQL. Redirects consult PostgreSQL in parallel with the service-owned Redis url:<code> destination mirror. Cache data only guides refill. TTL is at most 86400 seconds and capped at whole seconds remaining, with deletion below one second. Refresh on mutation, delete on removal. A race or failed invalidation can leave a stale key but cannot select the redirect destination. Redis admission remains mandatory. This trades database load for correctness.
- Validate expiry again before counting. Each admitted GET attempts one awaited atomic increment against the observed ID, code, destination and expiry. Concurrent click changes do not invalidate the predicate. A lost mutation match returns 404. Other uncertain counter failures warn and preserve the validated redirect without retry. Expiry and mutation checks concern admission, not later network delivery. No exactly-once guarantee. Separate client retries count separately. Historical counts remain unchanged.

Dockerfile targets Node 22 and runs as UID 1000. The dedicated migration stage runs before the serving container. The atlas04 project uses separate stores and shared monitoring networks. See [telemetry contract](OBSERVABILITY_CONTRACT.md) for the diagram, labels and operational semantics. The legacy Compose project remains separate.
