#!/usr/bin/env python3
"""Tamper with prev_block_hash — hash chain verify should fail."""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from ledger import LedgerStore  # noqa: E402


def main() -> int:
    data_dir = ROOT / "data"
    chain_path = data_dir / "chain.json"
    if not chain_path.is_file():
        print("No chain.json — append an event first.")
        return 1

    store = LedgerStore(data_dir)
    before = store.verify_chain()
    print(f"Before attack: ok={before.ok}")

    chain = json.loads(chain_path.read_text(encoding="utf-8"))
    if not chain.get("blocks"):
        print("Chain has no blocks.")
        return 1
    chain["blocks"][-1]["prev_block_hash"] = "deadbeef" * 8
    chain_path.write_text(json.dumps(chain, indent=2), encoding="utf-8")

    after = store.verify_chain()
    print(f"After tamper: ok={after.ok}, errors={after.errors[:3]}")
    return 0 if not after.ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
