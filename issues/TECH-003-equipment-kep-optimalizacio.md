# TECH-003 — Server-side equipment image optimisation

| | |
|--|--|
| **Category** | Technical debt (TECH) / Performance |
| **Priority** | Medium |
| **Status** | Open |
| **Affected component** | `apps/api/src/equipment/equipment.service.ts` (`attachImage`) |

## Description

`EquipmentService.attachImage()` writes the uploaded file
**unmodified** into `/app/uploads/equipment/`. A modern smartphone
photo can easily be 8 MB JPEG, which:
- inflates storage costs,
- slows down `<img>` rendering on mobile,
- wastes bandwidth on every `/uploads/*` request.

## Rationale / Impact

A 4000×3000 photo displayed as a card thumbnail (~280×175 px) can
be shrunk by ~95%. The user experience (fast card list) and the
backup footprint ([PROD-003](./PROD-003-uploads-backup.md)) both
benefit.

## Proposed solution

1. Use the **`sharp`** npm package for processing.
2. **Two variants** stored per upload:
   - `<id>-<ts>.thumb.webp` — max 640×480, WebP, ~50 KB
   - `<id>-<ts>.orig.webp` — original resolution, converted to WebP
     (typically 30–50% smaller than the JPEG).
3. **EXIF stripping** on the original (privacy + GPS removal).
4. **Image proxy** for `<img>` tags:
   `getEquipmentImageUrl(eq, 'thumb' | 'full')`.
5. **Migration:** a background task re-processes existing images.

## Acceptance criteria

- [ ] New uploads create two files (thumb + full).
- [ ] Neither is larger than 8 MB (thanks to WebP).
- [ ] EXIF stripped.
- [ ] Card lists fetch the thumb; the detail view fetches the full.
- [ ] Migration for previously-uploaded images.

## Affected files

- `apps/api/src/equipment/equipment.service.ts`
- `apps/api/src/equipment/equipment.controller.ts`
- `apps/api/package.json` (`sharp`)
- `apps/web/src/lib/MachineryPage.svelte`
- `apps/web/src/lib/EquipmentDetailPage.svelte`

## Related issues

- [PROD-003](./PROD-003-uploads-backup.md)
- [FEAT-003](./FEAT-003-pwa-offline.md) (cache size)
