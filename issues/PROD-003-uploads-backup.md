# PROD-003 — Backup of the `fieldvision_uploads` volume

| | |
|--|--|
| **Category** | Production readiness (PROD) |
| **Priority** | High |
| **Status** | Open |
| **Affected component** | `docker-compose.yml`, backup scripts |

## Description

Equipment images live in the `fieldvision_uploads` Docker volume.
Alongside the Postgres backup we need to back up this volume too,
because `Equipment.imageUrl` only stores the URL — if the underlying
file disappears, the UI shows a broken image.

## Rationale / Impact

Not a hard data-loss issue (metadata survives), but the user
experience suffers: equipment image uploads are time- and
bandwidth-intensive, and re-uploads are often impossible (the
original photo is gone).

## Proposed solution

1. A `restic` or `rsync`-based script syncs the `uploads/` directory
   daily to an S3-compatible bucket.
2. Retention: 30 days, incremental.
3. Reuse the same `backup` service as Postgres
   ([PROD-002](./PROD-002-postgres-backup.md)); parameterise it to
   also handle the file system.

## Acceptance criteria

- [ ] The `uploads/` directory is mirrored off-site daily.
- [ ] Restore process is documented.
- [ ] Incremental mode keeps storage usage reasonable.

## Affected files

- `docker-compose.yml`
- `scripts/backup.sh`
- `scripts/restore.sh`
- `docs/operations.md`

## Related issues

- [PROD-002](./PROD-002-postgres-backup.md)
- [TECH-003](./TECH-003-equipment-kep-optimalizacio.md)
