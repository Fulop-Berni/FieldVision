# OPS-002 — Test-data seeder script

| | |
|--|--|
| **Category** | DevOps (OPS) / DX |
| **Priority** | Medium |
| **Status** | Open |
| **Affected component** | new `apps/api/scripts/seed.ts` |

## Description

In a fresh developer environment the database is empty. The first
thing every new developer, demo, or e2e run does is register a
user, create a few fields, etc. — slow and context-heavy.

## Rationale / Impact

A seed script:
- speeds up developer onboarding,
- gives a reproducible demo state for presentations,
- can act as a pre-condition for e2e tests.

## Proposed solution

1. **`scripts/seed.ts`** (TypeScript, `ts-node`):
   - one owner `anna@demo.fieldvision`,
   - one worker `bela@demo.fieldvision` (in Anna's team),
   - 3 fields with different `cropKey` values (`wheat`, `corn`,
     `barley`), Stereo 70 coordinates around Ațințiș,
   - 5 pieces of equipment in different statuses,
   - 4 operations, one assigned to Béla,
   - 2 custom `CropType`s (`canola = Repce`, `sunflower = Napraforgó`),
   - 1 custom `OperationType` (`plowing = Szántás`).
2. **CLI**: `npm run seed [--reset]` — optional `--reset` deletes
   existing demo data first.
3. **Note:** dev / staging only — the script checks a
   `SEEDER_ALLOWED` env var and refuses to run in production.

## Acceptance criteria

- [ ] `npm run seed` is a single command.
- [ ] Idempotent (re-runs don't create duplicates).
- [ ] `--reset` clears the `demo.*` users and related data.
- [ ] `SEEDER_ALLOWED=false` blocks execution.
- [ ] Referenced in the README + DOC-002.

## Affected files

- `apps/api/scripts/seed.ts` (new)
- `apps/api/package.json`
- `README.md`

## Related issues

- [TEST-001](./TEST-001-playwright-e2e.md)
- [DOC-002](./DOC-002-readme-bovites.md)
