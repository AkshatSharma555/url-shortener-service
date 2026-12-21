# Release and rollback

The active local installation is short05 (HTTP 13001) and obs05 (Prometheus 19091, Grafana 3002). The old atlas04 containers were stopped with exit 0 and removed individually. Its seven volumes, images, private configuration and networks were retained. No link data was transferred. Never point another database at its mounted volume.

On the original host only, the ignored .rollback-atlas04 directory contains inventory.json, rollback.yml, original config files and the old runbook. Keep the separate .atlas-secrets directory intact. Back up privately. For an approved rollback verify the inventory image IDs, all seven named volumes, free loopback ports 13000/19090/3001 and absence of another writer. Never recreate missing volumes or regenerate credentials as a recovery step.

```powershell
docker compose -p atlas04 --env-file .rollback-atlas04/.env.example -f .rollback-atlas04/rollback.yml config -q
docker compose -p atlas04 --env-file .rollback-atlas04/.env.example -f .rollback-atlas04/rollback.yml up -d --no-build --pull never --wait
```

The configuration was validated without restoring or restarting the retired services. Do not run the standalone Compose file under project name atlas04.
