# Release update

The [release inventory](MIGRATION_05.md) supersedes the deployment and publication plans below. short05 and obs05 are active. The atlas04 containers were retired with all seven volumes preserved. Monitoring configuration and its two static checks moved to atlas-observability. Historical test counts refer to the pre-extraction suites.

# Batch 05 engineering handoff | 2026-12-21

Three independent repositories share a telemetry contract. No parent Git repository, data migration, deployment retirement, commit or publication. See [migration inventory](MIGRATION_05.md) and [verification](TEST_REPORT.md).

```text
short05 URL API -> private PostgreSQL + Redis
               -> optional normal metrics and JSONL -> obs05
k6 -> lab API -> private proxy -> tmpfs stores
              -> isolated lab metrics and JSONL -> obs05
obs05 Prometheus + Loki -> Grafana and future independent readers
```

- url-shortener-service owns link data, security, HTTP and telemetry emission. Start using [README](../README.md). No monitoring startup dependency. The normal staged endpoint is http://127.0.0.1:13001.
- atlas-observability owns Prometheus at http://127.0.0.1:19091, Grafana at http://127.0.0.1:3002/d/atlas-operations and private Alloy/Loki. Follow its README for targets, secret files and scoped log volumes. Recreate optional network membership with compose.monitoring.yml on future upgrades.
- atlas-fault-lab owns disposable project provisioning, safety, synthetic traffic, evidence and ground truth. Its docs/STATUS.md records the private answer key. Blind exports exclude experiment names and injected actions. Natural incidents require no laboratory access.

## Review evidence

134 service regressions, five live integrations and 14 controller tests passed. Both npm audits reported zero. All five lab scenarios recovered and cleaned up. PostgreSQL delay raised business mean from 17.3 to 395.8 ms and back to 10.0 ms. Redis delay and PostgreSQL disconnect yielded six and ten business 503s respectively, with the expected readiness transitions and continued liveness. Throttling returned ten 429s in 24 requests. No restart required. Baseline logs were recovered by requery following a file discovery fix. See each repository's status for signal limitations.

Keep the existing atlas04 installation on 13000/19090/3001 until explicit cutover approval. It remains the previous dataset. The new deployment has separate stores. Rehearse backup and restore to fresh storage, verify links and counters and plan a single-writer switch before retiring anything. Avoid port reassignment until approval.

## Publication and next work

Review every untracked file, Git history, dependency licenses, image scans and secret exclusions. Keep generated data and credentials local. Publish the business service first after reviewing the historical deployment files, then shared monitoring and finally the operator-only laboratory after safety review. Preserve licensing decisions. CI definitions require hosted validation. Next design independent authentication with owned data, explicit identity and authorization semantics and shared telemetry. No automatic transfer of existing administrative ownership. Public deployment still needs TLS, abuse controls, tested restores, alerting, credential management and capacity evaluation.
