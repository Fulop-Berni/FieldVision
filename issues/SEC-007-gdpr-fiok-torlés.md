# SEC-007 — GDPR-compliant account deletion and data export

| | |
|--|--|
| **Category** | Security (SEC) / Compliance |
| **Priority** | High |
| **Status** | Open |
| **Affected component** | `apps/api/src/auth/*`, `apps/web/src/lib/forms/ProfileEditDialog.svelte` |

## Description

A user currently cannot delete their own account or request a
personal-data export. EU GDPR (and the Romanian data-protection
regulation) require both: the *right to erasure* and the *right
to data portability*.

## Rationale / Impact

Operating without these features carries legal risk and fines if
the system is exposed to real users. Particularly sensitive for the
target audience (Romanian farmers, personal and financial data).

## Proposed solution

1. **Data export** (`GET /auth/me/export`):
   - A JSON archive containing `User`, `Field` (+ history),
     `Equipment` (+ utilization), `Operation`, `CropType`,
     `OperationType`, `Notification`, and `Activity` records where
     the user is owner or assignee.
2. **Account deletion** (`DELETE /auth/me`):
   - Two-step confirmation (re-enter password + emailed link).
   - Deleting an owner cascades the entire tenant; worker personal
     data is also removed.
   - `Activity` records are anonymised rather than deleted
     (`name` → `[deleted user]`).
3. UI: a "Danger zone" section in the profile page.

## Acceptance criteria

- [ ] `GET /auth/me/export` returns a ZIP of all the user's data.
- [ ] `DELETE /auth/me` requires two-step confirmation.
- [ ] Deleting an owner cascades the full tenant.
- [ ] Deleting a worker only severs the `ownerId` link.
- [ ] Activity logs retain anonymised references.
- [ ] Tests for both flows.

## Affected files

- `apps/api/src/auth/auth.service.ts`
- `apps/api/src/auth/auth.controller.ts`
- `apps/web/src/lib/forms/ProfileEditDialog.svelte`
- `docs/gdpr.md` (new)

## Related issues

- [FEAT-001](./FEAT-001-email-notifikaciok.md) (confirmation email)
- [TECH-004](./TECH-004-stereo70-bounds-server.md)
