#!/usr/bin/env python3
"""Compare Argon2id vs single SHA-256 KDF timing (course demo)."""

from __future__ import annotations

import time
from pathlib import Path

from kdf import derive_key, derive_key_weak_sha256

ROOT = Path(__file__).resolve().parents[1]


def bench(label: str, fn, repeats: int = 3) -> float:
    start = time.perf_counter()
    for _ in range(repeats):
        fn()
    elapsed = (time.perf_counter() - start) / repeats
    print(f"{label}: {elapsed * 1000:.2f} ms avg")
    return elapsed


def main() -> int:
    password = "farmer-demo-password"
    data_dir = ROOT / "data"

    t_argon = bench(
        "Argon2id",
        lambda: derive_key(password, data_dir),
        repeats=2,
    )
    t_weak = bench(
        "SHA-256 (weak)",
        lambda: derive_key_weak_sha256(password),
        repeats=200,
    )
    print(f"Argon2id is ~{t_weak / t_argon:.0f}x slower — intentional against brute force.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
