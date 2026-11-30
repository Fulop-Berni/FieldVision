from __future__ import annotations

import hashlib
from dataclasses import dataclass


def _h(left_hex: str, right_hex: str) -> str:
    h = hashlib.sha256()
    h.update(bytes.fromhex(left_hex))
    h.update(bytes.fromhex(right_hex))
    return h.hexdigest()


def merkle_root(leaf_hashes_hex: list[str]) -> str:
    if not leaf_hashes_hex:
        return hashlib.sha256(b"").hexdigest()
    layer = list(leaf_hashes_hex)
    while len(layer) > 1:
        if len(layer) % 2 == 1:
            layer.append(layer[-1])
        layer = [_h(layer[i], layer[i + 1]) for i in range(0, len(layer), 2)]
    return layer[0]


@dataclass
class MerkleProofStep:
    sibling: str
    position: str  # "left" | "right"


def merkle_proof(leaf_hashes_hex: list[str], target_leaf: str) -> list[dict[str, str]]:
    if target_leaf not in leaf_hashes_hex:
        raise ValueError("Leaf not in tree")
    proof: list[dict[str, str]] = []
    index = leaf_hashes_hex.index(target_leaf)
    layer = list(leaf_hashes_hex)
    while len(layer) > 1:
        if len(layer) % 2 == 1:
            layer.append(layer[-1])
        sibling_index = index ^ 1
        sibling = layer[sibling_index]
        position = "right" if index % 2 == 0 else "left"
        proof.append({"sibling": sibling, "position": position})
        index //= 2
        layer = [_h(layer[i], layer[i + 1]) for i in range(0, len(layer), 2)]
    return proof


def verify_merkle_proof(leaf: str, proof: list[dict[str, str]], root: str) -> bool:
    current = leaf
    for step in proof:
        sibling = step["sibling"]
        if step["position"] == "right":
            current = _h(current, sibling)
        else:
            current = _h(sibling, current)
    return current == root
