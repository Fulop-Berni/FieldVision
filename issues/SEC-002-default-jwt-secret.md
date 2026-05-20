# SEC-002 — Default JWT secret in production

| | |
|--|--|
| **Category** | Security (SEC) |
| **Priority** | Critical |
| **Status** | Open |
| **Affected component** | `apps/api/src/auth/auth.module.ts`, `.env`, `docker-compose.yml` |

## Description

The `AUTH_JWT_SECRET` environment variable is not explicitly required
in either `docker-compose.yml` or the `ConfigModule`. If the operator
forgets to set it in production, NestJS will sign JWTs with an empty
or weak default key — a severe security risk (tokens become forgeable).

## Rationale / Impact

A JWT signed with an empty signing key is effectively publicly
issued and forgeable. This represents a complete authentication
bypass.

## Proposed solution

1. In `auth.module.ts`, inside the `JwtModule.registerAsync` factory,
   `throw` when the configured `AUTH_JWT_SECRET` is empty or shorter
   than 32 characters.
2. In `docker-compose.yml`, declare the variable as
   `AUTH_JWT_SECRET: ${AUTH_JWT_SECRET:?required}` so
   `docker compose` fails fast if it isn't set.
3. Add a `.env.example` file with a placeholder and a generation hint
   (`openssl rand -base64 48`).
4. Document the requirement in the README: "Replace this for every
   production deployment."

## Acceptance criteria

- [ ] The API refuses to start if `AUTH_JWT_SECRET` is missing or shorter than 32 chars.
- [ ] `docker compose up` produces a clear error when the variable is missing.
- [ ] `.env.example` contains a placeholder and key-generation instructions.
- [ ] README documents the requirement.

## Affected files

- `apps/api/src/auth/auth.module.ts`
- `docker-compose.yml`
- `.env.example` (new)
- `README.md`

## Related issues

- [SEC-001](./SEC-001-jwt-refresh-token.md)
- [DOC-002](./DOC-002-readme-bovites.md)
