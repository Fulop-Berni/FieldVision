# DOC-002 — Expand `README.md`

| | |
|--|--|
| **Category** | Documentation (DOC) |
| **Priority** | Medium |
| **Status** | Open |
| **Affected component** | `README.md` |

## Description

The current `README.md` is a single line: `# FieldVision`. Anyone
who clones the repository has no idea how to:
- install it,
- which environment variables are required,
- which URL the UI is served from after deployment,
- how to run the tests.

## Rationale / Impact

The README is the first thing a developer or reviewer sees. It
sets the perceived quality bar for the entire project.

## Proposed solution

The README should include:

1. **Project banner / logo** (placeholder ASCII or SVG).
2. **One-paragraph description** + screenshot or GIF of the UI.
3. **Quick start:** `docker compose up --build`, `http://localhost:8080`.
4. **Architecture sketch** + link to `docs/dolgozat.md`.
5. **Required and optional environment variables** in a table.
6. **Developer workflow:**
   - `cd apps/api && npm run start:dev`
   - `cd apps/web && npm run dev`
   - `npm run check`, `npm test`, `npm run lint`
7. **Testing** subsection.
8. **Deployment** subsection — link to `docs/deployment.md`
   ([SEC-006](./SEC-006-https-enforcement.md)).
9. **Folder layout** ASCII tree.
10. **License + author**.

## Acceptance criteria

- [ ] README contains every section above.
- [ ] At least one screenshot or GIF.
- [ ] A developer can spin up the stack in 5 minutes by reading the
      README alone.
- [ ] Links to `CONTRIBUTING.md` and `LICENSE.md`
      ([DOC-003](./DOC-003-contributing-license.md)).

## Affected files

- `README.md`
- `docs/screenshots/*.png` (new)

## Related issues

- [DOC-001](./DOC-001-openapi-swagger.md)
- [DOC-003](./DOC-003-contributing-license.md)
