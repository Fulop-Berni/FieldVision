# OPS-003 — Production Dockerfile optimisation

| | |
|--|--|
| **Category** | DevOps (OPS) / Performance |
| **Priority** | Low |
| **Status** | Open |
| **Affected component** | `apps/api/Dockerfile`, `apps/web/Dockerfile` |

## Description

The current Dockerfiles work, but:

- **`apps/api/Dockerfile`** is three-stage (`deps`, `build`,
  `runner`), yet it does not use BuildKit cache mounts → every
  build re-runs the full `npm ci`.
- **`apps/web/Dockerfile`** is not optimised for `node_modules`
  caching.
- The two images don't consistently use `--frozen-lockfile` /
  `npm ci --omit=dev`.
- No `HEALTHCHECK` instruction in either image.
- The `runner` stage runs as root.

## Rationale / Impact

A typical CI build (see [OPS-001](./OPS-001-ci-cd-pipeline.md)) is
3–5 minutes today; with cache mounts it drops to ~30 seconds.
Running as a non-root user is a baseline security practice.

## Proposed solution

1. **BuildKit cache mount** on `RUN npm ci`:
   ```dockerfile
   RUN --mount=type=cache,target=/root/.npm \
       npm ci --frozen-lockfile
   ```
2. **Non-root user** in the `runner` stage:
   ```dockerfile
   RUN addgroup -S app && adduser -S app -G app
   USER app
   ```
3. **`HEALTHCHECK`** (calling the endpoint from
   [PROD-006](./PROD-006-health-metrics.md)):
   ```dockerfile
   HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
     CMD wget -qO- http://localhost:3000/health || exit 1
   ```
4. **`.dockerignore` audit:** ensure `node_modules`, `dist`, `.env`,
   `coverage`, and `*.log` are excluded.
5. **Multi-arch builds** (`linux/amd64`, `linux/arm64`) via
   `docker buildx` in CI.

## Acceptance criteria

- [ ] Repeat CI builds complete in ≤ 60 seconds thanks to caching.
- [ ] Both images run as a non-root user.
- [ ] `HEALTHCHECK` baked into the image.
- [ ] Multi-arch builds in the release pipeline.
- [ ] Minimal `.dockerignore` content.

## Affected files

- `apps/api/Dockerfile`
- `apps/web/Dockerfile`
- `apps/api/.dockerignore`
- `apps/web/.dockerignore`

## Related issues

- [OPS-001](./OPS-001-ci-cd-pipeline.md)
- [PROD-006](./PROD-006-health-metrics.md)
