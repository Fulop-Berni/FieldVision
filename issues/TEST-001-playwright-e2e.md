# TEST-001 — Playwright end-to-end test suite

| | |
|--|--|
| **Category** | Testing (TEST) |
| **Priority** | High |
| **Status** | Open |
| **Affected component** | new `e2e/` folder, `package.json`, CI |

## Description

The project has no end-to-end tests today. The manual
`curl` smoke matrix covers the main API flows, but does not exercise
the browser interactions (map drawing, OCR upload, the wizard).

## Rationale / Impact

Regressions can slip in unnoticed during feature work or refactors.
Playwright runs headlessly in Docker and integrates well with CI.

## Proposed solution

1. Install **`@playwright/test`** in the `apps/web` workspace.
2. **Test fixtures:**
   - `tests/auth.spec.ts` — register, log in.
   - `tests/field-wizard.spec.ts` — three-step wizard with manual
     coordinate input.
   - `tests/equipment.spec.ts` — create equipment, upload image.
   - `tests/operation.spec.ts` — assign an operation to a worker.
   - `tests/tipusok.spec.ts` — custom-type management.
3. **DB reset fixture:** each test registers a fresh owner (unique
   email) so runs are isolated.
4. **CI integration:** GitHub Actions brings the stack up with
   `docker compose up` and runs Playwright against it.

## Acceptance criteria

- [ ] At least 5 e2e test files, all green.
- [ ] Run in CI, `playwright-report.html` saved as an artifact.
- [ ] Suite completes in ≤ 3 minutes.
- [ ] Trace files attached on failure.

## Affected files

- `apps/web/playwright.config.ts` (new)
- `apps/web/tests/*.spec.ts` (new)
- `.github/workflows/e2e.yml` (new)

## Related issues

- [OPS-001](./OPS-001-ci-cd-pipeline.md)
- [OPS-002](./OPS-002-test-data-seeder.md)
