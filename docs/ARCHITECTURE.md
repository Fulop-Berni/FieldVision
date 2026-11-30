# FieldVision architektúra

## Cél és domain

Mezőgazdasági irányítópult **magyar nyelvű** felülettel. A térképi / cadastre réteg **román Stereo 70 (EPSG:3844)** koordinátákat használ (Carte Funciară, erdélyi parcellák) — **nem** HD72 / EOV (Magyarország). Demó gyökér: Erdély (pl. Maros megye).

## Futásidejű topológia

```mermaid
flowchart LR
  Browser[Böngésző CSR]
  SK[SvelteKit adapter-node]
  PG[(Postgres)]
  Ledger[Python ledger]

  Browser --> SK
  SK -->|"/api" és "/uploads" route-ok| PG
  Browser -->|VITE_LEDGER_URL| Ledger
```

| Adat | Forrás igazság |
|------|----------------|
| Mezők, műveletek, geometria | **Postgres** (TypeORM a SvelteKit szerveren) |
| Audit napló (kurzus) | **Python ledger** — a böngésző közvetlenül hívja; nem a `/api` réteg |

## SvelteKit API + UI

- **Egy** Node folyamat: `adapter-node`, `src/routes/api/*` REST végpontok, `src/lib/server` üzleti logika.
- A kliens mindig `/api/...`-t hív ([`apiBase.ts`](../apps/web/src/lib/apiBase.ts) alapértelmezett üres base = same origin).
- `hooks.server.ts`: Postgres (TypeORM) init kérésenként az API/upload útvonalakon.
- Statikus feltöltések: `GET /uploads/...` — [`uploads/[...path]/+server.ts`](../apps/web/src/routes/uploads/[...path]/+server.ts).

## SvelteKit UI

- `ssr = false` — Leaflet, `localStorage` JWT; teljes CSR.
- Vékony `src/routes/*`, nagyobb képernyők `src/lib/*Page.svelte`.

## Közös modulok

- [`apps/web/shared/`](../apps/web/shared/) — builtin növény/művelet típusok, Stereo70 ROM envelope (kliens + szerver egyező validáció).