# TEST-002 — Service-level Jest unit tests

| | |
|--|--|
| **Category** | Testing (TEST) |
| **Priority** | High |
| **Status** | Open |
| **Affected component** | every `apps/api/src/**/*.service.ts` |

## Description

The only non-trivial unit test on the NestJS backend is the
template `app.controller.spec.ts`. **None** of the 13 domain
modules has a dedicated service test. The current testing pyramid
is inverted: everything rests on manual smoke testing.

## Rationale / Impact

A refactor (e.g. changing `effectiveOwnerId`) can silently break
tenant separation, and manual testing will not catch it. Industry
practice is 60–80% line coverage at the service layer.

## Proposed solution

Service tests in priority order:

| Service | What it covers |
|---------|----------------|
| `AuthService` | register validation, password hashing, JWT issuance, worker-invite consumption |
| `effectiveOwnerId` | every branch of the tenant decision tree |
| `FieldGeometryService` | proj4 reprojection, ring closure, validation |
| `OperationService` | type validation, assignee scope, assignment notification |
| `EquipmentService` | image MIME/size, unlink of the previous image |
| `CropTypeService` / `OperationTypeService` | built-in key rejection, `(ownerId, key)` uniqueness |
| `WorkersService` | owner-only guards, invite lifecycle |

Mocking: pass `Repository<T>` mocks via a `mockRepo()` helper;
external services (Gemini, Ollama) live behind an interface (see
[TEST-004](./TEST-004-ocr-mocking.md)).

## Acceptance criteria

- [ ] Every domain service has a corresponding `*.spec.ts`.
- [ ] Line coverage ≥ 70% in the `coverageReporters` report.
- [ ] CI runs `npm run test:cov` and fails when coverage drops.

## Affected files

- `apps/api/src/**/*.service.spec.ts` (new)
- `apps/api/test/test-utils.ts` (new — mock repository helper)
- `apps/api/package.json` (`test:cov` thresholds)

## Related issues

- [TEST-003](./TEST-003-db-integration-tests.md)
- [TEST-004](./TEST-004-ocr-mocking.md)
