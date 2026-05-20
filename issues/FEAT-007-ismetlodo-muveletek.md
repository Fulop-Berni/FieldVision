# FEAT-007 — Recurring operations

| | |
|--|--|
| **Category** | Feature (FEAT) |
| **Priority** | Medium |
| **Status** | Open |
| **Affected component** | `apps/api/src/operation/*`, `apps/web/src/lib/forms/NewOperationDialog.svelte` |

## Description

The `Operation` entity is currently a single, fixed-time record. Many
agricultural tasks are inherently recurring:
- irrigation twice a week through the season,
- pest control monthly,
- crop rotation on an annual cycle.

Today the user has to enter every occurrence manually.

## Rationale / Impact

Supporting recurrence significantly reduces the admin burden. The
standard calendar pattern (Google Calendar / iCal — RFC 5545 RRULE)
fits the use case.

## Proposed solution

1. **New columns on `Operation`:**
   - `recurrence?: string` (RFC 5545 RRULE, e.g.
     `FREQ=WEEKLY;BYDAY=MO,TH;UNTIL=20261015T000000Z`),
   - `recurrenceParentId?: uuid` — instances point at the parent.
2. **Generation:** `OperationService.listOccurrences()` virtually
   expands the recurrence using an RRULE parser (`rrule` npm package).
3. **Materialisation:** when an instance receives a status change,
   a concrete row is generated for that occurrence.
4. **UI:**
   - The `NewOperationDialog` gets a "Recurrence" section (presets:
     one-off / weekly / monthly / custom).
   - The calendar view renders the virtual instances too.

## Acceptance criteria

- [ ] `Operation.recurrence` stores an RRULE string.
- [ ] `GET /operations?from=&to=` returns virtual instances as well.
- [ ] Committing an instance produces a physical row.
- [ ] Weekly / monthly / custom UI in `NewOperationDialog`.

## Affected files

- `apps/api/src/operation/operation.entity.ts`
- `apps/api/src/operation/operation.service.ts`
- `apps/api/package.json` (`rrule`)
- `apps/web/src/lib/forms/NewOperationDialog.svelte`
- `apps/web/src/lib/OperationsPage.svelte`

## Related issues

- [FEAT-001](./FEAT-001-email-notifikaciok.md) (per-instance notifications)
