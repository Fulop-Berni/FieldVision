# FEAT-008 — Bulk field import (KML / GeoJSON / SHP)

| | |
|--|--|
| **Category** | Feature (FEAT) |
| **Priority** | Low |
| **Status** | Open |
| **Affected component** | `apps/api/src/field-geometry/*`, new `apps/api/src/import/*` |

## Description

Fields can only be added one at a time today, through the three-step
wizard. Onboarding a larger farm (10+ fields) is slow.

## Rationale / Impact

If a farmer already has KML, GeoJSON, or QGIS-exported geometries,
bulk import dramatically shortens onboarding.

## Proposed solution

1. **Endpoint:** `POST /fields/import` (multipart KML / GeoJSON /
   SHP zip).
2. **Parsers:**
   - `GeoJsonImporter` — `Feature.geometry.coordinates` → ring array.
   - `KmlImporter` — `xml2js` plus a `Placemark`/`Polygon` pattern.
   - `ShpImporter` — the `shapefile` package.
3. **Validation:** every import is checked against the
   `STEREO70_RO_BOUNDS` (or the selected projection's) envelope.
4. **Preview UI:** the file contents render on a preview map, where
   the user fills in name / crop / size.
5. **Atomic operation:** all-or-nothing transaction.

## Acceptance criteria

- [ ] At least three formats supported (KML, GeoJSON, SHP).
- [ ] Preview on the map before saving.
- [ ] Transactional save.
- [ ] On partial failure, a meaningful error message is returned
      (which feature failed and why).

## Affected files

- `apps/api/src/import/import.controller.ts` (new)
- `apps/api/src/import/import.service.ts` (new)
- `apps/api/src/import/parsers/*.ts` (new)
- `apps/web/src/lib/forms/BulkImportDialog.svelte` (new)

## Related issues

- [FEAT-005](./FEAT-005-csv-shp-export.md)
- [FEAT-006](./FEAT-006-eov-hd72-vetulet.md)
