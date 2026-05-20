# PROD-007 — Error tracking (Sentry or equivalent)

| | |
|--|--|
| **Category** | Production readiness (PROD) / Observability |
| **Priority** | Medium |
| **Status** | Open |
| **Affected component** | `apps/api/src/main.ts`, `apps/web/src/app.html` |

## Description

There is no central error aggregation today. During a production
incident new failures are easy to miss, and we rely on user reports
to surface bugs.

## Rationale / Impact

Silent failures (unhandled promise rejections, partial OCR-pipeline
errors) accumulate unnoticed. Sentry (or the open-source GlitchTip)
covers small-volume usage on the free tier.

## Proposed solution

1. **Backend:** install `@sentry/nestjs`, call `Sentry.init()` from
   `main.ts`, configure via `SENTRY_DSN_API`.
2. **Frontend:** install `@sentry/svelte`, bake `SENTRY_DSN_WEB` at
   build time.
3. **Release tagging:** pass the `git rev-parse HEAD` value through
   a Docker build arg into the runtime.
4. **PII stripping:** drop emails and cadastral numbers from the
   payload via Sentry's `beforeSend` hook.

## Acceptance criteria

- [ ] Backend errors appear in Sentry with `requestId` and `userId`.
- [ ] Frontend errors are tagged with the current release.
- [ ] PII stripping is active.
- [ ] Slack / email alerting set up for critical-severity events.

## Affected files

- `apps/api/src/main.ts`
- `apps/api/src/sentry.interceptor.ts` (new)
- `apps/web/src/app.html`
- `apps/web/src/lib/sentry.ts` (new)

## Related issues

- [PROD-005](./PROD-005-structured-logging.md)
- [PROD-006](./PROD-006-health-metrics.md)
