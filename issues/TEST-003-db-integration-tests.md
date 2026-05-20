# TEST-003 — Database integration tests (Testcontainers)

| | |
|--|--|
| **Category** | Testing (TEST) |
| **Priority** | Medium |
| **Status** | Open |
| **Affected component** | new `apps/api/test/integration/*`, `package.json` |

## Description

Service tests run fast against mocked repositories but do not
exercise TypeORM mapping, unique constraints, FK CASCADE rules,
or indexes. A missing migration or a misconfigured relation cannot
be caught at the unit-test level.

## Rationale / Impact

Schema-level bugs surface only in production. A single accidental
`onDelete: CASCADE` swap could cascade-delete thousands of rows.

## Proposed solution

1. Use the **`testcontainers`** npm package to spin up a Postgres 16
   container per test run.
2. A dedicated `jest.integration.config.ts` keeps integration tests
   separate from unit tests.
3. Suite ideas:
   - `Field` + `FieldInputStereo70` + `FieldGeometryWgs84` 1:1
     CASCADE behaviour.
   - The `(ownerId, key)` unique index on `CropType`.
   - `Operation`'s dual FKs (`assigneeId`, `assignedById`).
   - `Notification` cascade deletion when the recipient is removed.
4. **CI:** a separate job, `npm run test:integration`.

## Acceptance criteria

- [ ] `npm run test:integration` runs locally and in CI.
- [ ] At least 8 integration test cases.
- [ ] Full run ≤ 60 seconds.
- [ ] Tests are isolated (each within its own transaction).

## Affected files

- `apps/api/test/integration/*.spec.ts` (new)
- `apps/api/jest.integration.config.ts` (new)
- `apps/api/package.json`

## Related issues

- [TEST-002](./TEST-002-service-unit-tests.md)
- [PROD-001](./PROD-001-typeorm-migrations.md)
