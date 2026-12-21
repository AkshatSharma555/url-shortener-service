# Project Atlas | Provisional scope

Owner Akshat Sharma, Information Technology engineering student. Codex Desktop on Windows handles authorized engineering batches. ChatGPT provides external planning and review. This scope comes from the owner's Batch 00 brief. No research papers were reviewed.

The research question is how heterogeneous operational telemetry can support explainable, evidence-linked recommendations reviewed by people. Atlas complements monitoring and AIOps. The contribution under study is integration, architecture, evidence synthesis and explainability. Algorithmic novelty, global uniqueness, autonomous remediation and production-scale validation are outside the claims.

## Two independent systems

1. A controlled URL platform should produce real request and dependency signals. Only the shortener is established here. Identity, analytics, gateway and shared product UI are proposals. Notifications need a concrete use case.
2. Atlas should ingest metrics and logs, normalize and correlate them, add dependency context, detect anomalies, rank candidate causes, assemble evidence and validate assisted explanations before human review. Compare rankings and evidence against recorded fault windows in controlled experiments.

Compose and Prometheus are initial targets. Existing storage, log tooling and communication choices need review before wider adoption. Kubernetes, advanced causal inference and multi-agent reasoning are outside V1. See [decisions](DECISIONS.md) and [roadmap](DEVELOPMENT_ROADMAP.md).
