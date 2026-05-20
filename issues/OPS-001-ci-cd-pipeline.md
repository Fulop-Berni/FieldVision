# OPS-001 — CI/CD pipeline (GitHub Actions)

| | |
|--|--|
| **Category** | DevOps (OPS) |
| **Priority** | High |
| **Status** | Open |
| **Affected component** | new `.github/workflows/*` |

## Description

The project has no automated CI/CD pipeline. Every check and every
deploy is manual. During a refactor there is no guarantee that
`npm run check` stays green, and no automated image build either.

## Rationale / Impact

Without automation, regressions slip through, and image builds only
happen on a single developer's machine.

## Proposed solution

### CI (every PR)

`.github/workflows/ci.yml`:

1. **Lint + build + check:**
   - `cd apps/api && npm ci && npm run lint && npm run build && npm test`
   - `cd apps/web && npm ci && npm run check`
2. **Integration tests** ([TEST-003](./TEST-003-db-integration-tests.md)):
   - Postgres service container
   - `npm run test:integration`
3. **E2E** ([TEST-001](./TEST-001-playwright-e2e.md)):
   - `docker compose up --build -d`
   - Playwright
4. **Coverage report** — `npm run test:cov` artifact.

### CD (push to main)

`.github/workflows/release.yml`:

1. Build both images (`api`, `web`), tag with the git SHA.
2. Push to GitHub Container Registry (`ghcr.io`).
3. (Optional) deploy to a staging environment via SSH +
   `docker compose pull`.

### Bots

- Dependabot on `apps/api` and `apps/web` `package.json` files.
- CodeQL code scanning.

## Acceptance criteria

- [ ] Every PR runs lint + build + check + test.
- [ ] Pushes to main build and push images to the registry.
- [ ] PRs show a Playwright result (red/green).
- [ ] Dependabot issues weekly alerts.

## Affected files

- `.github/workflows/ci.yml` (new)
- `.github/workflows/release.yml` (new)
- `.github/dependabot.yml` (new)
- `.github/CODEOWNERS` (optional)

## Related issues

- [TEST-001](./TEST-001-playwright-e2e.md)
- [TEST-002](./TEST-002-service-unit-tests.md)
- [TEST-003](./TEST-003-db-integration-tests.md)
- [DOC-001](./DOC-001-openapi-swagger.md)
