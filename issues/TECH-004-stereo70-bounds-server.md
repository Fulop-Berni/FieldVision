# TECH-004 — Enforce `STEREO70_RO_BOUNDS` server-side

| | |
|--|--|
| **Category** | Technical debt (TECH) / Data integrity |
| **Priority** | Medium |
| **Status** | Open |
| **Affected component** | `apps/api/src/field-geometry/field-geometry.service.ts` |

## Description

The `STEREO70_RO_BOUNDS` envelope (minX/maxX, minY/maxY) lives
**only on the client** (`apps/web/src/lib/crs/stereo70.ts`). The
server-side `POST /field-geometry/stereo70` endpoint validates only
the structural shape of the rings (closed, ≥ 3 points) — **not the
coordinate range**.

## Rationale / Impact

A buggy client, or a hand-crafted `curl` call, can insert geometry
that is actually outside Romania. That would:
- render in the wrong place on the Leaflet map,
- distort regional statistics,
- store unrealistic values in `Field.sizeHa`.

## Proposed solution

1. **Lift** the `STEREO70_RO_BOUNDS` constant into the backend
   (`apps/api/src/crs/stereo70.ts`).
2. **`FieldGeometryService.createFromStereo70`** validates each
   point against the envelope. Out-of-range points throw
   `BadRequestException`
   (`A Stereo 70 koordináta kívül esik a romániai érvényességi
   tartományon: E=…, N=…`).
3. **Keep client and server `STEREO70_RO_BOUNDS` in sync** — long
   term a shared npm package (`@fieldvision/crs`); short term a
   comment on both sides noting the duplication.
4. **Test case:** coordinate just outside the boundary returns 400.

## Acceptance criteria

- [ ] The server rejects out-of-range coordinates.
- [ ] Error message in Hungarian
      (`A Stereo 70 koordináta kívül esik…`).
- [ ] `STEREO70_RO_BOUNDS` is byte-identical on client and server
      (with a comment noting the manual sync).
- [ ] Service-level test on the boundary (epsilon-in vs.
      epsilon-out).

## Affected files

- `apps/api/src/crs/stereo70.ts`
- `apps/api/src/field-geometry/field-geometry.service.ts`
- `apps/web/src/lib/crs/stereo70.ts` (comment)

## Related issues

- [FEAT-006](./FEAT-006-eov-hd72-vetulet.md)
- [TEST-002](./TEST-002-service-unit-tests.md)
