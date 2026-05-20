# FEAT-003 — PWA + offline mode

| | |
|--|--|
| **Category** | Feature (FEAT) |
| **Priority** | Medium |
| **Status** | Open |
| **Affected component** | new `apps/web/src/lib/serviceWorker.ts`, new `apps/web/static/manifest.webmanifest` |

## Description

The SPA is currently online-only: if the user enters an area without
connectivity (common in rural Romania), browsing the field list
breaks. The whole app could be made installable as a PWA and
browsable offline.

## Rationale / Impact

Offline tolerance is critical in agricultural usage. The data-heavy
parts of the SPA (field list, equipment, operations) are cacheable;
map tiles via OpenStreetMap caching.

## Proposed solution

1. Use the **`@vite-pwa/sveltekit`** plugin — manifest + Workbox
   strategy.
2. **Strategies:**
   - HTML / JS / CSS: `staleWhileRevalidate`.
   - API GETs (`/fields`, `/equipment`, …): `networkFirst` with
     5-second timeout and cache fallback.
   - Map tiles: `cacheFirst` with a 7-day expiry.
   - Equipment images: `cacheFirst`.
3. **Background sync:** if a worker edits an `Operation` `statusNote`
   while offline, sync later.
4. **App manifest:** icon, name, theme colour — installable on iOS
   and Android.

## Acceptance criteria

- [ ] `manifest.webmanifest` and Service Worker shipped.
- [ ] Lighthouse PWA score ≥ 90.
- [ ] `/fields` and `/operations` browse offline (last-seen data).
- [ ] Installable on iOS Safari and Chrome Android.

## Affected files

- `apps/web/vite.config.ts`
- `apps/web/static/manifest.webmanifest` (new)
- `apps/web/static/icons/*` (new)
- `apps/web/src/lib/sw-register.ts` (new)

## Related issues

- [FEAT-002](./FEAT-002-push-notifications.md)
- [SEC-006](./SEC-006-https-enforcement.md)
