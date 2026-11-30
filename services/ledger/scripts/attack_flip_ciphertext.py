#!/usr/bin/env python3
"""Flip one ciphertext bit — AEAD verification should fail on next verify."""

from __future__ import annotations

import base64
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from kdf import derive_key  # noqa: E402
from ledger import LedgerStore  # noqa: E402


def main() -> int:
    data_dir = ROOT / "data"
    chain_path = data_dir / "chain.json"
    if not chain_path.is_file():
        print("No chain.json — append an event first.")
        return 1

    password = sys.argv[1] if len(sys.argv) > 1 else "demo-pass"
    store = LedgerStore(data_dir)
    before = store.verify_chain(derive_key(password, data_dir))
    print(f"Before attack: ok={before.ok}, aead_ok={before.aead_ok}")

    chain = json.loads(chain_path.read_text(encoding="utf-8"))
    ev = chain["blocks"][-1]["events"][-1]
    ct = bytearray(base64.b64decode(ev["ciphertext_b64"]))
    ct[0] ^= 0x01
    ev["ciphertext_b64"] = base64.b64encode(bytes(ct)).decode("ascii")
    chain_path.write_text(json.dumps(chain, indent=2), encoding="utf-8")

    after = store.verify_chain(derive_key(password, data_dir))
    print(f"After flip: ok={after.ok}, errors={after.errors[:3]}")
    return 0 if not after.ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
