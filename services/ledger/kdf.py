from __future__ import annotations

import json
import os
import secrets
from pathlib import Path

from argon2 import low_level
from argon2.exceptions import Argon2Error

META_VERSION = 1
DEFAULT_TIME_COST = 3
DEFAULT_MEMORY_COST_KIB = 65536
DEFAULT_PARALLELISM = 4
KEY_LEN = 32


def meta_path(data_dir: Path) -> Path:
    return data_dir / "ledger_meta.json"


def load_or_create_salt(data_dir: Path) -> bytes:
    data_dir.mkdir(parents=True, exist_ok=True)
    path = meta_path(data_dir)
    if path.is_file():
        raw = json.loads(path.read_text(encoding="utf-8"))
        return bytes.fromhex(raw["salt_hex"])
    salt = secrets.token_bytes(16)
    path.write_text(
        json.dumps(
            {
                "version": META_VERSION,
                "salt_hex": salt.hex(),
                "kdf": "argon2id",
                "time_cost": DEFAULT_TIME_COST,
                "memory_cost_kib": DEFAULT_MEMORY_COST_KIB,
                "parallelism": DEFAULT_PARALLELISM,
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    return salt


def derive_key(password: str, data_dir: Path) -> bytes:
    salt = load_or_create_salt(data_dir)
    try:
        return low_level.hash_secret_raw(
            secret=password.encode("utf-8"),
            salt=salt,
            time_cost=DEFAULT_TIME_COST,
            memory_cost=DEFAULT_MEMORY_COST_KIB,
            parallelism=DEFAULT_PARALLELISM,
            hash_len=KEY_LEN,
            type=low_level.Type.ID,
        )
    except Argon2Error as exc:
        raise ValueError("Argon2id key derivation failed") from exc


def derive_key_weak_sha256(password: str) -> bytes:
    """Demo-only weak KDF for attack_weak_kdf.py comparison."""
    import hashlib

    return hashlib.sha256(password.encode("utf-8")).digest()
