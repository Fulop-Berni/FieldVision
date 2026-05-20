# SEC-001 — Introduce JWT refresh tokens

| | |
|--|--|
| **Category** | Security (SEC) |
| **Priority** | High |
| **Status** | Open |
| **Affected component** | `apps/api/src/auth/*`, `apps/web/src/lib/authStore.svelte`, `apps/web/src/lib/apiBase.ts` |

## Description

`FieldVision` currently uses a single-stage JWT model: at login the
user receives a long-lived token (default `AUTH_JWT_EXPIRES_IN=7d`)
stored in `localStorage["fieldvision_auth_token_v1"]`. If the token
leaks, it is exploitable for the full seven days; conversely, a
short expiry would force the user to re-authenticate frequently.

## Rationale / Impact

The standard pattern is a **short-lived access token + long-lived
refresh token** pair. Access token: 15 minutes; refresh token:
30 days, stored in an HTTP-only cookie so JavaScript cannot read it.

## Proposed solution

1. New API endpoints: `POST /auth/refresh`, `POST /auth/logout`
   (which invalidates the refresh token).
2. Store the refresh token either as a hashed value on the `User`
   entity (`refreshTokenHash`) or in a dedicated `RefreshToken`
   table (`userId`, `tokenHash`, `expiresAt`, `revokedAt`).
3. The frontend `apiBase.ts` transparently retries via
   `POST /auth/refresh` on a 401 response, then re-sends the
   original request.
4. Change `AUTH_JWT_EXPIRES_IN` to `15m` and add a new
   `AUTH_REFRESH_EXPIRES_IN=30d` variable.

## Acceptance criteria

- [ ] `POST /auth/login` response contains `accessToken` and `refreshToken`.
- [ ] The access token returns 401 after 15 minutes.
- [ ] `POST /auth/refresh` with a valid refresh token issues a new access token.
- [ ] `POST /auth/logout` invalidates the corresponding refresh token.
- [ ] The frontend handles token refresh transparently.
- [ ] Unit test for the refresh flow.

## Affected files

- `apps/api/src/auth/auth.service.ts`
- `apps/api/src/auth/auth.controller.ts`
- `apps/api/src/auth/dto/refresh-token.dto.ts` (new)
- `apps/api/src/auth/user.entity.ts`
- `apps/web/src/lib/apiBase.ts`
- `apps/web/src/lib/authApi.ts`

## Related issues

- [SEC-002](./SEC-002-default-jwt-secret.md) — JWT secret handling
- [SEC-005](./SEC-005-rate-limiting.md) — Rate-limit `/auth/refresh`
