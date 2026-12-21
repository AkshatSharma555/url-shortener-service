# Batch 05 | 2026-12-21

Keep application telemetry compatible with any Prometheus and JSON collector. Use separate tokens and networks for normal and lab targets. No automatic data migration or retirement. Retain old monitored files in place while atlas04 is active. See [rollback](MIGRATION_05.md).

## Earlier checkpoints

# Decision log | 2026-12-12

| Status | Decision and rationale |
|---|---|
| Accepted for 00 | Audit the actual working tree and preserve owner changes. Treat README and PRD claims as context pending evidence. Only documentation persists. |
| Accepted for 00 | Use process-local substitutes for handler observations to avoid configured stores, provider calls and faults. No end-to-end assurance follows. |
| Owner direction | Keep the testbed and Atlas logically independent. Start with Compose and Prometheus. Human review is required. |
| Proposed | Contain embedded diagnostics first. Separate telemetry consumers from request serving. Preserve independent storage and keep analytics off the redirect path. |
| Open | Identity model, event delivery guarantees, logging stack, future databases, retention, provider consent, API compatibility, optional product features and evaluation thresholds. |

Append dated decisions with status, evidence, owner approval and consequences. No inference of approval from prototype files.

## Batch 01 | 2026-12-12

Owner authorized containment. Omit both experimental modules from the application graph in all modes. An environment switch alone cannot authorize disruptive actions or raw telemetry export. Preserve dormant code for separate lab and Atlas reviews. Disable the CLI entry point and serve only the static notices at / and /index.html because the wildcard overlapped short-code routing. Bind local Compose host ports to 127.0.0.1, preserving service names and container ports. No running infrastructure changed.

## Batch 02 | Approved accelerated scope

- Validate process and dotenv inputs before importing dependent modules. Direct execution binds locally. Container binding is explicit. Protect docs by peer address and expose metrics remotely only with bearer authorization.
- Keep the distributed limiter mandatory. Redis cache reads and writes are best effort after admission. Never retry ambiguous database writes automatically. Prefer driver deadlines over races with uncancelled promises.
- One app owns store connections through Fastify hooks. Register signals only at executable startup and bound drain time. Preserve Batch 01 isolation.
- Use the six-batch roadmap. Live store validation moves to 03 because the local Docker Engine is inaccessible. No approval for later batches implied.

## Batch 03 | Product implementation

- Keep administrative access under the existing key. Aliases are immutable and case-sensitive. Unique database inserts decide conflicts. Reuse after deletion and multiple codes per destination are permitted. Generated codes retry uniqueness conflicts only.
- PostgreSQL owns management data, expiry and redirect selection. Keep the existing cache key as a bounded mirror. No cached destination can bypass a later update or deletion. Reassess the cost of maintaining this mirror after measurement.
- Count validated GETs with an awaited conditional atomic increment. Never retry ambiguous writes. Preserve the redirect on uncertain persistence failure. Detailed event deduplication belongs to future analytics.
- UTC expiry may be in the past. Keep records manageable. No schema migration. Configured public prefixes take precedence over host headers.
- Docker remains inaccessible. Owner review required before follow-on work.

## Batch 04 | Shared local observability

Use a separate atlas04 Compose project and fresh volumes. Keep original resources untouched. Ports 13000 and 19090 avoid the legacy app and Prometheus. Grafana uses 3001. Pin official images by content digest. Use local file credentials and a non-root Node 22 runtime. Reuse Fastify's metrics registry and runtime collectors with custom HTTP and logical operation timing. The destination mirror remains advisory.

Use bounded asynchronous Pino file output, isolated read-only Alloy access and internal Loki. No Docker socket. Skip cAdvisor until a safe compatible scoped path is approved. Preserve the unused owner Promtail configuration. No new services beyond the approved monitoring stack. No Batch 05 work authorized here.
