# PROD-002 — Postgres backup strategy

| | |
|--|--|
| **Category** | Production readiness (PROD) |
| **Priority** | Critical |
| **Status** | Open |
| **Affected component** | `docker-compose.yml`, ops documentation |

## Description

The `fieldvision_pg` named volume is the single storage layer for
the database, and there are no automated backups. A disk crash,
accidental `docker volume prune`, or hardware failure would mean
total data loss.

## Rationale / Impact

Data loss destroys user trust. Recovering a single field record
takes hours of manual work (re-running OCR, re-correcting the
segment table).

## Proposed solution

1. **Daily `pg_dump`** via cron (or a Kubernetes CronJob), writing
   to a local directory.
2. **Off-site copy** to an S3-compatible target (AWS S3,
   Backblaze B2, MinIO) using `restic` or `aws s3 cp`.
3. **Retention policy:** 7 daily + 4 weekly + 12 monthly snapshots.
4. **Restore drill** monthly in a separate staging environment.
5. **Version-controlled `backup/restore.sh`** scripts in the repo.

Example docker-compose service:

```yaml
backup:
  image: postgres:16-alpine
  command: >
    sh -c "while true; do
      pg_dump -h db -U fieldvision -d fieldvision > /backup/$(date +%Y%m%d_%H%M).sql
      find /backup -mtime +7 -name '*.sql' -delete
      sleep 86400
    done"
  volumes:
    - fieldvision_backup:/backup
  depends_on:
    db: { condition: service_healthy }
```

## Acceptance criteria

- [ ] Daily `pg_dump` runs automatically.
- [ ] Snapshots are mirrored to off-site storage.
- [ ] A documented "restore drill" is rehearsed monthly.
- [ ] Retention policy is in place.
- [ ] Monitoring alerts when the latest successful backup is older
      than 25 hours.

## Affected files

- `docker-compose.yml`
- `scripts/backup.sh` (new)
- `scripts/restore.sh` (new)
- `docs/operations.md` (new)

## Related issues

- [PROD-003](./PROD-003-uploads-backup.md)
- [PROD-006](./PROD-006-health-metrics.md)
