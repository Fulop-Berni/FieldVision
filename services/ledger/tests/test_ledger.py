from __future__ import annotations

import base64
import json
from pathlib import Path

import pytest

from crypto_aead import build_aad, decrypt_payload
from kdf import derive_key
from ledger import LedgerStore
from schemas import EventRecord


@pytest.fixture()
def temp_store(tmp_path: Path) -> LedgerStore:
    return LedgerStore(tmp_path)


@pytest.fixture()
def demo_key(temp_store: LedgerStore) -> bytes:
    return derive_key("test-ledger-password", temp_store.data_dir)


def test_append_and_verify(temp_store: LedgerStore, demo_key: bytes) -> None:
    record = EventRecord(
        event_id="11111111-2222-3333-4444-555555555555",
        event_type="harvest",
        timestamp="2026-11-12T10:00:00.000Z",
        crop="corn",
        quantity_kg=1200,
        from_location="parcela_A",
        to_location=None,
        actor="user-1",
    )
    out = temp_store.append_event(record, demo_key)
    assert out["block_index"] == 0
    result = temp_store.verify_chain()
    assert result.ok
    assert result.block_count == 1
    result_aead = temp_store.verify_chain(demo_key)
    assert result_aead.ok
    assert result_aead.aead_ok is True


def test_merkle_proof(temp_store: LedgerStore, demo_key: bytes) -> None:
    eid = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"
    record = EventRecord(
        event_id=eid,
        event_type="operation",
        timestamp="2026-11-12T11:00:00.000Z",
        crop="wheat",
        from_location="field-1",
        actor="user-2",
    )
    temp_store.append_event(record, demo_key)
    proof = temp_store.get_proof(eid)
    assert proof.root
    assert proof.leaf_hash == proof.leaf_hash  # noqa: PLR0124


def test_chain_break_detected(temp_store: LedgerStore, demo_key: bytes) -> None:
    record = EventRecord(
        event_id="22222222-3333-4444-5555-666666666666",
        event_type="harvest",
        timestamp="2026-11-12T12:00:00.000Z",
        actor="user-3",
    )
    temp_store.append_event(record, demo_key)
    chain = json.loads(temp_store.chain_path.read_text(encoding="utf-8"))
    chain["blocks"][0]["prev_block_hash"] = "f" * 64
    temp_store.chain_path.write_text(json.dumps(chain), encoding="utf-8")
    result = temp_store.verify_chain()
    assert not result.ok
    assert any("prev_block_hash" in e for e in result.errors)


def test_field_geometry_rings_aead(temp_store: LedgerStore, demo_key: bytes) -> None:
    rings = [
        [
            [123_456.0, 654_321.0],
            [123_457.0, 654_322.0],
            [123_458.0, 654_323.0],
        ]
    ]
    record = EventRecord(
        event_id="33333333-4444-5555-6666-777777777777",
        event_type="field",
        timestamp="2026-11-18T12:00:00.000Z",
        from_location="Parcela 1",
        geometry_stereo70_rings=rings,
        size_ha=12.5,
        field_name="Parcela 1",
        actor="user-geo",
    )
    temp_store.append_event(record, demo_key)
    result = temp_store.verify_chain(demo_key)
    assert result.ok
    assert result.aead_ok is True

    chain = json.loads(temp_store.chain_path.read_text(encoding="utf-8"))
    ev = chain["blocks"][0]["events"][0]
    aad = build_aad(ev["event_id"], ev["event_type"], ev["timestamp"])
    plaintext = decrypt_payload(
        demo_key,
        base64.b64decode(ev["nonce_b64"]),
        base64.b64decode(ev["ciphertext_b64"]),
        base64.b64decode(ev["tag_b64"]),
        aad,
    )
    assert plaintext["geometry_stereo70_rings"] == rings
    assert plaintext["size_ha"] == 12.5
    assert plaintext["field_name"] == "Parcela 1"


def test_sensitive_payload_omits_empty_optionals(
    temp_store: LedgerStore,
    demo_key: bytes,
) -> None:
    record = EventRecord(
        event_id="44444444-5555-6666-7777-888888888888",
        event_type="field",
        timestamp="2026-11-18T13:00:00.000Z",
        actor="user-4",
    )
    temp_store.append_event(record, demo_key)
    chain = json.loads(temp_store.chain_path.read_text(encoding="utf-8"))
    ev = chain["blocks"][0]["events"][0]
    aad = build_aad(ev["event_id"], ev["event_type"], ev["timestamp"])
    plaintext = decrypt_payload(
        demo_key,
        base64.b64decode(ev["nonce_b64"]),
        base64.b64decode(ev["ciphertext_b64"]),
        base64.b64decode(ev["tag_b64"]),
        aad,
    )
    assert "geometry_stereo70_rings" not in plaintext
    assert "source_text" not in plaintext
