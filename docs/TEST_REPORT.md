# v1.0.0 release verification

Run 50786272438 applied migrations but both integration suites rejected a query-bearing database URL before creating clients. CI now uses one query-free loopback database URL, explicit test mode for Vitest, a TCP PostgreSQL health check and Redis 7. Disposable target guards are unchanged. See [PR #1](https://github.com/AkshatSharma555/url-shortener-service/pull/1) for the hosted result.

Local verification passed 132 isolated tests across seven files and 5 integration tests across two files, zero skipped or failed. PowerShell did not expand a literal wildcard, so the corrected vitest.cmd run used the seven explicit top-level test paths and --maxWorkers=2. pwsh -NoProfile -File scripts/integration.ps1 verified temporary stores and removed them. Local tsc.cmd --noEmit, npm run build, npm audit and npm audit --omit=dev passed with zero advisories. Both Compose configs validated. Checked tracked credentials and whitespace. Batch 05 counts below predate monitoring test extraction. No fault experiments or image rebuilds were needed.
# Release update

The [release inventory](MIGRATION_05.md) supersedes the deployment and publication plans below. short05 and obs05 are active. The atlas04 containers were retired with all seven volumes preserved. Monitoring configuration and its two static checks moved to atlas-observability. Historical test counts refer to the pre-extraction suites.

# Batch 05 verification | 2026-12-21

## Repository and service

- Used git rev-parse, git status -uall, git ls-files, Get-FileHash, Docker context/version, ps -a, Compose project, network, mount, volume and stats checks. Owner-authorized desktop-linux access was required because the sandbox restricted Docker and sibling writes. No global Git policy or Windows permission change. See [inventory](MIGRATION_05.md).
- Removed obsolete direct clients with npm.cmd uninstall axios cohere-ai --package-lock-only --ignore-scripts --offline --no-audit --no-fund. npm audit and npm audit --omit=dev returned zero advisories. Package audit excludes container layers.
- Local vitest.cmd run tests/config.test.ts tests/drivers.test.ts tests/backend.test.ts tests/containment.test.ts tests/product.test.ts tests/observability.test.ts --maxWorkers=2 --reporter=dot passed 132/132. With tests/standalone.test.ts included, 134/134 passed across seven files, zero failed or skipped. Counts overlap. Local tsc.cmd --noEmit and npm.cmd run build passed. Strict test compilation used --ignoreConfig --noEmit --strict --skipLibCheck --module esnext --moduleResolution bundler --target es2022 --esModuleInterop --resolveJsonModule with all tests/*.ts recursively. Earlier explicit-file invocation needed --ignoreConfig and Node16 resolution rejected Vitest extensionless dynamic imports.
- pwsh -NoProfile -File scripts/integration.ps1 passed 5/5 live tests, zero skipped or failed. Fresh synthetic PostgreSQL and Redis only. No migrations against atlas04.
- pwsh -File scripts/initialize-standalone.ps1 for new secrets only. docker compose --env-file .env.example -p short05 -f docker-compose.yml up -d --build --wait --wait-timeout 95 passed. Before monitoring attachment only stores and local networks were connected. Readiness 200, synthetic creation 201, redirect 302 with correct location, metadata count 1 and deletion 204. Runtime modules contained only urls. After attachment root, health and readiness 200, unauthenticated metrics 403. Standalone and optional override Compose validation passed.

## Shared monitoring and lab

- In atlas-observability ran scripts/setup.ps1 with the new metrics file, docker compose --env-file .env.example -p obs05 up -d --wait and node scripts/check.mjs. Attached short05 with docker network connect --alias shortener-normal atlas05_normal short05-url-shortener-service-1. In-container promtool check config, Loki -verify-config=true and alloy validate passed. PowerShell needed the Loki -config.file argument quoted. Both authenticated targets reported UP together. Grafana API lab queries populated 23/23 expressions. No browser rendering assessment. Corrected Alloy discovery for late-created files and recovered the first log window in a separate query.
- In atlas-fault-lab ran docker build -f Dockerfile.guard -t atlas05-guard:local ., node --test tests/*.test.ts (14 passed, zero failed or skipped), pwsh -File scripts/verify-lease.ps1 and node controller/main.ts run url-shortener-service with each of baseline, pg-latency, redis-timeout, pg-disconnect and rate-limit plus --confirm-lab in development. Five completed runs. node scripts/results.mjs and node scripts/verify-reports.mjs checked exports. Separate no-fault stop and reconcile drills verified cleanup. See lab docs/STATUS.md for exact counts and limitations.
- git diff --check and Git candidate checks for ignored secret paths, matching generated credential material and common key patterns. These targeted checks cannot certify complete Git history. GitHub workflows were not executed remotely.
# Batch 04 | Live Docker and telemetry verification

Branch fix/batch-01-security-containment, HEAD 9f4c873. Baseline 21 modified, 26 untracked. Recorded SHA-256 prefixes before edits. Historical Batch 03 blockers below are superseded.

## Environment and integration

- docker context show, docker version, docker info, docker compose version, docker compose ls -a, docker ps -a, network/volume/image inventory, docker stats --no-stream and TCP listener checks. Sandbox denied Docker config and named pipe. Authorized desktop-linux access worked (29.8.1, Compose 5.5.1, four CPUs, 5.667 GiB). Eight prior containers initially exited. Seven resumed independently. Port 9090 conflicted and 3000 was occupied. Used 19090 and 13000. No modifications to legacy resources.
- pwsh -NoProfile -File scripts/integration.ps1 passed before and after changes, **5 passed, 0 failed, 0 skipped** per run. Separate random Compose projects, PostgreSQL and Redis tmpfs stores, verified bindings and identity, migration only in isolated test stores, service readiness and normal cleanup. Verified real concurrent uniqueness, 3 increments, metadata reads, cache update/invalidation, expiration, deletion, 401 and strict 201. Both temporary projects removed. No deliberate outage.
- Local vitest.cmd run with tests/config.test.ts tests/drivers.test.ts tests/backend.test.ts tests/containment.test.ts tests/product.test.ts tests/observability.test.ts --maxWorkers=2 --reporter=dot. **132 passed, 0 failed, 0 skipped** across six files. Includes the 128 previous cases plus HTTP/dependency exposition, field filtering/rotation, monitoring configuration and dashboard checks. Local tsc.cmd --noEmit, separate strict noEmit test/script compilation including all test files and scripts/atlas-engine.ts, and npm.cmd run build passed. An initial malformed probe expression failed compilation and was corrected before the test runs.
- Targeted npm update with --ignore-scripts --no-audit --no-fund, then npm audit and npm audit --omit=dev. Counts 11/8 before, 2/2 intermediate, 0/0 after the compatible static plugin patch. npm warned about host Node 25 engine ranges. Node 22 container build and execution succeeded.

## atlas04 project

- See [runbook](../README.md) for exact setup. Docker builds for runner and migration, Compose config --quiet and up --wait succeeded. Migration exited 0. UID 1000 application. Promtool check config, Loki -verify-config and Alloy validate passed. Initial Alloy position writes failed with permission denied. UID/GID 473 and the image storage path corrected it. Loki initially warming (503), then ready 200. Narrowed Grafana provisioning mounts and enabled file polling after a stale panel title. Final title verified.
- Used a newly provisioned empty project database and Redis for bounded synthetic traffic, independent of legacy data. Verified each HTTP status with loopback HTTP requests and redirects disabled. First PowerShell client treated a valid 302 as a redirect-limit error. Retained the response on the subsequent run. One early DELETE got 429 and succeeded after window reset. No limiter reset. Rebuilt the final image, stopped only its API container and confirmed startup, shutdown_started, shutdown_complete, exit 0, OOM false, then restarted. Loki returned the shutdown event. No load testing.
- Final process sequence POST 201, metadata 200, redirect 302 with correct Location, PATCH 200, expired 410 and quota 429. After window rollover DELETE 204, missing 404, unauthorized 401, invalid 400, missing 404 and quota 429. SQL count and sum before deletion were 1 and 1. Final row count 0. /health and /ready 200. Metrics unauthenticated 403 and bearer 200. Anonymous dashboard API 401.
- Prometheus targets healthy. Grafana proxy instant results up{job="atlas-services"}=1, sum(http_requests_total{route="/:code",status_code="302"})=1, sum(http_requests_total{status_code="429"})=2, sum(dependency_operation_duration_seconds_count{dependency="postgresql",operation="click"})=1 and sum(redis_mirror_reads_total{result="hit"})=1. Final mean non-probe PostgreSQL logical duration from sums/counts 5.76 ms. Two individual server-side redirect observations across builds 27.43 ms and 13.63 ms. These samples provide no throughput, overhead delta or capacity claims.
- Grafana API returned the provisioned atlas-operations dashboard and both data sources. Evaluated all 23 expressions with service/environment filters over 15 minutes through Grafana proxies. 22 returned samples, all 14 panels had at least one populated query. The 5xx query had no observations. No query errors. Zero failure baselines on panels 8/10 require observed dependency activity. No browser pixel review.
- LogQL request ID lookup matched a redirect. A recent sample contained no matches for synthetic credentials, code or destination. Indexed labels observed were service, environment, filename, service_name and detected_level. Collector positions persisted in positions.yml. No cAdvisor in this project, no container metric claims. Legacy services were left alone.

# Batch 03 | Product complete, verification partial

Baseline fix/batch-01-security-containment at 9f4c873, 16 modified and 23 untracked. Compared SHA-256 fingerprints across Git-listed files. No staging, migration, commit or push. See README for repeatable isolated commands.

- Local Vitest explicit paths with --reporter=dot. Original 71 passed. Updated the containment database double to supply stored rows and the unsafe-link fixture to include an unsafe authoritative row. Retained original assertions. Added a separate stale cache case.
- Product checkpoint 50 passed, 2 failed. Corrected mock expiry default to match PostgreSQL null and moved probes into a plugin after Swagger registration. Then 52 passed. Added five further checks. Final combined **128 passed, 0 failed, 0 skipped** across five files including 57 product cases. Checked Swagger JSON, access rules, concurrent mock increments and aliases, boundaries, query construction, invalidation failures and target guard. Mocks cannot verify PostgreSQL concurrency or actual Redis behavior.
- Local tsc.cmd --noEmit and separate tsc.cmd --ignoreConfig --noEmit --strict --skipLibCheck --target es2022 --module commonjs --esModuleInterop --types node with all seven test files and scripts/atlas-engine.ts passed. npm.cmd run build emitted ignored dist successfully. docker compose --env-file .env.example config --quiet passed with synthetic process credentials and Docker config access warning.
- docker version failed to connect, exit 1, access denied warning. No Docker resources started. Five integration cases blocked, zero executed. No outage, provider or fault tests. npm audit initially returned no report in sandbox. Authorized registry retries for full and --omit=dev audits returned findings (exit 1). See SECURITY_AUDIT.md.

## Disposable integration protocol for later verification

Use only newly provisioned healthy PostgreSQL and Redis containers, unique project, isolated volumes, distinct ephemeral loopback ports above 1024 excluding standard ports and synthetic credentials. Verify identities and port mappings independently. The development Compose stack is unsuitable.

Local guard requires NODE_ENV=test, fresh API_KEY, ATLAS_TEST_RUN of 32 lowercase hex characters, DATABASE_URL with user atlas_test, password and database atlas_test_<run>, plus password-authenticated REDIS_URL. Both hosts must be loopback without query or fragment. A separate GitHub-hosted CI allowlist accepts workflow service ports and testdb. Naming checks cannot prove ownership.

Only after verifying isolation apply existing migrations with the local prisma.cmd migrate deploy and run local vitest.cmd run tests/integration. The fixture sets 100 requests per minute for CRUD traffic. Rate exhaustion remains separately tested in isolation. Check actual persistence, TTL, readiness, shutdown and bounded outages before closing the gate. Remove only that disposable project's resources. No such commands ran in Batch 03.

# Batch 02 verification | Working tree at 9f4c873

Initial git status -sb -uall on fix/batch-01-security-containment showed 4 modified and 18 untracked. Pre-edit SHA-256 prefixes included src/app.ts 711D2EF9A6F7 and docker-compose.yml 125420FF468F. Git root, HEAD, package scripts and tracked plus untracked file hashes checked. No dependency changes.

- Local vitest.cmd run with explicit test paths and --reporter=dot. Checkpoints config 24 passed, containment 21 passed, backend 25 passed. Initial application tsc reported TS2684 for the limiter receiver. Bound it to the Fastify scope and reran successfully.
- Final command from repository root
  `.\node_modules\.bin\vitest.cmd run tests/config.test.ts tests/drivers.test.ts tests/backend.test.ts tests/containment.test.ts --reporter=dot`.
  Four files, **71 passed, 0 failed, 0 skipped**. Includes 1 mocked driver settings test. No cumulative counting. Application injection covered HTTP status and headers, direct peer IP, CORS, auth, protected metrics/docs, cache failures, database error masking, readiness, client startup/cleanup, repeated close and watchdog. Driver constructors were mocked. No actual signal delivery or network timeout measured.
- `.\node_modules\.bin\tsc.cmd --noEmit` and the same compiler with `--ignoreConfig --noEmit --strict --skipLibCheck --target es2022 --module commonjs --esModuleInterop --types node tests/containment.test.ts tests/backend.test.ts tests/config.test.ts tests/drivers.test.ts scripts/atlas-engine.ts` exited 0.
- `docker compose --env-file .env.example config --quiet` with process-only synthetic API_KEY and POSTGRES_PASSWORD exited 0. Docker user config access denied warning. Local npipe docker_engine version probe exited 1, failed to connect. No daemon changes or privilege escalation. **3 integration tests blocked, 0 executed**. Disposable PostgreSQL and Redis unverified. No live provider, fault, migration or container operations.
- git diff --check scoped to source, ignores and template passed. git check-ignore matched local env variants. Filtered credential review found synthetic test input and template placeholders only. No full history scan. See historical records below.

# Batch 00 verification | 2026-12-12

## Batch 01 update | 2026-12-12

Baseline main at 9f4c873, 4 tracked modifications and 17 untracked files including audit docs. git switch -c fix/batch-01-security-containment retained the tree. Pre-edit SHA-256 prefixes for src/app.ts BAFA746BBD27, public/index.html EA8C0BA0F1AC, scripts/atlas-engine.ts 5E813CA88F77 and docker-compose.yml 6F7853006F8C. Removing only the six binding prefixes in memory reproduced the Compose baseline hash.

- `.\node_modules\.bin\vitest.cmd run tests/containment.test.ts --reporter=dot` initially had a cold import timeout and duplicate metrics registrations (3 setup failures, 18 skipped). Increased setup allowance to 30 seconds and cleared the plugin's actual registry between apps. Next run 15 passed and 3 failed when / reached the short-code resolver. Explicit dashboard paths replaced wildcard static routing. Added coverage for /index.html.
- Final **21 passed, 0 failed, 0 skipped** in one file. Seven cases each for missing configuration, production with attempted enable flags and malformed values. Verified exact Fastify registrations without dispatching experimental requests, application initialization, both inert dashboard paths, health 200, creation 201 and cached redirect 302 with matching destination. Prisma and Redis mocked. Axios, fetch and socket connection attempts blocked and counted. Zero observed. No real server listener, script execution, provider or fault calls.
- `.\node_modules\.bin\tsc.cmd --noEmit` and `.\node_modules\.bin\tsc.cmd --ignoreConfig --noEmit --strict --skipLibCheck --target es2022 --module commonjs --esModuleInterop --types node tests/containment.test.ts scripts/atlas-engine.ts` both exited 0.
- `docker compose config --quiet` exited 0 with Docker user configuration access warnings. No engine or binding test. Existing integration suite 0/3 run because stores are unverified. No other isolated suite found.
- git diff --check -- src/app.ts reports two pre-existing trailing spaces relative to HEAD (metrics import and blank line near redirect). No cleanup of unrelated edits. Untracked files require separate review.

## Historical Batch 00 results

Local working tree on Windows, Node 25.2.1. Results apply to this snapshot. No installation, migrations, real datastore operations, external analysis, faults or deployment.

## Commands and results

- Get-Location, Get-Item, Get-ChildItem, [Environment]::OSVersion.VersionString and $PSVersionTable.PSVersion.ToString() confirmed [baseline](BASELINE_AUDIT.md). git --version, git rev-parse --show-toplevel, git --no-optional-locks status --short --branch, git log -5 --format="%h %as %s", git diff --stat and git ls-files --cached --others --exclude-standard identified the snapshot. Git warned about future CRLF conversion for both package files. git check-ignore .env matched and git ls-files .env returned nothing.
- Get-Content, Select-String and filtered PowerShell reads inspected source, docs, scripts, migration, workflow and configuration. Environment values suppressed. A recursive YAML wildcard also matched dependency workflows. Only the root .github/workflows/ci.yml was used for project CI findings.
- Get-Command node,npm, node --version, npm --version and npm ls --depth=0 showed 20 direct packages with no listed dependency errors. Key installed versions include Fastify 5.12.5, Prisma 5.22.0, ioredis 6.0.0, Zod 4.6.5, TypeScript 7.0.2, Vitest 4.1.11 and fastify-metrics 14.1.1.
- docker --version, docker compose version and docker compose config --quiet. Configuration parsed with exit 0 despite Docker user config access warnings. No engine or image check.
- npm run build -- --noEmit through PowerShell npm.ps1 warned "Unknown cli config --noEmit" and actually ran tsc with emission, exit 0. Used the compiled output for checks. dist was initially absent. Verified all 14 JS files against source paths and creation times, removed only those outputs with Remove-Item and deleted empty generated directories. Test-Path dist returned False.
- `.\node_modules\.bin\tsc.cmd --noEmit` exited 0 with no diagnostics. Both compiler checks cover src only, excluding tests, scripts and browser code.
- node -e with node:module stripTypeScriptTypes evaluated the local createUrlSchema in memory. HTTPS accepted, invalid text rejected, FTP accepted. Experimental API warning.
- Two PowerShell here-strings piped to node ran Fastify inject checks. The second added limiter call logging, metric samples and over-limit requests. Both exited 0. These were observations, separate from the Vitest suite.

## Reproduction of isolated checks

Build from the inspected tree in a disposable copy using existing packages. Before importing dist/app, substitute dist/core/redis and dist/core/prisma in the process-local CommonJS require.cache. Use Maps for Redis get/set and Prisma url.create/findUnique. Count url.update calls, return [1, 60000] through the rateLimit callback and stub rateLimitRead. Set a random process-only key and test mode. Call buildApp(), inject the sequence below and close the instance in finally. No TCP listener, dotenv startup or real clients. Do not follow redirects.

| Observation | Result |
|---|---|
| Health, missing key POST, malformed destination with key, HTTPS create with key | 200, 401, 400, 201 |
| Metadata with key, then clear cache and repeat | 200 twice. First only originalUrl, second also shortCode in the stub record. Two update calls before redirect. |
| Redirect created code, unknown code | 302 to https://example.com then 404. Three cumulative update calls. |
| Metrics after sequence | 200, process_cpu series and http_request_duration_seconds_count for versioned POST and metadata GET. No http_requests_total or redirect duration sample. |
| Return [6, 60000] for limiter | Health 200 and redirect 302 without limiter calls. POST hit limiter and returned 500 instead of intended 429. |

## Checks withheld

- npm test maps to vitest run. **0 of 3 cases executed** across tests/integration/health.test.ts and url.test.ts. Both import the real app. The create test writes a row and accepts 429 instead of requiring 201. No isolated pair of stores verified, no cleanup of created records in tests. No unit suite or lint script found.
- npm run dev (tsx watch src/server.ts) and npm start (node dist/server.js) skipped due to eager Redis and exposed controls. Full Compose startup would build/install and mount privileged host resources. CI db push changes schema. No running services started.
- npm audit withheld because registry access and dependency disclosure were outside this offline inspection. No advisory count or clean security verdict. No browser/CDN, live provider, performance or CI checks.
