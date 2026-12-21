# Batch 05 | 2026-12-21

The optional shared stack uses Prometheus at http://prometheus:9090/api/v1/query_range and Loki at http://loki:3100/loki/api/v1/query_range on its protected monitoring network. Filter service, environment and instance. Correlate requestId in JSON within UTC windows. Check up, gaps and counter resets. Missing data is unknown. Use only reviewed blind evidence for evaluation. A future reader should consume these APIs without any controller dependency.

## Earlier checkpoints

# Atlas adapter readiness | Batch 04

The live local testbed uses one Prometheus, Grafana, Loki and Alloy installation. See [contract](OBSERVABILITY_CONTRACT.md) for actual metric names, topology, error meanings, UTC schema and correlation, and [operations](../README.md) for reproduction. No intelligence engine is connected.

## Read interfaces for a future authorized adapter

Join only the monitoring network. Use bounded time windows, query timeouts, result limits and least-privilege mediation before adding any untrusted client. The private endpoints currently trust project network peers.

- Prometheus at http://prometheus:9090/api/v1/query accepts query and optional time. Use /api/v1/query_range with start, end and step in Unix seconds (15s or longer). Inspect /api/v1/targets and up first. Use rates with multiple scrapes, preserve raw sample timestamps, and account for resets.
- Loki at http://loki:3100/loki/api/v1/query_range accepts URL-encoded LogQL, start and end in nanoseconds, direction and limit. Preserve UTC event time and stream labels. Parse JSON and match requestId within service and time. Never turn request IDs into index labels.
- Model edges from URL service to mandatory Redis admission, PostgreSQL persistence and best-effort Redis mirror. Readiness requires both stores. The mirror cannot replace authoritative reads. Distinguish 409, 410 and 429 from server failures. Click counts cannot prove delivery.
- Preserve source, query, UTC interval, service, sample count and evidence reference. Treat absent scrapes, insufficient rate samples, missing log segments and unavailable container counters as unknown. Exclude secrets and untrusted payloads. Require human review of any future recommendation.

## Extend without duplicating infrastructure

For each approved Authentication or Analytics service, allocate a distinct service label, data network, log volume, bearer secret and scrape target. Attach the workload to monitoring. Add a separate authenticated job to prometheus.yml, a read-only mount to Alloy and a matching static target in observability/config.alloy. Reuse the event processor. Keep environment labels consistent. Extend the dashboard variable queries to match the new job names if using separate jobs. Service and environment filters must resolve before comparing workloads. Verify unauthorized rejection, bounded routes, request-ID lookup and ordinary traffic before admitting a source.

The original Promtail configuration and experimental Atlas scripts remain inactive in atlas04. Container resource collection requires a separate platform and permissions review. No controlled experiments were performed.
