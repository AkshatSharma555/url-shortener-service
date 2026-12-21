# Batch 00 baseline | 2026-12-12

Verified the selected writable workspace, current directory and Git root at `C:\microservices\url-shortener-service`. Ordinary access sufficed. Windows NT 10.0.19045, PowerShell 7.7.0, Git 2.52.0.windows.1, Node 25.2.1 and npm 11.20.0. Docker CLI 29.8.1 and Compose v5.5.1 reported versions with a Docker user config access warning. Engine availability unverified.

main tracking origin/main, HEAD 9f4c873 (2026-10-04, README revision). Prior commits fbd9563, bfb5b02, e7648a3 and d4705a4 concern Swagger/CORS, Alpine Prisma support and CI service containers. No remote refresh.

Initial unstaged changes were Dockerfile, package.json, package-lock.json and src/app.ts. Initial untracked files were docker-compose.yml, prometheus.yml, promtail-config.yaml, public/index.html, scripts/atlas-engine.ts, src/modules/atlas/atlas.routes.ts and src/modules/chaos/chaos.routes.ts. Nothing staged. Local prototypes are part of this assessment. No attribution or deployment is inferred.

## Capability matrix

Verified means observed in isolated handler checks only. Persistence and live dependencies remain unverified.

| Capability | Classification | Evidence or gap |
|---|---|---|
| URL shortening | Implemented and verified | 201 and generated code with substitutes. Returned host fixed to localhost. |
| URL validation | Partially implemented | Invalid text rejected, FTP accepted despite HTTP(S) message. |
| Unique short codes | Implemented but unverified | Seven Base62 characters and unique DB index. Collision recovery absent. |
| Custom aliases | Missing | No alias input in schema. |
| Redirect handling | Implemented and verified | 302 and destination header, unknown code 404. |
| Duplicate handling | Missing | Each creation generates a new code. Desired policy open. |
| Expiration | Partially implemented | Schema field only. |
| Link management | Partially implemented | Single metadata read, no list, update or delete. |
| Search and filtering | Missing | No query API. |
| Click tracking | Partially implemented | Reads inflate totals and background writes can fail. |
| Analytics integration | Missing | Local counter only. |
| Authentication integration | Partially implemented | Shared key, no identity service or ownership. |
| Responsive frontend | Partially implemented | Responsive diagnostics grid only. Browser behavior untested. |
| API consistency | Partially implemented | Versioned routes but inconsistent errors, data and rate responses. |

README describes metadata as public and the container as non-root. The handler requires a key and Dockerfile has no USER instruction. docs/ARCHITECTURE.md describes uniform errors and tracing beyond what was observed. docs/PRD.md uptime and latency figures are targets without benchmark evidence. Preserve these historical documents pending review.

See [architecture](CURRENT_ARCHITECTURE.md), [test evidence](TEST_REPORT.md) and [risk register](SECURITY_AUDIT.md).
