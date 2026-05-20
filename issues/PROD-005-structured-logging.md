# PROD-005 — Structured logging (pino / winston)

| | |
|--|--|
| **Category** | Production readiness (PROD) / Observability |
| **Priority** | High |
| **Status** | Open |
| **Affected component** | `apps/api/src/**`, new `apps/api/src/logger.ts` |

## Description

NestJS currently uses the default `Logger`, which writes
human-readable strings to stdout. When something goes wrong, it is
hard to correlate logs with requests or users. The
`DocumentExtractionService` still issues `console.warn` calls (see
`apps/api/src/field-geometry/document-extraction.service.ts`),
which a log-management pipeline cannot parse.

## Rationale / Impact

Without structured JSON logs, centralised log managers (Grafana
Loki, Elastic, Datadog) cannot filter efficiently. Debugging is
slower.

## Proposed solution

1. Adopt **`nestjs-pino`** as the Logger.
2. Every request gets automatic `requestId`, `userId`, `path`,
   `method`, `status`, and `responseTimeMs` log fields.
3. Replace remaining `console.*` calls in `DocumentExtractionService`
   (and elsewhere) with `Logger.warn`.
4. `LOG_LEVEL` environment variable (`debug`, `info`, `warn`,
   `error`).
5. Dev mode uses `pino-pretty` for readability.

## Acceptance criteria

- [ ] Every HTTP request produces a JSON log line.
- [ ] A UUIDv4 `requestId` accompanies each request.
- [ ] Errors include stack traces.
- [ ] No `console.log` / `console.warn` remains in `src/`.
- [ ] Log-field schema is documented.

## Affected files

- `apps/api/src/main.ts`
- `apps/api/src/app.module.ts`
- `apps/api/src/field-geometry/document-extraction.service.ts`
- `apps/api/package.json` (add `nestjs-pino`, `pino-pretty`)

## Related issues

- [PROD-006](./PROD-006-health-metrics.md)
- [PROD-007](./PROD-007-error-tracking.md)
