# FieldVision web (SvelteKit UI + API)

Egyetlen `apps/web` csomag: **SvelteKit 5** UI és **natív** REST API (`src/routes/api`), Postgres + TypeORM (`src/lib/server`).

## Architektúra

- Böngésző → SvelteKit (`adapter-node`) — `/api/*` és `/uploads/*` ugyanazon az originen.
- `hooks.server.ts`: DB init az API kérések előtt.
- Részletesen: [../../docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md).

## Parancsok

| Script | Jelentés |
|--------|----------|
| `npm run dev` | `vite dev` (UI + API egy folyamatban) |
| `npm run build` | `vite build` (adapter-node) |
| `npm run preview` / `start` | `node build` |
| `npm run check` | svelte-check |

## Env

Másold: `cp .env.example .env` — `DATABASE_*`, `AUTH_JWT_SECRET`, opcionális `GEMINI_*`, `OLLAMA_*`, `UPLOADS_DIR`.

## Közös kód

[`shared/`](shared/) — builtin típusok, Stereo70 ROM bounds (kliens + szerver).