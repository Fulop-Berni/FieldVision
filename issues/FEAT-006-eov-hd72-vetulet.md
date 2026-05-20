# FEAT-006 — Hungarian EOV (HD72) projection support

| | |
|--|--|
| **Category** | Feature (FEAT) |
| **Priority** | Low |
| **Status** | Open |
| **Affected component** | `apps/api/src/crs/`, `apps/web/src/lib/crs/`, `field-geometry.module` |

## Description

The system currently understands only the Romanian **Stereo 70
(EPSG:3844)** projection. If `FieldVision` expands to Hungary,
Hungarian farmers will upload cadastral extracts in the **Unified
National Projection (EOV, HD72, EPSG:23700)**.

## Rationale / Impact

The natural product-expansion direction is Hungary, which requires
parsing Hungarian cadastral extracts too. EOV is partially similar
(Krassovsky ellipsoid) but uses different projection parameters.

## Proposed solution

1. **Projection registry:** a `CRS_DEFINITIONS` map:
   ```ts
   {
     'EPSG:3844': { name: 'Stereo 70', proj4: '+proj=sterea...' },
     'EPSG:23700': { name: 'EOV', proj4: '+proj=somerc +lat_0=47.14439...' },
   }
   ```
2. **Rename `FieldInputStereo70`:** the entity already has a `crs`
   field (default `'EPSG:3844'`). Renaming to `FieldInputProjected`
   is cosmetic, not required.
3. **Country picker** in the wizard step 1; automatic detection is
   possible from document keywords (`Carte Funciară` = RO,
   `Tulajdoni lap` = HU).
4. **Validity envelopes:** add `EOV_HU_BOUNDS` alongside
   `STEREO70_RO_BOUNDS`.

## Acceptance criteria

- [ ] Both projections can be recognised and reprojected to WGS84.
- [ ] Reprojection tested in both directions.
- [ ] Client–server `proj4` strings stay in sync.
- [ ] Wizard step 1 auto-detects the projection from `sourceText` or
      accepts an explicit choice.

## Affected files

- `apps/api/src/crs/index.ts` (new)
- `apps/api/src/crs/stereo70.ts`
- `apps/api/src/crs/eov.ts` (new)
- `apps/web/src/lib/crs/index.ts` (new)
- `apps/web/src/lib/crs/stereo70.ts`
- `apps/web/src/lib/crs/eov.ts` (new)

## Related issues

- [FEAT-005](./FEAT-005-csv-shp-export.md)
- [TECH-004](./TECH-004-stereo70-bounds-server.md)
