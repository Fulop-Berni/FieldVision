# FieldVision

Mezőgazdasági irányítópult: **SvelteKit** (UI + natív API `/api/*`), **Postgres**.

## Stack

| Rész | Technológia |
|------|-------------|
| Web + API | SvelteKit (`adapter-node`) — REST: `src/routes/api`, szerver logika: `src/lib/server` |
| Adatbázis | Postgres 16 |
| Crypto napló | Python FastAPI (`services/ledger`) — külön szolgáltatás |

## Crypto event ledger (course project)

A Python service (`services/ledger`) **Argon2id + AES-GCM** hash láncot tárol. A böngésző közvetlenül hívja (nem a `/api` réteg). Részletek: [services/ledger/README.md](services/ledger/README.md).

A `field` eseménytípus naplózza a Stereo70 geometriát és a mező metaadatokat (ciphertext).

| Variable | Where | Default |
|----------|-------|---------|
| `VITE_LEDGER_URL` | Web (Vite) | `http://localhost:8000` |
| `LEDGER_URL` | Web szerver → ledger (Docker: `http://ledger:8000`) | `http://localhost:8000` |
| `LEDGER_MASTER_PASSWORD` | Közös gazdasági kulcs; belépés után auto-unlock | (üres = kézi `/ledger`) |
| `LEDGER_PORT` | docker-compose | `8000` |
| `LEDGER_DATA_DIR` | Ledger container | `/data` |

## Local dev

1. Postgres (docker-compose `db` vagy saját).
2. `cd apps/web && cp .env.example .env` — állítsd a `DATABASE_*` értékeket.
3. `npm ci && npm run dev` — UI: `http://localhost:5173`, API: ugyanazon origin **`/api/...`**.
4. Ledger: `cd services/ledger && uvicorn api:app --reload --port 8000`. Állítsd a `LEDGER_MASTER_PASSWORD=demo-pass` értéket az `apps/web/.env`-ben — belépés után automatikus napló feloldás.

Opcionális: `VITE_API_URL` ha külön gépen futó API-t szeretnél (legacy).

## Docker

```bash
docker compose up --build
```

Web: `WEB_PORT` (default 8080) → SvelteKit `:3000`.

**Adminer (Postgres GUI):** `ADMINER_PORT` (default **8081**) → http://localhost:8081  
Rendszer: **PostgreSQL**, szerver: **db**, user/jelszó/db: ugyanaz mint a `DATABASE_*` (default `fieldvision`).

## Architektúra

HU felület, RO Stereo 70 (EPSG:3844) parcellák, Postgres üzleti adat, külön Python crypto ledger. Részletek: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).