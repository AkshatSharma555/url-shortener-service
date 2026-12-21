# Batch 05 | 2026-12-21

Batch 05 separates the service, shared collectors and independent experiment controller. Review live evidence and recovery limitations before publication. Next candidate is independent authentication with its own data and an explicit authorization contract. No implementation authorized here.

## Earlier checkpoints

# Accelerated roadmap | Owner direction in Batch 02

Each batch depends on review of the previous checkpoint. Preserve service ownership and keep experimental handlers unreachable through normal execution.

| Batch | Scope | Evidence and remaining gate |
|---|---|---|
| 00 | Repository audit | Approved. Baseline and risks recorded. |
| 01 | Experimental containment | Approved. Preserve 21 regression cases. |
| 02 | Backend stabilization | Approved. Isolated checks retained. |
| 03 | Product and integration | Product complete. Five previously blocked live cases passed during 04. |
| 04 | Docker and observability | Local stack running. Isolated and disposable integration tests passed. Metrics and logs verified through Grafana APIs. Scoped cAdvisor unavailable. Review before 05. |
| 05 | Controlled fault laboratory and final verification | Require production exclusion, isolated operator access, bounded runs, ground truth, cleanup and recovery evidence before research evaluation. |

Additional services and provider access require separate authorization.
