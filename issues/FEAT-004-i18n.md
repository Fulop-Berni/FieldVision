# FEAT-004 — Localisation (Romanian, English)

| | |
|--|--|
| **Category** | Feature (FEAT) |
| **Priority** | Medium |
| **Status** | Open |
| **Affected component** | `apps/web/src/**/*.svelte`, new `apps/web/src/lib/i18n/*` |

## Description

The whole UI is currently hard-coded in Hungarian — every button,
error, and dialog. The target audience is primarily Hungarian-speaking,
but Romanian opens up the broader local market (and matches official
cadastral terminology); English is useful for international
reviewers and demos.

## Rationale / Impact

Romanian copy is a commercial advantage when expanding into Romania.
English is helpful for thesis and portfolio purposes.

## Proposed solution

1. Adopt **`svelte-i18n`** or **`@inlang/paraglide-js`**.
2. **Key model:** `t('dashboard.title')`,
   `t('equipment.status.available')`, etc.
3. **String extraction:** every UI string becomes a key. For backend
   messages there are two options:
   - the client localises an `errorCode`, or
   - the backend reads `Accept-Language`.
4. **Default**: `hu` (Hungarian). **Additional locales**: `ro`, `en`.
5. The user picks the language on the profile page.

## Acceptance criteria

- [ ] Three locales (hu, ro, en) in JSON files.
- [ ] No literal Hungarian string remains inside any `.svelte` file
      (all routed through `t('...')`).
- [ ] Language preference is persisted on the profile.
- [ ] A CI check flags missing keys across locale files.

## Affected files

- `apps/web/src/lib/i18n/hu.json` (new)
- `apps/web/src/lib/i18n/ro.json` (new)
- `apps/web/src/lib/i18n/en.json` (new)
- `apps/web/src/lib/i18n/index.ts` (new)
- every `apps/web/src/**/*.svelte`

## Related issues

- [DOC-002](./DOC-002-readme-bovites.md)
