from __future__ import annotations

import hashlib
from datetime import datetime, timezone


GENESIS_PREV = "0" * 64


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


def compute_block_hash(
    prev_block_hash: str,
    timestamp: str,
    merkle_root: str,
    leaf_hashes: list[str],
) -> str:
    h = hashlib.sha256()
    h.update(prev_block_hash.encode("utf-8"))
    h.update(timestamp.encode("utf-8"))
    h.update(merkle_root.encode("utf-8"))
    for leaf in leaf_hashes:
        h.update(bytes.fromhex(leaf))
    return h.hexdigest()
