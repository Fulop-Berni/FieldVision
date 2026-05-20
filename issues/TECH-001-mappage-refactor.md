# TECH-001 — Refactor `MapPage.svelte`

| | |
|--|--|
| **Category** | Technical debt (TECH) |
| **Priority** | High |
| **Status** | Open |
| **Affected component** | `apps/web/src/lib/MapPage.svelte` |

## Description

`MapPage.svelte` is roughly **4,332 lines** of TypeScript + Svelte
code, and it accounts for more than a quarter of the whole web
frontend (`11,503` Svelte LOC). It holds several independent
responsibilities in a single file:

- Leaflet initialisation and map state,
- the three-step field wizard (step state, validation),
- OCR upload and pipeline communication,
- the *Lungime segmente* segment-table editor,
- polygon drawing,
- the hover popover,
- the sidebar field list.

## Rationale / Impact

The monolithic file is hard to test, hard to read, and slows the
build down. New features (e.g. EOV support —
[FEAT-006](./FEAT-006-eov-hd72-vetulet.md)) become entangled with
unrelated concerns.

## Proposed solution

Decompose into focused components:

| Component | Responsibility |
|-----------|-----------------|
| `MapPage.svelte` | routing + layout only |
| `LeafletMap.svelte` | clean map layer plumbing |
| `FieldWizard/Step1Source.svelte` | data source (upload/manual/draw) |
| `FieldWizard/Step2Table.svelte` | segment table |
| `FieldWizard/Step3Save.svelte` | save |
| `SegmentTable.svelte` | just the segment table |
| `FieldSidebar.svelte` | the left-hand list |
| `FieldHoverCard.svelte` | hover popover |
| `useFieldWizard.svelte.ts` | wizard state in runes, separately |

Refactor step by step, with regression coverage via
[TEST-001](./TEST-001-playwright-e2e.md).

## Acceptance criteria

- [ ] `MapPage.svelte` ≤ 800 lines.
- [ ] Each subcomponent has a single responsibility.
- [ ] `npm run check` clean.
- [ ] Existing e2e tests stay green.
- [ ] The 89 unused-CSS warnings shrink in step with this work
      ([TECH-002](./TECH-002-unused-css-mappage.md)).

## Affected files

- `apps/web/src/lib/MapPage.svelte`
- `apps/web/src/lib/map/*.svelte` (new)
- `apps/web/src/lib/wizard/*.svelte` (new)

## Related issues

- [TECH-002](./TECH-002-unused-css-mappage.md)
- [TEST-001](./TEST-001-playwright-e2e.md)
- [FEAT-006](./FEAT-006-eov-hd72-vetulet.md)
