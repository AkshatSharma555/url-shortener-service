# URL Shortener Service

Akshat Sharma's standalone Fastify and TypeScript service for creating, managing and resolving time-limited links. PostgreSQL is authoritative. Redis gates requests and mirrors destinations. No external monitoring installation is required.

```text
HTTP client -> API -> PostgreSQL via Prisma
                   -> Redis admission and mirror
Optional collector <- bearer /metrics + scoped JSONL
```

## Docker quick start

Use Docker Desktop with Linux containers, Compose v2+, and PowerShell 7.4+. For a fresh deployment only, verify short05 and its volumes are unused before creating credentials. For an existing installation retain its secrets. See [migration and rollback](docs/MIGRATION_05.md) for the retired atlas04 installation.

```powershell
pwsh -File scripts/initialize-standalone.ps1
docker compose --env-file .env.example -p short05 up -d --build --wait
Invoke-RestMethod http://127.0.0.1:13001/ready
```

The migration job runs Prisma migrate deploy before HTTP startup. Back up and test restoration before applying migrations to existing data. Inspect migration history and pending SQL, verify DATABASE_URL and run the same deploy command with the local Prisma CLI for direct installs. Never reset an existing database. Stop with docker compose -p short05 stop.

Keep .service-secrets private. app.env supplies API_KEY, DATABASE_URL and REDIS_URL. Match the database and Redis credentials to initialized stores. Separate files configure server credentials and the metrics bearer. APP_PORT defaults to 13001. Set PUBLIC_BASE_URL for public links and CORS_ORIGINS for exact authorized frontend origins. If unavailable, inspect compose ps, migration exit code, credentials and port ownership. Redis admission failure returns 503. Avoid printing resolved configuration.

For optional [Atlas Observability](https://github.com/AkshatSharma555/atlas-observability) integration use the [telemetry contract](docs/OBSERVABILITY_CONTRACT.md). After creating the internal atlas05_normal network through the monitoring stack, run docker compose --env-file .env.example -p short05 -f docker-compose.yml -f compose.monitoring.yml up -d. Scrape shortener-normal:3000/metrics with the dedicated bearer. Mount only short05_url_logs read-only. SERVICE_LOG_FILE enables optional file output. TELEMETRY_ENV and SERVICE_INSTANCE identify the deployment. No backend credentials belong in collectors.

## Local use


Use Node 22, npm ci and npx prisma generate. See [.env.example](.env.example) and [runtime configuration](docs/CURRENT_ARCHITECTURE.md). Provide your own local API key, initialized PostgreSQL and Redis. Never commit actual environment files. The existing migration defines the required schema. Batch 03 needs no schema changes.

Run `npm run dev` for local development or `npm run build` followed by `npm start` for compiled execution. Direct startup defaults to loopback port 3000. Both stores must connect. Open [/docs](http://127.0.0.1:3000/docs) locally for Swagger or use `/docs/json`. The root serves a static information page.

## API

All /api/v1/urls operations require the administrative x-api-key header. Use synthetic data in disposable environments. The default shared limit is five requests per minute per peer IP. Respect Retry-After on 429.

| Method | Path | Behavior |
|---|---|---|
| POST | /api/v1/urls | Create, 201. Optional alias and expiresAt. Conflict 409. |
| GET | /api/v1/urls | List, 200. Example query `?page=1&limit=20&search=example&status=active`. |
| GET | /api/v1/urls/:code | Read metadata, 200 including expired links. |
| PATCH | /api/v1/urls/:code | Change originalUrl or expiresAt, 200. Null clears expiration. |
| DELETE | /api/v1/urls/:code | Remove link, 204. |
| GET | /:code | Public 302. Unknown 404, expired 410. |
| GET | /health, /ready | Liveness and dependency readiness. |
| GET | /metrics | Local by default. Optional dedicated bearer access. |

Example creation body

```json
{
  "originalUrl": "https://example.org/article",
  "alias": "Article_01",
  "expiresAt": "2035-01-01T00:00:00Z"
}
```

Use a unique alias in shared testing. Codes are case-sensitive. Duplicate destinations are allowed. Management reads never count clicks. Set PUBLIC_BASE_URL to your external HTTP(S) prefix when behind a gateway. It must route the prefix to the service root.

Example 201 response excerpt

```json
{"message":"URL shortened successfully","data":{"shortCode":"Article_01","clickCount":0,"shortUrl":"http://127.0.0.1:13001/Article_01"}}
```

Records also include id, originalUrl and UTC createdAt, updatedAt and expiresAt (nullable). Errors carry a stable error identifier, for example UNAUTHORIZED on 401. Handle invalid inputs (400), missing links (404), conflicts (409), expired redirects (410), throttling (429) and dependency failure (503). A single key administers all records. Use TLS and an ownership boundary before exposing this service beyond a trusted environment. See [current limitations](docs/SECURITY_AUDIT.md).

## Verification

```powershell
.\node_modules\.bin\vitest.cmd run tests/config.test.ts tests/drivers.test.ts tests/backend.test.ts tests/containment.test.ts tests/product.test.ts tests/observability.test.ts tests/standalone.test.ts --maxWorkers=2
.\node_modules\.bin\tsc.cmd --noEmit
npm.cmd run build
```

Run pwsh -NoProfile -File scripts/integration.ps1 in a fresh process for disposable integration tests. The unrestricted npm test command includes database writes. Keep test stores separate from the persistent local stack. See [test evidence](docs/TEST_REPORT.md) and [security review](docs/SECURITY_AUDIT.md).
