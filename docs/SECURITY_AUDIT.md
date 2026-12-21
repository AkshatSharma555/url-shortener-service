# Batch 05 | 2026-12-21

No executable AI or chaos modules remain in src. Direct prototype packages removed. Keep old configuration solely for the preserved atlas04 installation. Production work includes image and history scanning, TLS, gateway trust, ownership controls, abuse prevention, tested backup and restore, credential rotation, capacity and operational alerts. Docker administrators can inspect local secrets.

## Earlier checkpoints

# Batch 04 | Current disposition

- npm audit reported 11 total findings and 8 production before updates. Critical transitive Vite 8.3.2 affected exposed development server paths via Vitest. Tests run locally without a public dev server. Direct Zod 4.6.5 had oversized collection validation risk. HTTP body and schema limits reduced exposure. Transitive follow-redirects 1.16.1 via Axios had a cross-realm sensitive-header redirect risk. The dormant Atlas code uses Axios and normal requests never fetch destinations.
- Advisory ranges required Vite beyond 8.3.6 on this line, Zod at least 4.6.6 and follow-redirects beyond 1.16.1. Targeted lockfile resolutions include Vite 8.4.4, Vitest 4.1.12, Zod 4.6.7, follow-redirects 1.16.3 and Fastify 5.12.10. Two moderate glob/minimatch findings remained until updating @fastify/static 10.1.7 to 10.1.12 within its existing range. Its supported transitive versions now include glob 14.0.9 and minimatch 11.0.20. Full and production npm audits both returned zero. No forced fixes. This excludes container OS and infrastructure image vulnerabilities.
- The new project uses loopback publications, private stores and Loki, non-root app, ignored random local credentials, secret-file metrics authentication and Grafana admin setup. No Docker socket, privileged containers or broad host mounts. Grafana anonymous access denied. Infrastructure secrets still require trusted local Docker operators. Protect .atlas-secrets and prevent credential reuse.
- The original project independently resumed with broad host publications, Promtail and cAdvisor. Its collectors may discover containers beyond its project. It remains outside this change. Review isolation separately. Do not expose the host to untrusted networks.
- Retain unresolved application risks below. No intentional dependency failures, AI calls, fault simulation, image vulnerability scan or public deployment.

# Batch 03 security disposition

Management uses one administrative key. Strict payloads reject code changes, unknown fields and unsupported destinations. Reserved aliases are blocked. OpenAPI remains local. Management and redirect responses request no-store. Pagination and search lengths are bounded. Public links use a validated prefix independent of request Host. Experimental handlers remain absent.

Pending risks include shared administrative access, malicious HTTP(S) destinations, reuse of deleted aliases, substring scan cost, concurrent changes between offset pages, stale Redis mirror contents until TTL and uncertain write outcomes. No product schema changes or live security assurance.

npm audit returned 11 dependency findings (1 critical, 2 high, 7 moderate, 1 low). The overlapping production-only audit returned 8 (2 high, 5 moderate, 1 low). Production high findings affect follow-redirects and zod. Assess affected versions and reachability before exposure. No automatic fixes or dependency changes. Earlier advisory deferrals are superseded by these results.

# Batch 02 disposition

This update supersedes historical findings below for the current working tree.

- **Resolved in isolated checks** — startup order, field-only validation errors, loopback defaults, unsafe destination protocols and userinfo, exact CORS policy, 429 propagation, redirect limit coverage, dependency errors and repeatable shutdown. All Batch 01 containment checks retained.
- **Mitigated** — external Compose credentials, loopback docs, restricted metrics, explicit driver timeouts and retries, safe log fields and disabled automatic URL logging. Compose environment variables remain visible to authorized container administrators. No rotation performed. Shared API key has no user ownership. A same-host reverse proxy could defeat loopback checks. Deny public forwarding of docs and metrics.
- **Pending** — live outage and timeout validation, readiness under partial degradation, privileged mounts, Docker socket and log scope, dependency advisory review, product data integrity and abuse prevention. A valid HTTP(S) URL can still point to an unsafe site. No production approval.

# Security and reliability review | Batch 00

## Batch 01 disposition | 2026-12-12

The original findings below describe the pre-containment snapshot. Current status takes precedence.

