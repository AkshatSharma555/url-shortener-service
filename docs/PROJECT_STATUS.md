# Release update

The [release inventory](MIGRATION_05.md) supersedes the deployment and publication plans below. short05 and obs05 are active. The atlas04 containers were retired with all seven volumes preserved. Monitoring configuration and its two static checks moved to atlas-observability. Historical test counts refer to the pre-extraction suites.

# Batch 05 | 2026-12-21

Implemented and locally verified the standalone service, shared monitoring and isolated fault lab. Awaiting owner review. See [handoff](BATCH_05_HANDOFF.md), [tests](TEST_REPORT.md) and [rollback](MIGRATION_05.md). Existing branch fix/batch-01-security-containment and HEAD 9f4c873 retained. Mixed work remains uncommitted.

134 isolated service tests, five live integrations and 14 controller tests passed. Five synthetic scenarios completed. Existing atlas04 still serves its original data. short05 and obs05 are separate staged projects on 13001, 19091 and 3002. No owner cutover or public deployment. cAdvisor remains deferred. Earlier checkpoints below are historical.
# Atlas | Batch 04 checkpoint

Implemented Docker, telemetry and shared monitoring. The five blocked Batch 03 integration cases now pass on disposable stores. Final isolated suite 132 passed. Toolchain and application build passed. Both npm audits returned zero after targeted updates. Review [verification](TEST_REPORT.md), [risks](SECURITY_AUDIT.md) and [operations](../README.md).

The local atlas04 project uses loopback app 13000, Grafana 3001 and Prometheus 19090. Loki and stores are private. Keep the ignored local credentials with their own volumes. The original project is separate and was left untouched. Its published ports and broad collector access remain a risk.

No safe scoped cAdvisor path verified. Only process metrics are provisioned. Dashboard data verified through Grafana APIs. No browser rendering assessment or chaos testing. No production or research validation claim.

Branch fix/batch-01-security-containment at 9f4c873. Mixed pre-existing and new work is uncommitted. Review before staging. Batch 05 is pending owner approval.
