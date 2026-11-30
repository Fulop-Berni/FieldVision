from __future__ import annotations

import base64
import json
import threading
from pathlib import Path
from typing import Any

from blocks import GENESIS_PREV, compute_block_hash, utc_now_iso
from crypto_aead import (
    build_aad,
    decrypt_payload,
    encrypt_payload,
    leaf_hash,
)
from merkle import merkle_proof, merkle_root, verify_merkle_proof
from schemas import ChainVerifyResponse, EventRecord, InclusionProofResponse


class LedgerStore:
    def __init__(self, data_dir: Path | None = None) -> None:
        self.data_dir = data_dir or Path(__file__).resolve().parent / "data"
        self.chain_path = self.data_dir / "chain.json"
        self._lock = threading.Lock()

    def _load(self) -> dict[str, Any]:
        if not self.chain_path.is_file():
            return {"version": 1, "blocks": []}
        return json.loads(self.chain_path.read_text(encoding="utf-8"))

    def _save(self, chain: dict[str, Any]) -> None:
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.chain_path.write_text(
            json.dumps(chain, indent=2, sort_keys=True),
            encoding="utf-8",
        )

    def _last_block_hash(self, chain: dict[str, Any]) -> str:
        blocks = chain.get("blocks", [])
        if not blocks:
            return GENESIS_PREV
        return blocks[-1]["block_hash"]

    def _sensitive_payload(self, record: EventRecord) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "crop": record.crop,
            "quantity_kg": record.quantity_kg,
            "from_location": record.from_location,
            "to_location": record.to_location,
            "actor": record.actor,
        }
        optional_keys = (
            "geometry_stereo70_rings",
            "source_text",
            "source_truncated",
            "rings_truncated",
            "size_ha",
            "linked_geometry_id",
            "field_name",
            "farm_name",
            "yield_est",
            "soil",
        )
        for key in optional_keys:
            value = getattr(record, key)
            if value is not None:
                payload[key] = value
        return payload

    def append_event(self, record: EventRecord, key: bytes) -> dict[str, Any]:
        with self._lock:
            chain = self._load()
            aad = build_aad(record.event_id, record.event_type, record.timestamp)
            nonce, ciphertext, tag = encrypt_payload(key, self._sensitive_payload(record), aad)
            lh = leaf_hash(record.event_id, ciphertext, tag)
            mroot = merkle_root([lh])
            prev = self._last_block_hash(chain)
            ts = utc_now_iso()
            bhash = compute_block_hash(prev, ts, mroot, [lh])
            block = {
                "index": len(chain["blocks"]),
                "prev_block_hash": prev,
                "timestamp": ts,
                "merkle_root": mroot,
                "events": [
                    {
                        "event_id": record.event_id,
                        "event_type": record.event_type,
                        "timestamp": record.timestamp,
                        "nonce_b64": base64.b64encode(nonce).decode("ascii"),
                        "ciphertext_b64": base64.b64encode(ciphertext).decode("ascii"),
                        "tag_b64": base64.b64encode(tag).decode("ascii"),
                        "leaf_hash": lh,
                    }
                ],
                "block_hash": bhash,
            }
            chain.setdefault("blocks", []).append(block)
            self._save(chain)
            return {
                "block_index": block["index"],
                "leaf_hash": lh,
                "block_hash": bhash,
            }

    def verify_chain(self, key: bytes | None = None) -> ChainVerifyResponse:
        with self._lock:
            chain = self._load()
            blocks = chain.get("blocks", [])
            errors: list[str] = []
            aead_ok = True if key else None
            expected_prev = GENESIS_PREV
            latest_root: str | None = None

            for block in blocks:
                latest_root = block.get("merkle_root")
                events = block.get("events", [])
                leaf_hashes = [e["leaf_hash"] for e in events]
                recomputed_root = merkle_root(leaf_hashes)
                if recomputed_root != block.get("merkle_root"):
                    errors.append(
                        f"Block {block.get('index')}: Merkle root mismatch",
                    )

                for ev in events:
                    ct = base64.b64decode(ev["ciphertext_b64"])
                    tag = base64.b64decode(ev["tag_b64"])
                    expected_leaf = leaf_hash(ev["event_id"], ct, tag)
                    if expected_leaf != ev.get("leaf_hash"):
                        errors.append(
                            f"Block {block.get('index')}: leaf hash mismatch for {ev['event_id']}",
                        )
                    if key is not None:
                        try:
                            aad = build_aad(
                                ev["event_id"],
                                ev["event_type"],
                                ev["timestamp"],
                            )
                            decrypt_payload(
                                key,
                                base64.b64decode(ev["nonce_b64"]),
                                ct,
                                tag,
                                aad,
                            )
                        except Exception as exc:  # noqa: BLE001 — aggregate verify errors
                            aead_ok = False
                            errors.append(
                                f"Block {block.get('index')}: AEAD verify failed for {ev['event_id']}: {exc}",
                            )

                if block.get("prev_block_hash") != expected_prev:
                    errors.append(
                        f"Block {block.get('index')}: prev_block_hash broken",
                    )
                recomputed_bh = compute_block_hash(
                    block.get("prev_block_hash", ""),
                    block.get("timestamp", ""),
                    block.get("merkle_root", ""),
                    leaf_hashes,
                )
                if recomputed_bh != block.get("block_hash"):
                    errors.append(
                        f"Block {block.get('index')}: block_hash mismatch",
                    )
                expected_prev = block.get("block_hash", GENESIS_PREV)

            return ChainVerifyResponse(
                ok=len(errors) == 0,
                block_count=len(blocks),
                merkle_root=latest_root,
                errors=errors,
                aead_ok=aead_ok if key else None,
            )

    def get_proof(self, event_id: str) -> InclusionProofResponse:
        with self._lock:
            chain = self._load()
            for block in chain.get("blocks", []):
                events = block.get("events", [])
                leaf_hashes = [e["leaf_hash"] for e in events]
                for ev in events:
                    if ev["event_id"] == event_id:
                        proof = merkle_proof(leaf_hashes, ev["leaf_hash"])
                        if not verify_merkle_proof(
                            ev["leaf_hash"],
                            proof,
                            block["merkle_root"],
                        ):
                            raise ValueError("Internal Merkle proof error")
                        return InclusionProofResponse(
                            event_id=event_id,
                            leaf_hash=ev["leaf_hash"],
                            proof=proof,
                            root=block["merkle_root"],
                            block_index=block["index"],
                        )
            raise KeyError(f"Unknown event_id: {event_id}")
