"""PGP RFC-4880 Key Parser, Email Header Forensics, and File/EXIF Metadata Engine."""

from __future__ import annotations

import base64
import email
import hashlib
import io
import math
import re
from datetime import datetime, timezone
from email import policy
from typing import Any

import numpy as np
from PIL import ExifTags, Image

from .web_osint import extract_iocs_from_text

PGP_ALGO_NAMES = {
    1: "RSA (Encrypt or Sign)",
    2: "RSA Encrypt-Only",
    3: "RSA Sign-Only",
    16: "ElGamal",
    17: "DSA",
    18: "ECDH",
    19: "ECDSA",
    22: "EdDSA (Ed25519)",
}


def parse_pgp_block(raw_pgp: str, actors: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    """Parse ASCII-armored PGP public key or signed message to extract key metadata, UIDs, and creation time."""
    text = raw_pgp.strip()
    if not text:
        return {"analyzed": False}

    # Check if cleartext signed message
    is_clearsigned = "BEGIN PGP SIGNED MESSAGE" in text
    block_match = re.search(
        r"-----BEGIN PGP PUBLIC KEY BLOCK-----(.*?)-----END PGP PUBLIC KEY BLOCK-----",
        text,
        re.DOTALL,
    )
    sig_match = re.search(
        r"-----BEGIN PGP SIGNATURE-----(.*?)-----END PGP SIGNATURE-----",
        text,
        re.DOTALL,
    )

    result: dict[str, Any] = {
        "analyzed": True,
        "type": "PUBLIC_KEY" if block_match else ("SIGNED_MESSAGE" if is_clearsigned or sig_match else "PGP_FRAGMENT"),
        "user_ids": [],
        "creation_time_utc": None,
        "algorithm": None,
        "key_id_hex": None,
        "fingerprint_v4": None,
        "comment_headers": [],
        "corpus_matches": [],
    }

    # Extract armor headers (Version, Comment, Hash)
    for line in text.splitlines():
        if line.startswith(("Comment:", "Version:", "Hash:")):
            result["comment_headers"].append(line.strip())

    target_b64_block = block_match.group(1) if block_match else (sig_match.group(1) if sig_match else "")
    if target_b64_block:
        # Strip armor headers and CRC24 checksum (=xxxx)
        b64_lines = []
        in_body = False
        for line in target_b64_block.splitlines():
            s = line.strip()
            if not in_body:
                if s == "":
                    in_body = True
                continue
            if s.startswith("="):
                break
            if s:
                b64_lines.append(s)
        if not b64_lines:
            # Fallback if no blank line after BEGIN
            b64_lines = [
                l.strip()
                for l in target_b64_block.splitlines()
                if l.strip() and ":" not in l and not l.strip().startswith("=")
            ]
        try:
            raw_bytes = base64.b64decode("".join(b64_lines))
            _decode_rfc4880_packets(raw_bytes, result)
        except Exception as exc:
            result["decode_warning"] = str(exc)

    # Also sweep raw text for explicit 40-char hex PGP fingerprints
    iocs = extract_iocs_from_text(text)
    explicit_fps = iocs.get("pgp_fingerprints", [])
    if result["fingerprint_v4"]:
        explicit_fps = sorted(set([result["fingerprint_v4"]] + explicit_fps))
    result["fingerprints_detected"] = explicit_fps

    if actors:
        for actor in actors:
            afp = (actor.get("pgp_fingerprint") or "").upper()
            if afp and any(afp == fp or afp.endswith(fp[-16:]) for fp in explicit_fps):
                result["corpus_matches"].append(
                    {
                        "actor_id": actor["id"],
                        "primary_alias": actor["primary_alias"],
                        "matched_fingerprint": afp,
                    }
                )
            for uid in result["user_ids"]:
                for em in actor.get("emails", []):
                    if em.lower() in uid.lower():
                        result["corpus_matches"].append(
                            {
                                "actor_id": actor["id"],
                                "primary_alias": actor["primary_alias"],
                                "matched_email_uid": uid,
                            }
                        )

    return result


def _decode_rfc4880_packets(data: bytes, result: dict[str, Any]) -> None:
    """Minimal RFC 4880 packet walker for Public-Key (tag 6) and User ID (tag 13) packets."""
    idx = 0
    n = len(data)
    while idx < n:
        ptag = data[idx]
        idx += 1
        if not (ptag & 0x80):
            break
        if ptag & 0x40:
            # New packet format
            tag = ptag & 0x3F
            if idx >= n:
                break
            first = data[idx]
            idx += 1
            if first < 192:
                plen = first
            elif first < 224:
                if idx >= n:
                    break
                plen = ((first - 192) << 8) + data[idx] + 192
                idx += 1
            elif first == 255:
                if idx + 4 > n:
                    break
                plen = int.from_bytes(data[idx:idx + 4], "big")
                idx += 4
            else:
                break
        else:
            # Old packet format
            tag = (ptag >> 2) & 0x0F
            ltype = ptag & 0x03
            if ltype == 0:
                if idx >= n:
                    break
                plen = data[idx]
                idx += 1
            elif ltype == 1:
                if idx + 2 > n:
                    break
                plen = int.from_bytes(data[idx:idx + 2], "big")
                idx += 2
            elif ltype == 2:
                if idx + 4 > n:
                    break
                plen = int.from_bytes(data[idx:idx + 4], "big")
                idx += 4
            else:
                plen = n - idx

        body = data[idx:idx + plen]
        idx += plen
        if len(body) < 1:
            continue

        if tag == 6 and len(body) >= 6:  # Public-Key Packet
            version = body[0]
            if version == 4:
                ts = int.from_bytes(body[1:5], "big")
                algo = body[5]
                result["creation_time_utc"] = datetime.fromtimestamp(ts, tz=timezone.utc).isoformat()
                result["algorithm"] = PGP_ALGO_NAMES.get(algo, f"Algo-{algo}")
                # V4 fingerprint: SHA-1 of 0x99 || 2-byte len || packet body
                fp_input = b"\x99" + len(body).to_bytes(2, "big") + body
                fp = hashlib.sha1(fp_input).hexdigest().upper()
                result["fingerprint_v4"] = fp
                result["key_id_hex"] = fp[-16:]
        elif tag == 13:  # User ID Packet
            uid = body.decode("utf-8", errors="replace").strip()
            if uid and uid not in result["user_ids"]:
                result["user_ids"].append(uid)


def analyze_email_headers(raw_email: str) -> dict[str, Any]:
    """Parse raw email / .eml headers for originating IPs, timezone offsets, and mailer leaks."""
    text = raw_email.strip()
    if not text:
        return {"analyzed": False}

    msg = email.message_from_string(text, policy=policy.default)
    received_hops = msg.get_all("Received", [])
    originating_ip = msg.get("X-Originating-IP") or msg.get("X-Sender-IP")
    mailer = msg.get("X-Mailer") or msg.get("User-Agent")
    date_hdr = msg.get("Date")
    message_id = msg.get("Message-ID")
    from_hdr = msg.get("From")

    tz_offset = None
    if date_hdr:
        m_tz = re.search(r"([+-]\d{4})\b", date_hdr)
        if m_tz:
            raw_off = m_tz.group(1)
            sign = 1 if raw_off[0] == "+" else -1
            hrs = int(raw_off[1:3])
            mins = int(raw_off[3:5])
            tz_offset = f"UTC{sign * (hrs + mins / 60):+.1f}"

    hop_ips = []
    for hop in received_hops:
        found = re.findall(r"\b(?:\d{1,3}\.){3}\d{1,3}\b", str(hop))
        hop_ips.extend(found)

    leaks = []
    if originating_ip:
        leaks.append(f"Originating client IP leaked in X-Originating-IP: {originating_ip}")
    if tz_offset:
        leaks.append(f"Sender local timezone leaked in Date header: {tz_offset}")
    if mailer:
        leaks.append(f"Client software fingerprint: {mailer}")
    if message_id and "@" in message_id:
        leaks.append(f"Message-ID host leak: {message_id}")

    return {
        "analyzed": True,
        "from": from_hdr,
        "date": date_hdr,
        "timezone_offset_leak": tz_offset,
        "x_originating_ip": originating_ip,
        "mailer": mailer,
        "message_id": message_id,
        "received_hop_ips": list(dict.fromkeys(hop_ips)),
        "leaks": leaks,
    }


def _dms_to_decimal(dms: Any, ref: str) -> float | None:
    try:
        d = float(dms[0])
        m = float(dms[1])
        s = float(dms[2])
        dec = d + m / 60.0 + s / 3600.0
        if ref in ("S", "W"):
            dec = -dec
        return round(dec, 6)
    except Exception:
        return None


def compute_shannon_entropy(data: bytes) -> float:
    """Compute byte-level Shannon entropy (0.0 - 8.0 bits/byte)."""
    if not data:
        return 0.0
    arr = np.frombuffer(data, dtype=np.uint8)
    counts = np.bincount(arr, minlength=256)
    probs = counts[counts > 0] / len(arr)
    return round(float(-np.sum(probs * np.log2(probs))), 3)


def analyze_image_stego_lsb(img: Image.Image) -> dict[str, Any]:
    """Analyze RGB least-significant-bit distribution for potential LSB steganography."""
    rgb = img.convert("RGB")
    # Sample up to 512x512 for speed
    if rgb.width * rgb.height > 512 * 512:
        rgb = rgb.resize((512, 512))
    arr = np.asarray(rgb, dtype=np.uint8)
    lsb = arr & 1
    ones_ratio = float(np.mean(lsb))
    # Pair-of-Values / Chi-square-like balance near 0.5000 on lossless PNG can indicate random encrypted payload embedding
    deviation_from_half = abs(ones_ratio - 0.5)
    # Check sequential LSB byte ASCII printability at start of image
    flat_bits = lsb.reshape(-1)[:2048]
    bytes_packed = np.packbits(flat_bits).tobytes()
    ascii_printable = sum(1 for b in bytes_packed if 32 <= b <= 126) / max(1, len(bytes_packed))
    suspicious = (img.format == "PNG" and deviation_from_half < 0.004) or ascii_printable > 0.72
    return {
        "lsb_ones_ratio": round(ones_ratio, 4),
        "lsb_ascii_density": round(ascii_printable, 3),
        "stego_anomaly_detected": suspicious,
        "assessment": (
            "ELEVATED: Unusually uniform LSB bit-plane / high ASCII density (possible hidden payload)"
            if suspicious
            else "NORMAL: Natural photographic/graphic LSB distribution"
        ),
    }


def analyze_uploaded_file(filename: str, content: bytes) -> dict[str, Any]:
    """Inspect uploaded image/document/text/email artifact for EXIF, GPS, entropy, stego, and IOCs."""
    sha256 = hashlib.sha256(content).hexdigest()
    md5 = hashlib.md5(content).hexdigest()
    entropy = compute_shannon_entropy(content)
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""

    result: dict[str, Any] = {
        "filename": filename,
        "size_bytes": len(content),
        "sha256": sha256,
        "md5": md5,
        "shannon_entropy": entropy,
        "entropy_assessment": (
            "HIGH (>7.2 - Packed/Encrypted/Compressed)"
            if entropy > 7.2
            else "MODERATE"
            if entropy > 4.5
            else "LOW (Plaintext/Structured)"
        ),
        "exif": {},
        "steganography": None,
        "gps_coordinates": None,
        "opsec_leaks": [],
        "extracted_text": "",
        "iocs": {},
        "pgp": None,
        "email": None,
    }

    # Image EXIF & PNG chunk inspection
    if ext in ("jpg", "jpeg", "png", "webp", "tiff"):
        try:
            img = Image.open(io.BytesIO(content))
            result["image_format"] = img.format
            result["dimensions"] = f"{img.width}x{img.height}"
            result["steganography"] = analyze_image_stego_lsb(img)
            if result["steganography"]["stego_anomaly_detected"]:
                result["opsec_leaks"].append(result["steganography"]["assessment"])
            exif_data = img.getexif()
            parsed_exif: dict[str, Any] = {}
            if exif_data:
                for tag_id, val in exif_data.items():
                    tag_name = ExifTags.TAGS.get(tag_id, str(tag_id))
                    if tag_name == "GPSInfo" and isinstance(val, dict):
                        gps_parsed = {ExifTags.GPSTAGS.get(k, str(k)): v for k, v in val.items()}
                        lat = _dms_to_decimal(gps_parsed.get("GPSLatitude"), gps_parsed.get("GPSLatitudeRef", "N"))
                        lon = _dms_to_decimal(gps_parsed.get("GPSLongitude"), gps_parsed.get("GPSLongitudeRef", "E"))
                        if lat is not None and lon is not None:
                            result["gps_coordinates"] = {"latitude": lat, "longitude": lon}
                            result["opsec_leaks"].append(
                                f"CRITICAL: EXIF GPS coordinates leaked ({lat}, {lon})"
                            )
                    else:
                        parsed_exif[str(tag_name)] = str(val)[:200]
            # PNG text chunks
            for k, v in (img.info or {}).items():
                if isinstance(v, (str, int, float)):
                    parsed_exif[f"info:{k}"] = str(v)[:200]
            result["exif"] = parsed_exif
            for sensitive_key in ("Software", "Make", "Model", "Artist", "Copyright", "DateTimeOriginal", "DateTime"):
                if sensitive_key in parsed_exif:
                    result["opsec_leaks"].append(f"EXIF {sensitive_key}: {parsed_exif[sensitive_key]}")
        except Exception as exc:
            result["image_warning"] = str(exc)

    # Extract printable strings / UTF-8 text
    decoded = content.decode("utf-8", errors="ignore")
    printable = " ".join(re.findall(r"[ -~]{4,}", decoded))[:25000]
    result["extracted_text"] = printable[:6000]
    result["iocs"] = extract_iocs_from_text(printable)

    if "BEGIN PGP" in printable:
        result["pgp"] = parse_pgp_block(printable)
    if ext == "eml" or ("Received:" in printable and "From:" in printable):
        result["email"] = analyze_email_headers(decoded)

    return result
