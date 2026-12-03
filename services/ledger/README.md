# FieldVision crypto ledger

Python service (FastAPI) that stores agricultural supply-chain events with **Argon2id**, **AES-GCM**, a **hash chain**, and **Merkle inclusion proofs**. Cryptography stays here; the SvelteKit app only calls HTTP (same host as `/api/*`, separate ledger port).

## Event types (FieldVision hooks)

| Source | `event_type` | Sensitive payload (ciphertext) highlights |
|--------|--------------|-------------------------------------------|
| Operations create/update | `harvest` / `operation` | crop, locations, actor |
| Map `saveField` (Stereo70) | `field` | `geometry_stereo70_rings`, optional `source_text` |
| Fields create/update | `field` | `size_ha`, `farm_name`, `yield_est`, `soil`, `linked_geometry_id` |

With `LEDGER_MASTER_PASSWORD` on the SvelteKit server, login triggers `POST /api/ledger/unlock` and the browser gets a ledger token automatically. Otherwise unlock on `/ledger` before saving so the web client sends `POST /events` with `X-Ledger-Token`.

**Demo flow:** draw/save parcel on map → create field in wizard → two chain blocks; `GET /chain/verify` with unlocked session checks AEAD on coordinates.

## Setup

```bash
cd services/ledger
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
```

## Run API

```bash
uvicorn api:app --reload --port 8000
```

Health: `GET http://localhost:8000/health`

## Auth (lab)

- `POST /unlock` with `{"password":"..."}` → returns `token`; send `X-Ledger-Token` on later requests, or
- Send `X-Ledger-Password` on each `POST /events` and optional `GET /chain/verify` (also verifies AEAD).

Salt lives in `data/ledger_meta.json` (created on first use). Chain file: `data/chain.json` (gitignored).

## Environment

| Variable | Default |
|----------|---------|
| `LEDGER_DATA_DIR` | `./data` |
| `LEDGER_CORS_ORIGINS` | `http://localhost:5173,http://localhost:8080,...` |

## Web app

In FieldVision web:

```bash
VITE_LEDGER_URL=http://localhost:8000
```

## CLI

```bash
python cli.py verify
python cli.py verify --password 'demo-pass'
python cli.py append sample_event.json --password 'demo-pass'
python cli.py proof <event-uuid>
```

## Attack demos (labor)

```bash
python scripts/attack_flip_ciphertext.py
python scripts/attack_break_chain.py
python scripts/attack_weak_kdf.py
```

Run these **after** appending at least one event with a known password.

## Tests

```bash
pytest
```
