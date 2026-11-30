from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


EventType = Literal[
    "harvest",
    "transport",
    "storage",
    "sale",
    "operation",
    "field",
]

Stereo70Rings = list[list[list[float]]]


class EventRecord(BaseModel):
    """Canonical event JSON shared with the FieldVision Svelte client."""

    event_id: str
    event_type: EventType
    timestamp: str
    crop: str | None = None
    quantity_kg: float | None = None
    from_location: str | None = None
    to_location: str | None = None
    actor: str | None = None
    geometry_stereo70_rings: Stereo70Rings | None = None
    source_text: str | None = None
    source_truncated: bool | None = None
    rings_truncated: bool | None = None
    size_ha: float | None = None
    linked_geometry_id: str | None = None
    field_name: str | None = None
    farm_name: str | None = None
    yield_est: str | None = None
    soil: str | None = None


class AppendEventResponse(BaseModel):
    block_index: int
    leaf_hash: str
    block_hash: str


class ChainVerifyResponse(BaseModel):
    ok: bool
    block_count: int
    merkle_root: str | None = None
    errors: list[str] = Field(default_factory=list)
    aead_ok: bool | None = None


class InclusionProofResponse(BaseModel):
    event_id: str
    leaf_hash: str
    proof: list[dict[str, str]]
    root: str
    block_index: int


class UnlockRequest(BaseModel):
    password: str


class UnlockResponse(BaseModel):
    token: str
    message: str = "Ledger unlocked for this session."
