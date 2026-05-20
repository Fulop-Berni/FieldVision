# PROD-006 — Health and metrics endpoints

| | |
|--|--|
| **Category** | Production readiness (PROD) / Observability |
| **Priority** | Medium |
| **Status** | Open |
| **Affected component** | `apps/api/src/health/*` (new), `apps/api/src/app.module.ts` |

## Description

The API does not expose dedicated health endpoints. A reverse proxy
(Caddy/Traefik/Kubernetes) cannot reliably tell whether the API is
alive and ready to accept traffic. There is also no metrics endpoint
in Prometheus format for Grafana-style dashboards.

## Rationale / Impact

Without a health check, the load balancer may route traffic to a
dead instance. Without metrics, there is no quantitative basis for
performance decisions.

## Proposed solution

1. Install **`@nestjs/terminus`**.
2. `GET /health`: liveness — simple `{ status: 'ok' }`.
3. `GET /health/ready`: readiness — Postgres health check + uploads
   directory writability.
4. **`@willsoto/nestjs-prometheus`**: `GET /metrics` — default plus
   custom metrics (request count, response time, OCR-tier distribution,
   JWT issuance count).
5. Update the `healthcheck:` block of the `api` service in
   `docker-compose.yml` to hit this endpoint.

## Acceptance criteria

- [ ] `GET /health` returns 200 while the API is alive.
- [ ] `GET /health/ready` returns 200 when Postgres + uploads are
      reachable, 503 otherwise.
- [ ] `GET /metrics` exposes Prometheus-format metrics.
- [ ] `docker-compose.yml` `api.healthcheck` hits `/health/ready`.
- [ ] An example Grafana dashboard JSON ships in `docs/`.

## Affected files

- `apps/api/src/health/health.controller.ts` (new)
- `apps/api/src/health/health.module.ts` (new)
- `apps/api/src/app.module.ts`
- `docker-compose.yml`
- `docs/grafana-dashboard.json` (new, optional)

## Related issues

- [PROD-005](./PROD-005-structured-logging.md)
- [PROD-007](./PROD-007-error-tracking.md)
