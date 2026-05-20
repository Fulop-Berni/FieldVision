# PROD-004 — Configure CORS allow-list for production domains

| | |
|--|--|
| **Category** | Production readiness (PROD) / Security |
| **Priority** | High |
| **Status** | Open |
| **Affected component** | `apps/api/src/main.ts` |

## Description

The CORS configuration in `main.ts` is **hard-coded** to allow only
`localhost:5173` (Vite dev) and `localhost:8080` (Docker):

```ts
app.enableCors({
  origin: [
    'http://localhost:5173',
    'http://localhost:8080',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:8080',
  ],
  credentials: true,
});
```

In production this must be replaced with the actual deployment
domain (e.g. `https://app.fieldvision.example.com`).

## Rationale / Impact

If the dev default ships to production:
1. Either the web app from its production domain is blocked
   (CORS error),
2. or a panicked "fix" of `origin: '*'` turns into a CSRF vector
   (paired with XSS).

## Proposed solution

1. Read the CORS origin list from an environment variable:
   `CORS_ORIGINS=https://app.fieldvision.example.com,https://dev.fieldvision.example.com`.
2. `main.ts` parses the comma-separated list.
3. In dev mode (`NODE_ENV !== 'production'`) automatically include
   the localhost origins.
4. Empty/missing list in production → API refuses to start.
5. Document the setting.

## Acceptance criteria

- [ ] CORS origins are read from `CORS_ORIGINS`.
- [ ] Dev mode still allows localhost.
- [ ] Missing list in production → start-up `throw`.
- [ ] Documented in deployment docs.

## Affected files

- `apps/api/src/main.ts`
- `.env.example`
- `docker-compose.yml`
- `docker-compose.prod.yml`

## Related issues

- [SEC-006](./SEC-006-https-enforcement.md)
- [SEC-002](./SEC-002-default-jwt-secret.md)
