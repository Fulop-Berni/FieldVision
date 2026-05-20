# FEAT-002 — Push notifications (Web Push)

| | |
|--|--|
| **Category** | Feature (FEAT) |
| **Priority** | Medium |
| **Status** | Open |
| **Affected component** | new `apps/web/src/lib/serviceWorker.ts`, `apps/api/src/notifications/*` |

## Description

Beyond email ([FEAT-001](./FEAT-001-email-notifikaciok.md)), Web
Push would give workers an instant notification even when the app is
in the background or not yet loaded.

## Rationale / Impact

Web Push shortens the feedback loop dramatically on mobile devices
(new operation → noticed within a minute). Mobile-first usage is the
norm in the Romanian agricultural context.

## Proposed solution

1. Register a **Service Worker** for the SPA (`apps/web/static/sw.js`).
2. Add **`web-push`** on the backend with VAPID keys.
3. New entity `UserPushSubscription`: `userId`, `endpoint`, `p256dh`,
   `auth`, `userAgent`, `createdAt`.
4. `NotificationsService.create()` calls `webpush.sendNotification`
   for every active subscription.
5. Frontend: the user enables push from the profile page.
6. The Service Worker receives the push and renders it via the
   `Notification` API.

## Acceptance criteria

- [ ] VAPID key generation script.
- [ ] `POST /push/subscribe`, `DELETE /push/subscribe` endpoints.
- [ ] Service Worker is active.
- [ ] The push message deep-links to `/operations/:id`.
- [ ] HTTPS prerequisite ([SEC-006](./SEC-006-https-enforcement.md)).

## Affected files

- `apps/api/src/notifications/push.service.ts` (new)
- `apps/api/src/notifications/push-subscription.entity.ts` (new)
- `apps/web/static/sw.js` (new)
- `apps/web/src/lib/push.ts` (new)
- `apps/web/src/lib/forms/ProfileEditDialog.svelte`

## Related issues

- [FEAT-001](./FEAT-001-email-notifikaciok.md)
- [FEAT-003](./FEAT-003-pwa-offline.md)
- [SEC-006](./SEC-006-https-enforcement.md)
