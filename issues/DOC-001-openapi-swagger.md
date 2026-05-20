# DOC-001 — Generate OpenAPI / Swagger spec

| | |
|--|--|
| **Category** | Documentation (DOC) |
| **Priority** | Medium |
| **Status** | Open |
| **Affected component** | `apps/api/src/main.ts`, every `*.controller.ts` |

## Description

The REST endpoints are documented as a table in the thesis appendix
today. An automatically generated OpenAPI 3 spec would be far more
useful — interactive Swagger UI, SDK generation, and a foundation
for contract testing.

## Rationale / Impact

Without OpenAPI the backend is not self-documenting for the frontend
team; new endpoint types are typed by hand. External API consumers
(mobile app, integrations) also need this.

## Proposed solution

1. Install **`@nestjs/swagger`**.
2. In `main.ts`: `SwaggerModule.setup('docs', app, document)`.
3. Decorate every controller with `@ApiTags(...)`, `@ApiOperation(...)`,
   `@ApiResponse(...)`.
4. Decorate every DTO field with `@ApiProperty(...)`.
5. **`apps/api/openapi.json`** is generated at build time (CI
   artifact).
6. **Frontend SDK:** run `openapi-typescript` into
   `apps/web/src/lib/api/generated.ts`.

## Acceptance criteria

- [ ] `GET /docs` serves a valid Swagger UI.
- [ ] The OpenAPI 3.x spec validates in the Swagger Editor.
- [ ] Every controller and DTO is decorated.
- [ ] Generated TS types ship to the frontend.

## Affected files

- `apps/api/src/main.ts`
- `apps/api/src/**/*.controller.ts`
- `apps/api/src/**/dto/*.dto.ts`
- `apps/api/package.json` (`@nestjs/swagger`)
- `apps/web/package.json` (`openapi-typescript`)

## Related issues

- [DOC-002](./DOC-002-readme-bovites.md)
- [OPS-001](./OPS-001-ci-cd-pipeline.md)
