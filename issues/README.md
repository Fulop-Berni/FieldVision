# FieldVision — Issue list

This folder holds every identified issue for the `FieldVision`
project — known defects, missing features, technical debt, and
documentation gaps — one Markdown file per issue. The format follows
a GitHub-style template and can be imported into any issue tracker
(GitHub Issues, Linear, Jira).

## Categories

| Prefix  | Meaning | Colour |
|---------|---------|--------|
| `SEC`   | Security (auth, password, JWT, authorisation) | red |
| `PROD`  | Production readiness (logging, backup, CORS, monitoring) | orange |
| `TEST`  | Testing (unit, integration, e2e) | yellow |
| `FEAT`  | New feature (notifications, export, i18n, etc.) | green |
| `TECH`  | Refactor / technical debt | blue |
| `DOC`   | Documentation (README, OpenAPI, LICENSE) | grey |
| `OPS`   | DevOps (CI/CD, Dockerfile, seeder) | purple |

## Priorities

- **Critical** — security/operational risk; must be resolved before
  going to production.
- **High** — significant impact on UX or maintainability.
- **Medium** — nice-to-have; recommended for an upcoming iteration.
- **Low** — convenience or long-horizon item.

## Issue files

### Security (SEC)

- [SEC-001](./SEC-001-jwt-refresh-token.md) — Introduce JWT refresh tokens
- [SEC-002](./SEC-002-default-jwt-secret.md) — Default JWT secret in production
- [SEC-003](./SEC-003-jelszo-helyreallitas.md) — Forgot-password flow
- [SEC-004](./SEC-004-ket-faktoros-auth.md) — Two-factor authentication (2FA)
- [SEC-005](./SEC-005-rate-limiting.md) — Rate limiting on sensitive endpoints
- [SEC-006](./SEC-006-https-enforcement.md) — HTTPS-only deployment
- [SEC-007](./SEC-007-gdpr-fiok-torlés.md) — GDPR-compliant account deletion and data export

### Production readiness (PROD)

- [PROD-001](./PROD-001-typeorm-migrations.md) — Replace TypeORM `synchronize: true` with migrations
- [PROD-002](./PROD-002-postgres-backup.md) — Postgres backup strategy
- [PROD-003](./PROD-003-uploads-backup.md) — Backup of the `fieldvision_uploads` volume
- [PROD-004](./PROD-004-cors-config.md) — Configure CORS allow-list for production domains
- [PROD-005](./PROD-005-structured-logging.md) — Structured logging (pino or winston)
- [PROD-006](./PROD-006-health-metrics.md) — Health and metrics endpoints
- [PROD-007](./PROD-007-error-tracking.md) — Error tracking (Sentry)

### Testing (TEST)

- [TEST-001](./TEST-001-playwright-e2e.md) — Playwright end-to-end test suite
- [TEST-002](./TEST-002-service-unit-tests.md) — Service-level Jest unit tests
- [TEST-003](./TEST-003-db-integration-tests.md) — Database integration tests (Testcontainers)
- [TEST-004](./TEST-004-ocr-mocking.md) — Make the OCR pipeline mockable

### Features (FEAT)

- [FEAT-001](./FEAT-001-email-notifikaciok.md) — Email notifications
- [FEAT-002](./FEAT-002-push-notifications.md) — Push notifications (Web Push)
- [FEAT-003](./FEAT-003-pwa-offline.md) — PWA + offline mode
- [FEAT-004](./FEAT-004-i18n.md) — Localisation (Romanian, English)
- [FEAT-005](./FEAT-005-csv-shp-export.md) — Field export as CSV / SHP
- [FEAT-006](./FEAT-006-eov-hd72-vetulet.md) — Hungarian EOV (HD72) projection support
- [FEAT-007](./FEAT-007-ismetlodo-muveletek.md) — Recurring operations
- [FEAT-008](./FEAT-008-tomeges-terulet-import.md) — Bulk field import (KML/GeoJSON/SHP)

### Technical debt (TECH)

- [TECH-001](./TECH-001-mappage-refactor.md) — Refactor `MapPage.svelte` (4332 LOC)
- [TECH-002](./TECH-002-unused-css-mappage.md) — Unused CSS selectors in `MapPage.svelte`
- [TECH-003](./TECH-003-equipment-kep-optimalizacio.md) — Server-side equipment image optimisation
- [TECH-004](./TECH-004-stereo70-bounds-server.md) — Enforce `STEREO70_RO_BOUNDS` server-side

### Documentation (DOC)

- [DOC-001](./DOC-001-openapi-swagger.md) — Generate OpenAPI / Swagger spec
- [DOC-002](./DOC-002-readme-bovites.md) — Expand `README.md`
- [DOC-003](./DOC-003-contributing-license.md) — Add `CONTRIBUTING.md` and `LICENSE`

### DevOps (OPS)

- [OPS-001](./OPS-001-ci-cd-pipeline.md) — CI/CD pipeline (GitHub Actions)
- [OPS-002](./OPS-002-test-data-seeder.md) — Test-data seeder script
- [OPS-003](./OPS-003-dockerfile-optimalizacio.md) — Production Dockerfile optimisation

## File convention

Every issue file follows the same template:

```
# Title
**Category / Priority / Status / Affected component**
## Description
## Rationale / Impact
## Proposed solution
## Acceptance criteria
## Affected files
## Related issues
```

> File names keep their original hyphenated slugs (some are Hungarian,
> some English) so the existing links above remain valid and the
> file-system stays stable.
