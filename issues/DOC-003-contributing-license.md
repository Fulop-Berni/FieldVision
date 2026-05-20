# DOC-003 — Add `CONTRIBUTING.md` and `LICENSE`

| | |
|--|--|
| **Category** | Documentation (DOC) |
| **Priority** | Low |
| **Status** | Open |
| **Affected component** | new `CONTRIBUTING.md`, new `LICENSE` |

## Description

The repository has neither a `CONTRIBUTING.md` nor a `LICENSE` file.
`package.json` declares `"license": "UNLICENSED"`, which is not a
recognised SPDX identifier.

## Rationale / Impact

A missing `LICENSE` is a legal problem: by default the code is
"all rights reserved", preventing use, discussion, or
contribution. A missing `CONTRIBUTING.md` makes external
collaboration awkward.

## Proposed solution

1. **`LICENSE`** — pick one:
   - **MIT** or **Apache 2.0** — permissive,
   - **GPL-3.0** — copyleft,
   - **Proprietary** — explicit `LICENSE` file with proprietary
     wording.
2. **`CONTRIBUTING.md`** contains:
   - Commit convention: `<area>: <description>`.
   - Code style: TypeScript strictness, ESLint, prettier.
   - Branch strategy: trunk-based, main branch `main`.
   - PR template.
   - Link to a code of conduct.
3. **`package.json`** `"license"` field updated to match the chosen
   license.

## Acceptance criteria

- [ ] `LICENSE` file with the chosen license text.
- [ ] `CONTRIBUTING.md` file.
- [ ] `package.json` license field matches `LICENSE`.
- [ ] README links to both.

## Affected files

- `LICENSE` (new)
- `CONTRIBUTING.md` (new)
- `apps/api/package.json`
- `apps/web/package.json`
- `README.md`

## Related issues

- [DOC-002](./DOC-002-readme-bovites.md)
