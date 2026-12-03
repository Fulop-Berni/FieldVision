# Kripto napló — screenshotok a prezentációhoz

A `ledger.pptx` **Demó narratíva** és **/ledger** diái ezekre a fájlokra hivatkoznak. Tedd ide a PNG-ket (név szerint):

| Fájl | Tartalom |
|------|----------|
| `01-login-ledger.png` | Bejelentkezés után `/ledger` — *Munkamenet aktív* |
| `02-operation-or-map.png` | Új művelet vagy térkép mentés |
| `03-ledger-new-row.png` | Új sor, AEAD OK, hash |
| `04-verify-ok.png` | *Lánc érvényes* gomb után |
| `05-merkle-proof.png` | Merkle proof egy konkrét `event_id`-re |
| `06-attack-terminal.png` | `attack_*.py` kimenet + verify hiba |
| `07-chain-json-snippet.png` | `chain.json` szerkezet (PII nélkül) |

**Diák sorrendje** (`ledger.pptx`, 15 dia): 1–4 bevezetés + adatfolyam, 5–6 építőelemek + AEAD (eredeti dizájn), 7–15 szöveges (Merkle, kulcs, UI, demó-képek, kurzus, fenyegetés, FieldVision, chain.json, támadások). A 7–15 diák LIGHT sablon — ha van régi `.pptx.bak` a grafikus Merkle/kulcs/UI diákkal, másold be a képeket és cseréld ki.

Frissítés: `python scripts/edit_ledger_pptx.py` (`.pptx-venv` + `python-pptx`).