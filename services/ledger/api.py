from __future__ import annotations

import os
import secrets
from pathlib import Path

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from kdf import derive_key
from ledger import LedgerStore
from schemas import (
    AppendEventResponse,
    ChainVerifyResponse,
    EventRecord,
    InclusionProofResponse,
    UnlockRequest,
    UnlockResponse,
)

DATA_DIR = Path(os.environ.get("LEDGER_DATA_DIR", Path(__file__).resolve().parent / "data"))
store = LedgerStore(DATA_DIR)
_sessions: dict[str, bytes] = {}

app = FastAPI(title="FieldVision Crypto Ledger", version="0.1.0")

origins = os.environ.get(
    "LEDGER_CORS_ORIGINS",
    "http://localhost:5173,http://localhost:8080,http://127.0.0.1:5173",
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in origins if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def resolve_key(
    x_ledger_password: str | None,
    x_ledger_token: str | None,
    *,
    required: bool,
) -> bytes | None:
    if x_ledger_password:
        return derive_key(x_ledger_password, DATA_DIR)
    if x_ledger_token and x_ledger_token in _sessions:
        return _sessions[x_ledger_token]
    if required:
        raise HTTPException(
            status_code=401,
            detail="Provide X-Ledger-Password or unlock via POST /unlock first.",
        )
    return None


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/unlock", response_model=UnlockResponse)
def unlock(body: UnlockRequest) -> UnlockResponse:
    if not body.password:
        raise HTTPException(status_code=400, detail="Password required")
    key = derive_key(body.password, DATA_DIR)
    token = secrets.token_urlsafe(32)
    _sessions[token] = key
    return UnlockResponse(token=token)


@app.post("/events", response_model=AppendEventResponse)
def append_event(
    record: EventRecord,
    x_ledger_password: str | None = Header(default=None, alias="X-Ledger-Password"),
    x_ledger_token: str | None = Header(default=None, alias="X-Ledger-Token"),
) -> AppendEventResponse:
    key = resolve_key(x_ledger_password, x_ledger_token, required=True)
    assert key is not None
    result = store.append_event(record, key)
    return AppendEventResponse(**result)


@app.get("/chain/verify", response_model=ChainVerifyResponse)
def verify_chain(
    x_ledger_password: str | None = Header(default=None, alias="X-Ledger-Password"),
    x_ledger_token: str | None = Header(default=None, alias="X-Ledger-Token"),
) -> ChainVerifyResponse:
    key = resolve_key(x_ledger_password, x_ledger_token, required=False)
    return store.verify_chain(key)


@app.get("/events/{event_id}/proof", response_model=InclusionProofResponse)
def event_proof(event_id: str) -> InclusionProofResponse:
    try:
        return store.get_proof(event_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
