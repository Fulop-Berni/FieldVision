# FEAT-005 — Field export as CSV / SHP

| | |
|--|--|
| **Category** | Feature (FEAT) |
| **Priority** | Medium |
| **Status** | Open |
| **Affected component** | `apps/api/src/field/*`, new `apps/api/src/export/*` |

## Description

Users cannot currently export their fields in formats consumable by
QGIS, AutoCAD, or other GIS tooling. That limits the system's
integration with existing professional workflows.

## Rationale / Impact

A farmer typically uses several tools (QGIS, field GPS, tractor
precision software). If `FieldVision` is a closed silo, it never
becomes part of the real workflow.

## Proposed solution

1. **Endpoint:** `GET /fields/export?format=csv|geojson|shp&fieldIds=...`
2. **Formats:**
   - **CSV:** flat list of metadata (`id, name, cropType, sizeHa,
     lat, lng, …`).
   - **GeoJSON:** a `FeatureCollection` built from
     `FieldGeometryWgs84.geojson`.
   - **SHP:** the `shapefile` npm package, ZIP-bundled (.shp + .dbf +
     .prj + .shx). `.prj` is EPSG:4326 or, optionally, EPSG:3844
     (client choice).
3. **Stereo 70 export:** optional dump of
   `FieldInputStereo70.geometryJson` as KML/GeoJSON in Stereo 70 for
   Romanian precision agriculture tools.

## Acceptance criteria

- [ ] CSV columns: `name, cropKey, cropType, sizeHa, status,
      farmName, centroidLat, centroidLng`.
- [ ] GeoJSON `FeatureCollection` for every field.
- [ ] SHP zip openable in QGIS.
- [ ] Both EPSG:4326 and EPSG:3844 selectable.
- [ ] Export access-control: only own tenant data.

## Affected files

- `apps/api/src/export/export.controller.ts` (new)
- `apps/api/src/export/export.service.ts` (new)
- `apps/api/package.json` (add `shapefile`, `geojson2shp`)

## Related issues

- [FEAT-006](./FEAT-006-eov-hd72-vetulet.md)
- [FEAT-008](./FEAT-008-tomeges-terulet-import.md)