- **Resolved in the service** — fault and analysis plugins have no imports or registrations in buildApp. Route table checks passed in three configurations. No enable flag. The prototype files remain unsafe to register directly.
- **Resolved on the dashboard** — both served paths return static disabled notices. No script, model rendering, control or CDN script remains.
- **Mitigated** — scripts/atlas-engine.ts no longer loads environment data or invokes analysis at module scope. Direct invocation reports disabled. Reviewed statically only. The preserved prototype still needs export consent, redaction, deadlines and validation before any future use.
- **Partially mitigated** — all six Compose host publications bind to IPv4 loopback. Internal bridge access, inline credentials, privileged cAdvisor, broad mounts, Docker socket access and unfiltered discovery remain. No running containers were changed. Direct Node startup still listens on all interfaces.
- **Pending** — other findings below, including Redis waits, URL policy, redirect limits, 429 handling, public metrics, CORS, shared key, configuration order, error redaction and data quality. No production approval.

## Original findings

Severity reflects potential impact if exposed. Confirmed means code or isolated observation supports the behavior. Reachability outside this workspace, compromise and live credentials are unverified. No offensive tests.

| Priority | Evidence and impact | Recommended control |
|---|---|---|
| Critical | src/app.ts and src/modules/chaos/chaos.routes.ts register unauthenticated state-affecting GETs even in production mode. One blocks the Node event loop for five seconds. Availability risk confirmed in source. | Remove registration from normal builds and hide UI controls. Require isolated lab access and fail closed. |
| High | src/modules/atlas/atlas.routes.ts accepts unauthenticated analysis requests. It forwards raw telemetry to Cohere if dependencies work. scripts/atlas-engine.ts repeats that flow. Data disclosure, cost and instruction injection are potential outcomes. | Disable external analysis by default. Separate from URL service, authorize reviewers, minimize and redact evidence, bound spend and time. |
| High | public/index.html assigns parsed model Markdown to innerHTML without sanitization. Untrusted telemetry can influence output. Possible browser script execution, untested. CDN scripts also lack integrity controls. | Render plain text or sanitize allowlisted markup. Pin assets and restrict content sources. |
| High | docker-compose.yml has inline database and API credentials, published backend ports, privileged cAdvisor with host mounts and Promtail Docker socket access. promtail-config.yaml discovers containers without a project filter. Potential host exposure and unrelated log ingestion. | Keep local secrets outside tracked files, rotate reused values if exposed, restrict bindings and collection scope, minimize host access. |
| High | src/core/redis.ts sets maxRetriesPerRequest to null. src/modules/urls/url.service.ts awaits cache operations even after DB commit. Outages can stall requests or return failure after persistence. No explicit overall DB or Axios deadlines found. | Bound queues, retries and dependency time. Define separate cache fallback and limiter failure policies. Protect create retries from duplicates. |
| High | url.schema.ts accepts FTP despite its message. url.controller.ts redirects stored destinations without scheme checks. Potential unsafe navigation and link abuse. | Enforce parsed HTTP(S) destinations, size and credential rules and review previously stored links. Add abuse controls. |
| Medium | src/app.ts, src/core/errors.ts and isolated checks show no limiter call for redirect, over-limit create becoming 500. Reflected CORS, public metrics and diagnostics widen access. Shared key in src/core/auth.ts provides no owner boundaries. | Explicit route policies, correct 429 mapping, restrict origins and internal endpoints. Define ownership before multi-user use. |
| Medium | src/server.ts loads dotenv after Redis import. No signal handling, Redis close or Prisma disconnect hook found. Dockerfile lacks USER. | Validate configuration before imports, drain requests and close clients, run least privileged. |
| Medium | url.service.ts and url.controller.ts count metadata reads, lose failed background increments, vary response fields and emit localhost links. expiresAt is ignored. Unique conflicts become generic failures. | Split lookup from counting, define stable DTO and public base URL, bound collision retries. Decide expiration semantics. |
| Medium | src/core/errors.ts and atlas.routes.ts log raw errors. Request paths, exception details and outbound configuration could expose sensitive context. | Redact before logging and before export. Return stable safe errors. |
| Low | prisma migration has two shortCode indexes. src/utils/base62.ts uses modulo bias. | Review query plans before dropping redundancy. Consider uniform generation. |

.env is ignored and excluded from Docker context. CI contains literal test configuration. No live secret validity or historical secret scan was attempted. .env.example is incomplete. Prisma uses typed operations with an indexed unique lookup. No raw SQL interpolation or server fetch of submitted destinations found. The analysis targets are fixed. No demonstrated SQL injection or destination-based SSRF. No evidence of a missing index for the existing lookup. Pool capacity and provider defaults were not measured.
