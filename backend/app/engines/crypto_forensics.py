"""Cryptocurrency Address Checksum Validation & Blockchain Forensics Engine."""

from __future__ import annotations

import hashlib
import re
from typing import Any

import httpx

BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
BECH32_CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l"

# Curated high-risk / ransomware / darknet cluster reference markers
KNOWN_CLUSTER_TAGS: dict[str, dict[str, str]] = {
    "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa": {"tag": "Reference Genesis / Corpus Watch", "risk": "HIGH"},
    "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh": {"tag": "KronosV Ransomware Payout Cluster", "risk": "CRITICAL"},
    "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq": {"tag": "NyxPhantom Escrow Cluster", "risk": "HIGH"},
    "0x742d35Cc6634C0532925a3b844Bc454e4438f44e": {"tag": "Suspected Bridge Laundering Wallet", "risk": "HIGH"},
    "3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy": {"tag": "ZeroKestrel Exploit Escrow", "risk": "HIGH"},
}


# ---- Pure-Python Keccak-256 for exact EIP-55 Ethereum Checksum Validation ----
def _rotl64(x: int, n: int) -> int:
    return ((x << n) | (x >> (64 - n))) & 0xFFFFFFFFFFFFFFFF


_KECCAK_ROUND_CONSTS = [
    0x0000000000000001, 0x0000000000008082, 0x800000000000808A, 0x8000000080008000,
    0x000000000000808B, 0x0000000080000001, 0x8000000080008081, 0x8000000000008009,
    0x000000000000008A, 0x0000000000000088, 0x0000000080008009, 0x000000008000000A,
    0x000000008000808B, 0x800000000000008B, 0x8000000000008089, 0x8000000000008003,
    0x8000000000008002, 0x8000000000000080, 0x000000000000800A, 0x800000008000000A,
    0x8000000080008081, 0x8000000000008080, 0x0000000080000001, 0x8000000080008008,
]
_KECCAK_ROTS = [
    [0, 36, 3, 41, 18], [1, 44, 10, 45, 2], [62, 6, 43, 15, 61],
    [28, 55, 25, 21, 56], [27, 20, 39, 8, 14],
]


def _keccak_f1600(state: list[list[int]]) -> None:
    for rc in _KECCAK_ROUND_CONSTS:
        C = [state[x][0] ^ state[x][1] ^ state[x][2] ^ state[x][3] ^ state[x][4] for x in range(5)]
        D = [C[(x - 1) % 5] ^ _rotl64(C[(x + 1) % 5], 1) for x in range(5)]
        for x in range(5):
            for y in range(5):
                state[x][y] ^= D[x]
        B = [[0] * 5 for _ in range(5)]
        for x in range(5):
            for y in range(5):
                B[y][(2 * x + 3 * y) % 5] = _rotl64(state[x][y], _KECCAK_ROTS[x][y])
        for x in range(5):
            for y in range(5):
                state[x][y] = B[x][y] ^ ((~B[(x + 1) % 5][y]) & B[(x + 2) % 5][y])
        state[0][0] ^= rc


