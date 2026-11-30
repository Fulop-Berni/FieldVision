from __future__ import annotations

import json
from typing import Any

from Crypto.Cipher import AES
from Crypto.Random import get_random_bytes


def build_aad(event_id: str, event_type: str, timestamp: str) -> bytes:
    return f"{event_id}|{event_type}|{timestamp}".encode("utf-8")


def encrypt_payload(key: bytes, plaintext: dict[str, Any], aad: bytes) -> tuple[bytes, bytes, bytes]:
    nonce = get_random_bytes(12)
    cipher = AES.new(key, AES.MODE_GCM, nonce=nonce)
    cipher.update(aad)
    pt = json.dumps(plaintext, sort_keys=True, separators=(",", ":")).encode("utf-8")
    ciphertext, tag = cipher.encrypt_and_digest(pt)
    return nonce, ciphertext, tag


def decrypt_payload(
    key: bytes,
    nonce: bytes,
    ciphertext: bytes,
    tag: bytes,
    aad: bytes,
) -> dict[str, Any]:
    cipher = AES.new(key, AES.MODE_GCM, nonce=nonce)
    cipher.update(aad)
    pt = cipher.decrypt_and_verify(ciphertext, tag)
    return json.loads(pt.decode("utf-8"))


def leaf_hash(event_id: str, ciphertext: bytes, tag: bytes) -> str:
    import hashlib

    h = hashlib.sha256()
    h.update(event_id.encode("utf-8"))
    h.update(ciphertext)
    h.update(tag)
    return h.hexdigest()
