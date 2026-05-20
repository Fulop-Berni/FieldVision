# SEC-004 — Two-factor authentication (2FA)

| | |
|--|--|
| **Category** | Security (SEC) |
| **Priority** | Medium |
| **Status** | Open |
| **Affected component** | `apps/api/src/auth/*`, `apps/web/src/routes/login/*` |

## Description

Authentication is single-factor (email + password). If an owner
account is compromised, the attacker gains access to the entire
tenant data set.

## Rationale / Impact

Adding 2FA significantly reduces the risk of account takeover.
Strongly recommended for owners; optional for workers/maintainers.

## Proposed solution

1. TOTP-based 2FA (Google Authenticator, Authy):
   - Add `totpSecretEnc` (encrypted) and `totpEnabledAt` columns to
     the `User` entity.
   - `POST /auth/2fa/setup` — returns a QR code and recovery codes.
   - `POST /auth/2fa/verify` — verifies the TOTP code to enable 2FA.
   - `POST /auth/login` asks for the TOTP code as a second step when
     enabled.
2. Recovery codes: 10 single-use codes, bcrypt-hashed in the DB.
3. Frontend: a "Security" section on the profile page with an
   "Enable 2FA" action.

## Acceptance criteria

- [ ] A user can set up TOTP 2FA from their profile.
- [ ] Login for TOTP-enabled accounts is a two-step process.
- [ ] 10 single-use recovery codes can be downloaded and printed.
- [ ] The TOTP secret is stored encrypted (e.g. AES-256 with a
      dedicated `AUTH_TOTP_KEY` env var).
- [ ] Recovery codes are bcrypt-hashed.

## Affected files

- `apps/api/src/auth/totp.service.ts` (new)
- `apps/api/src/auth/recovery-codes.entity.ts` (new)
- `apps/api/src/auth/user.entity.ts`
- `apps/web/src/lib/forms/TotpSetupDialog.svelte` (new)
- `apps/web/src/routes/login/+page.svelte`

## Related issues

- [SEC-001](./SEC-001-jwt-refresh-token.md)
- [SEC-005](./SEC-005-rate-limiting.md)
