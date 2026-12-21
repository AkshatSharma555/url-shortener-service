# URL Shortener Service

- Start with docs/PROJECT_STATUS.md, PROJECT_CONTEXT.md and DECISIONS.md in docs. Check Git root, branch and status. Distinguish HEAD, owner edits and new work. Preserve all unrelated changes.
- Agree on one bounded batch, acceptance checks and exclusions. Stop for owner review after each batch. Avoid installs, migrations, commits, deployments and external API calls unless authorized.
- Inspect package scripts first. Use local TypeScript with --noEmit for type checks. Build covers src only. Vitest imports live Redis and writes PostgreSQL. Verify disposable targets and synthetic credentials before integration runs. Close only resources you started.
- Treat .env, connection strings, request data and telemetry as sensitive. Never print values. Avoid live diagnostics and fault routes. Keep faults off by default and isolated from production.
- Keep URL ownership independent from Atlas. Protect redirect latency. Use route templates in metrics and redact logs.
- Record commands, scope, evidence, failures and blockers in docs/TEST_REPORT.md. Update status, decisions and affected architecture or risk notes. Check final Git status including untracked files. Keep historical audit results dated.
