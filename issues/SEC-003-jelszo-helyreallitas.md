# SEC-003 — Forgot-password flow

| | |
|--|--|
| **Category** | Security (SEC) |
| **Priority** | High |
| **Status** | Open |
| **Affected component** | `apps/api/src/auth/*`, `apps/web/src/routes/login/*` |

## Description

The system currently has no forgotten-password recovery flow. If a
user loses their password, access can only be restored by manually
editing the database.

## Rationale / Impact

A basic, user-expected feature. Its absence hurts UX and increases
support load. Mobile-first users (farmers) frequently forget
passwords.

## Proposed solution

1. New endpoints:
   - `POST /auth/forgot-password { email }` — emails a single-use
     token.
   - `POST /auth/reset-password { token, newPassword }` — accepts a
     valid token and updates the password.
2. Store the token in a new `PasswordResetToken` table (`userId`,
   `tokenHash`, `expiresAt`, `usedAt`) with a one-hour expiry.
3. Email delivery goes through [FEAT-001](./FEAT-001-email-notifikaciok.md).
4. Frontend: new `/forgot-password` and `/reset-password/:token` routes.
5. Rate-limit (see [SEC-005](./SEC-005-rate-limiting.md)) to prevent
   email bombing.

## Acceptance criteria

- [ ] `POST /auth/forgot-password` returns 200 even if the email is
      unknown (account-enumeration protection).
- [ ] The token is single-use with a one-hour expiry.
- [ ] The new password is bcrypt-hashed.
- [ ] The system sends a confirmation "your password was changed"
      email.

## Affected files

- `apps/api/src/auth/auth.service.ts`
- `apps/api/src/auth/auth.controller.ts`
- `apps/api/src/auth/password-reset.entity.ts` (new)
- `apps/web/src/routes/forgot-password/+page.svelte` (new)
- `apps/web/src/routes/reset-password/[token]/+page.svelte` (new)

## Related issues

- [FEAT-001](./FEAT-001-email-notifikaciok.md)
- [SEC-005](./SEC-005-rate-limiting.md)
