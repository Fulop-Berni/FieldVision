# SEC-006 — HTTPS-only deployment

| | |
|--|--|
| **Category** | Security (SEC) |
| **Priority** | High |
| **Status** | Open |
| **Affected component** | `apps/web/Dockerfile` (nginx config), `docker-compose.yml`, deployment docs |

## Description

The current `docker-compose.yml` serves nginx over plain HTTP on
port 8080 and the NestJS API over plain HTTP on port 3000. JWT
tokens therefore travel unencrypted if someone takes the default
to production.

## Rationale / Impact

Without HTTPS, JWTs are subject to MITM interception. Modern
browser APIs (Geolocation, Service Workers, Web Push) are also
HTTPS-gated.

## Proposed solution

1. Add a separate `docker-compose.prod.yml` overlay that:
   - introduces a reverse-proxy service (Caddy or Traefik) with
     automatic Let's Encrypt;
   - moves `web` and `api` to an internal network only.
2. Configure `Strict-Transport-Security`, `X-Content-Type-Options`,
   `X-Frame-Options`, and `Content-Security-Policy` at the proxy.
3. Update the CORS configuration in `apps/api/src/main.ts` to the
   production domain.
4. Document the deployment topology.

## Acceptance criteria

- [ ] `docker-compose.prod.yml` providing HTTPS via Caddy/Traefik.
- [ ] HSTS and security headers earn an `A+` on SSLLabs / Security
      Headers.
- [ ] Automatic HTTP → HTTPS redirect.
- [ ] Deployment guide is published.

## Affected files

- `docker-compose.prod.yml` (new)
- `apps/api/src/main.ts` (CORS)
- `docs/deployment.md` (new)

## Related issues

- [PROD-004](./PROD-004-cors-config.md)
- [DOC-002](./DOC-002-readme-bovites.md)
