# TECH-002 — Unused CSS selectors in `MapPage.svelte`

| | |
|--|--|
| **Category** | Technical debt (TECH) |
| **Priority** | Low |
| **Status** | Open |
| **Affected component** | `apps/web/src/lib/MapPage.svelte` |

## Description

`npm run check` produces **89 warnings**, all of them in
`MapPage.svelte`, all flagged by Svelte's *"unused CSS selector"*
rule. Examples:

```
src/lib/MapPage.svelte: 2266:3 "Unused CSS selector \".segment-table\""
src/lib/MapPage.svelte: 2284:5 "Unused CSS selector \".segment-table th\""
src/lib/MapPage.svelte: 2304:3 "Unused CSS selector \".th-len\""
src/lib/MapPage.svelte: 2308:3 "Unused CSS selector \".th-actions\""
...
```

## Rationale / Impact

Dead CSS:
- inflates the build size,
- obscures which selectors are actually in use,
- still gets parsed at runtime by the style engine.

## Proposed solution

1. **Before the MapPage refactor:** quick cleanup — remove the
   unused selectors.
2. **During the refactor** ([TECH-001](./TECH-001-mappage-refactor.md)):
   CSS naturally cleans up because each subcomponent ships with
   scoped styles.
3. **CI guard:** promote `svelte-check` warnings to errors for
   `MapPage.svelte` so the count cannot grow again.

## Acceptance criteria

- [ ] `npm run check` produces 0 warnings inside `MapPage.svelte`.
- [ ] CI fails if a new unused CSS selector lands.

## Affected files

- `apps/web/src/lib/MapPage.svelte`
- `apps/web/svelte.config.js` (warning → error escalation)

## Related issues

- [TECH-001](./TECH-001-mappage-refactor.md)