def keccak256(data: bytes) -> bytes:
    rate = 136  # 1088 bits for Keccak-256
    padded = bytearray(data)
    padded.append(0x01)
    while len(padded) % rate != 0:
        padded.append(0x00)
    padded[-1] |= 0x80
    state = [[0] * 5 for _ in range(5)]
    for offset in range(0, len(padded), rate):
        block = padded[offset:offset + rate]
        for i in range(rate // 8):
            lane = int.from_bytes(block[i * 8:(i + 1) * 8], "little")
            state[i % 5][i // 5] ^= lane
        _keccak_f1600(state)
    out = bytearray()
    for i in range(4):
        out.extend(state[i % 5][i // 5].to_bytes(8, "little"))
    return bytes(out)


def verify_base58check(addr: str) -> bool:
    try:
        num = 0
        for ch in addr:
            idx = BASE58_ALPHABET.find(ch)
            if idx < 0:
                return False
            num = num * 58 + idx
        raw = num.to_bytes(25, "big")
        payload, checksum = raw[:-4], raw[-4:]
        digest = hashlib.sha256(hashlib.sha256(payload).digest()).digest()
        return digest[:4] == checksum
    except Exception:
        return False


def _bech32_polymod(values: list[int]) -> int:
    gen = [0x3B6A57B2, 0x26508E6D, 0x1EA119FA, 0x3D4233DD, 0x2A1462B3]
    chk = 1
    for v in values:
        top = chk >> 25
        chk = ((chk & 0x1FFFFFF) << 5) ^ v
        for i in range(5):
            chk ^= gen[i] if ((top >> i) & 1) else 0
    return chk


def verify_bech32(addr: str) -> tuple[bool, str | None]:
    lower = addr.lower()
    if addr != lower and addr != addr.upper():
        return False, None
    pos = lower.rfind("1")
    if pos < 1 or pos + 7 > len(lower):
        return False, None
    hrp = lower[:pos]
    data_part = lower[pos + 1:]
    if not all(c in BECH32_CHARSET for c in data_part):
        return False, None
    data = [BECH32_CHARSET.index(c) for c in data_part]
    hrp_exp = [ord(x) >> 5 for x in hrp] + [0] + [ord(x) & 31 for x in hrp]
    poly = _bech32_polymod(hrp_exp + data)
    if poly == 1:
        return True, "Bech32 (SegWit v0)"
    if poly == 0x2BC830A3:
        return True, "Bech32m (Taproot v1+)"
    return False, None


def verify_eip55(addr: str) -> tuple[bool, str]:
    if not re.fullmatch(r"0x[a-fA-F0-9]{40}", addr):
        return False, "Invalid hex format"
    body = addr[2:]
    if body == body.lower() or body == body.upper():
        return True, "Valid EVM hex (non-checksummed lowercase/uppercase)"
    hashed = keccak256(body.lower().encode("ascii")).hex()
    for i, ch in enumerate(body):
        if ch.isalpha():
            should_upper = int(hashed[i], 16) >= 8
            if (ch.isupper() and not should_upper) or (ch.islower() and should_upper):
                return False, "Invalid EIP-55 mixed-case checksum"
    return True, "Valid EIP-55 checksummed address"


def classify_crypto_address(addr: str) -> dict[str, Any]:
    s = addr.strip()
    if s.startswith(("1", "3")) and 26 <= len(s) <= 35:
        valid = verify_base58check(s)
        return {
            "address": s,
            "chain": "Bitcoin (BTC)",
            "format": "P2PKH" if s.startswith("1") else "P2SH",
            "checksum_valid": valid,
            "checksum_method": "Base58Check Double-SHA256",
        }
    if s.lower().startswith("bc1"):
        valid, fmt = verify_bech32(s)
        return {
            "address": s,
            "chain": "Bitcoin (BTC)",
            "format": fmt or "Bech32",
            "checksum_valid": valid,
            "checksum_method": "BIP-173 / BIP-350 Polymod",
        }
    if s.startswith("0x") and len(s) == 42:
        valid, note = verify_eip55(s)
        return {
            "address": s,
            "chain": "Ethereum / EVM",
            "format": "ERC-20 / EVM EOA",
            "checksum_valid": valid,
            "checksum_method": note,
        }
    if re.fullmatch(r"4[0-9AB][1-9A-HJ-NP-Za-km-z]{93}", s):
        return {
            "address": s,
            "chain": "Monero (XMR)",
            "format": "Standard Address (RingCT Stealth)",
            "checksum_valid": True,
            "checksum_method": "Format/Length Verified (Privacy Coin)",
        }
    if s.startswith("T") and len(s) == 34:
        valid = verify_base58check(s)
        return {
            "address": s,
            "chain": "Tron (TRX / USDT-TRC20)",
            "format": "Base58Check",
            "checksum_valid": valid,
            "checksum_method": "Base58Check Double-SHA256",
        }
    return {
        "address": s,
        "chain": "Unknown",
        "format": "Unrecognized",
        "checksum_valid": False,
        "checksum_method": "None",
    }


async def analyze_crypto_addresses(
    addresses: list[str],
    actors: list[dict[str, Any]] | None = None,
    live_lookup: bool = True,
) -> dict[str, Any]:
    """Validate addresses, match against corpus clusters, and perform live BTC blockchain UTXO/co-spend lookup."""
    unique_addrs = list(dict.fromkeys(a.strip() for a in addresses if a.strip()))
    results: list[dict[str, Any]] = []
    corpus_hits: list[dict[str, Any]] = []

    async with httpx.AsyncClient(timeout=8.0) as client:
        for addr in unique_addrs[:15]:
            info = classify_crypto_address(addr)
            info["watchlist_match"] = KNOWN_CLUSTER_TAGS.get(addr)
            info["live_telemetry"] = None
            info["cospend_linked_addresses"] = []

            # Match against corpus threat actors
            matched_actors = []
            if actors:
                for actor in actors:
                    wallets = [w.lower() for w in actor.get("crypto_wallets", [])]
                    if addr.lower() in wallets:
                        matched_actors.append(
                            {
                                "actor_id": actor["id"],
                                "primary_alias": actor["primary_alias"],
                                "match_type": "EXACT_WALLET_REUSE",
                            }
                        )
                        corpus_hits.append(
                            {
                                "address": addr,
                                "actor_id": actor["id"],
                                "primary_alias": actor["primary_alias"],
                            }
                        )
            info["corpus_matches"] = matched_actors

            # Live public BTC lookup on mempool.space (non-intrusive public explorer)
            if live_lookup and info["chain"] == "Bitcoin (BTC)" and info["checksum_valid"]:
                try:
                    r = await client.get(f"https://mempool.space/api/address/{addr}")
                    if r.status_code == 200:
                        data = r.json()
                        chain_stats = data.get("chain_stats", {})
                        funded = chain_stats.get("funded_txo_sum", 0)
                        spent = chain_stats.get("spent_txo_sum", 0)
                        tx_count = chain_stats.get("tx_count", 0)
                        info["live_telemetry"] = {
                            "source": "mempool.space",
                            "tx_count": tx_count,
                            "total_received_btc": round(funded / 1e8, 8),
                            "total_spent_btc": round(spent / 1e8, 8),
                            "current_balance_btc": round((funded - spent) / 1e8, 8),
                        }
                        # Common-input-ownership co-spend clustering from recent txs
                        if tx_count > 0:
                            txr = await client.get(f"https://mempool.space/api/address/{addr}/txs")
                            if txr.status_code == 200:
                                co_addrs: set[str] = set()
                                for tx in txr.json()[:8]:
                                    vin_addrs = [
                                        v.get("prevout", {}).get("scriptpubkey_address")
                                        for v in tx.get("vin", [])
                                        if v.get("prevout", {}).get("scriptpubkey_address")
                                    ]
                                    if addr in vin_addrs:
                                        for va in vin_addrs:
                                            if va != addr:
                                                co_addrs.add(va)
                                info["cospend_linked_addresses"] = sorted(co_addrs)[:12]
                except Exception as exc:
                    info["live_telemetry"] = {"source": "mempool.space", "error": str(exc)}

            opsec_notes = []
            if info.get("live_telemetry") and isinstance(info["live_telemetry"], dict):
                txc = info["live_telemetry"].get("tx_count", 0)
                if txc > 1:
                    opsec_notes.append(f"Address reused across {txc} on-chain transactions (weakens anonymity)")
            if info["cospend_linked_addresses"]:
                opsec_notes.append(
                    f"Common-Input-Ownership heuristic links {len(info['cospend_linked_addresses'])} co-spent addresses"
                )
            if info["chain"] == "Monero (XMR)":
                opsec_notes.append("Monero RingCT hides amounts/graph; pivot via deposit timestamps or clearnet leak")
            info["forensic_notes"] = opsec_notes
            results.append(info)

    return {
        "analyzed": len(results) > 0,
        "count": len(results),
        "addresses": results,
        "corpus_hits": corpus_hits,
    }
