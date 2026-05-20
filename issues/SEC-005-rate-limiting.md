# SEC-005 — Rate limiting on sensitive endpoints

| | |
|--|--|
| **Category** | Security (SEC) |
| **Priority** | High |
| **Status** | Open |
| **Affected component** | `apps/api/src/**/*.controller.ts`, `apps/api/src/main.ts` |

## Description

No API endpoint currently enforces a rate limit. An attacker can:
- brute-force passwords (`POST /auth/login`);
- exhaust the Gemini quota
  (`POST /field-geometry/document-extract`);
- spam invites and fill the `WorkerInvite` table
  (`POST /workers/invites`).

## Rationale / Impact

The open default is vulnerable to denial-of-service and credential
stuffing. Exhausting the Gemini quota silently downgrades the OCR
pipeline to Ollama/Tesseract for every user, harming UX.

## Proposed solution

1. Install the `@nestjs/throttler` module.
2. Global baseline: 60 requests / minute / IP.
3. Stricter per-endpoint limits via decorators:
   - `POST /auth/login`, `POST /auth/register`: 5 / minute / IP
   - `POST /auth/forgot-password`: 3 / 15 minutes / email
   - `POST /field-geometry/document-extract`: 10 / minute / user
   - `POST /workers/invites`: 20 / day / owner
4. Use the authenticated `req.user.sub` as the key when available,
   falling back to client IP.
5. Optionally back the throttle store with Redis for multi-instance
   deployments.

## Acceptance criteria

- [ ] `@nestjs/throttler` is enabled globally.
- [ ] The four listed endpoints have stricter limits.
- [ ] 429 responses include a `Retry-After` header.
- [ ] Integration test: five failed logins return 429.

## Affected files

- `apps/api/src/app.module.ts`
- `apps/api/src/auth/auth.controller.ts`
- `apps/api/src/field-geometry/field-geometry.controller.ts`
- `apps/api/src/workers/workers.controller.ts`
- `apps/api/package.json` (add `@nestjs/throttler`)

## Related issues

- [SEC-001](./SEC-001-jwt-refresh-token.md)
- [SEC-003](./SEC-003-jelszo-helyreallitas.md)
