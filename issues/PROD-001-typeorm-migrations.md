# PROD-001 — Replace TypeORM `synchronize: true` with migrations

| | |
|--|--|
| **Category** | Production readiness (PROD) |
| **Priority** | Critical |
| **Status** | Open |
| **Affected component** | `apps/api/src/app.module.ts`, new `apps/api/src/migrations/*` |

## Description

`app.module.ts` currently configures TypeORM with `synchronize: true`.
This is convenient in development: any entity change is mirrored to
the schema on boot. **In production it is dangerous** — column drops,
type changes, and index rebuilds can cause data loss.

## Rationale / Impact

A production deployment is not safe while this is enabled. Schema
changes are uncontrolled and not reversible.

## Proposed solution

1. **Introduce the TypeORM migration CLI:** in `apps/api/package.json`,
   ```json
   "migration:generate": "typeorm migration:generate -d ./typeorm.config.ts",
   "migration:run": "typeorm migration:run -d ./typeorm.config.ts",
   "migration:revert": "typeorm migration:revert -d ./typeorm.config.ts"
   ```
2. Add a `typeorm.config.ts` data-source for the CLI.
3. Generate an initial `0000-initial.ts` migration that captures the
   current schema.
4. In `app.module.ts`: `synchronize: process.env.NODE_ENV !== 'production'`
   and `migrationsRun: process.env.NODE_ENV === 'production'`.
5. Dockerfile/compose: the `api` service runs pending migrations on
   startup.
6. Developer workflow: after adding a new column, run
   `npm run migration:generate -- AddXxx`, review by hand, and commit
   the migration.

## Acceptance criteria

- [ ] `synchronize` is enabled only when `NODE_ENV !== 'production'`.
- [ ] `0000-initial.ts` fully describes the current schema.
- [ ] `docker compose up` in production mode runs migrations
      automatically.
- [ ] CI fails if the generated migration diverges from the entities.
- [ ] Workflow is documented.

## Affected files

- `apps/api/package.json`
- `apps/api/typeorm.config.ts` (new)
- `apps/api/src/app.module.ts`
- `apps/api/src/migrations/0000-initial.ts` (new)
- `apps/api/Dockerfile`

## Related issues

- [PROD-002](./PROD-002-postgres-backup.md)
- [OPS-001](./OPS-001-ci-cd-pipeline.md)
