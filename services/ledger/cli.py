#!/usr/bin/env python3
"""CLI for lab demos: append events from JSON files and verify the chain."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from kdf import derive_key
from ledger import LedgerStore
from schemas import EventRecord


def main() -> int:
    parser = argparse.ArgumentParser(description="FieldVision ledger CLI")
    sub = parser.add_subparsers(dest="cmd", required=True)

    append_p = sub.add_parser("append", help="Append event from JSON file")
    append_p.add_argument("json_file", type=Path)
    append_p.add_argument("--password", required=True)

    verify_p = sub.add_parser("verify", help="Verify hash chain")
    verify_p.add_argument("--password", default=None, help="Also verify AEAD tags")

    proof_p = sub.add_parser("proof", help="Print Merkle proof for event id")
    proof_p.add_argument("event_id")

    args = parser.parse_args()
    data_dir = Path(__file__).resolve().parent / "data"
    store = LedgerStore(data_dir)

    if args.cmd == "append":
        raw = json.loads(args.json_file.read_text(encoding="utf-8"))
        record = EventRecord.model_validate(raw)
        key = derive_key(args.password, data_dir)
        out = store.append_event(record, key)
        print(json.dumps(out, indent=2))
        return 0

    if args.cmd == "verify":
        key = derive_key(args.password, data_dir) if args.password else None
        result = store.verify_chain(key)
        print(result.model_dump_json(indent=2))
        return 0 if result.ok else 1

    if args.cmd == "proof":
        proof = store.get_proof(args.event_id)
        print(proof.model_dump_json(indent=2))
        return 0

    return 1


if __name__ == "__main__":
    sys.exit(main())
