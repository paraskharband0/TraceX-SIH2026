"""Comprehensive test suite for all 7 ShadowTrace forensic and ML engines."""

from __future__ import annotations

import asyncio
import base64
import io
import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.database import init_db, list_actors
from app.engines.alias_correlator import correlate_alias, jaro_winkler, soundex
from app.engines.artifact_forensics import (
    analyze_email_headers,
    analyze_uploaded_file,
    parse_pgp_block,
)
from app.engines.attribution_graph import build_graph_analytics, fuse_attribution_signals
from app.engines.crypto_forensics import (
    classify_crypto_address,
    verify_base58check,
    verify_bech32,
    verify_eip55,
)
from app.engines.stylometry import attribute_text_to_actors, compare_two_texts
from app.engines.temporal import analyze_temporal_pattern
from app.engines.web_osint import (
    analyze_html_document,
    compute_shodan_favicon_hash,
    extract_iocs_from_text,
)
from app.main import app


@pytest.fixture(scope="module", autouse=True)
def setup_db():
    init_db()


def test_crypto_checksum_engines():
    # Real Base58Check BTC address
    assert verify_base58check("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa") is True
    assert verify_base58check("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNb") is False

    # Real Bech32 SegWit address
    ok, fmt = verify_bech32("bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh")
    assert ok is True
    assert "Bech32" in (fmt or "")

    # Real EIP-55 Ethereum checksummed address (Vitalik's public address)
    eth_ok, _ = verify_eip55("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045")
    assert eth_ok is True
    # Tampered checksum casing
    eth_bad, _ = verify_eip55("0xd8da6BF26964aF9D7eEd9e03E53415D37aA96045")
    assert eth_bad is False

    xmr = classify_crypto_address("4" + "A" * 94)
    assert xmr["chain"] == "Monero (XMR)"


def test_stylometry_ml_attribution_and_pairwise():
    actors = list_actors()
    # Query strongly matching ZeroKestrel South Asian markers & vocabulary
    res = attribute_text_to_actors(
        "Kindly verify the attached PoC for pre-auth SSRF exploit. Actually it is working 100 percent fine, ping me once you test it out, no timepass please.",
        actors,
    )
    assert res["analyzed"] is True
    assert res["candidates"][0]["actor_id"] == "actor_zero_kestrel"

    # Pairwise verification: same-author samples should score higher than different-author samples
    same_pair = compare_two_texts(
        "Fresh corporate VPN and Citrix access available for EU fintech organisation. Realised early during recon that MFA was bypassed via legacy OWA endpoint, please check the JSON structure and ping me, cheers.",
        "Selling clean stealer logs for EU fintech organisation. Checked behaviour against enterprise Okta tenants and realised the reverse proxy kit works cleanly on mobile SSO flows, please inspect and ping me, cheers.",
    )
    diff_pair = compare_two_texts(
        "Fresh corporate VPN and Citrix access available for EU fintech organisation. Realised early during recon that MFA was bypassed, cheers.",
        "All your corporate network backups have been encrypted -- do not try third-party recovery software or headers will be damaged.",
    )
    assert same_pair["compared"] is True
    assert diff_pair["compared"] is True
    assert same_pair["overall_similarity_score"] > diff_pair["overall_similarity_score"]
    assert same_pair["overall_similarity_score"] >= 45.0


def test_temporal_timezone_inference():
    actors = list_actors()
    # IST / South Asia working hours: 05:00 - 17:00 UTC (10:30 - 22:30 IST)
    ts = [
        "2026-12-10T05:15:00Z",
        "2026-12-10T07:30:00Z",
        "2026-12-10T09:45:00Z",
        "2026-12-10T12:10:00Z",
        "2026-12-10T15:20:00Z",
        "2026-12-10T17:00:00Z",
    ]
    res = analyze_temporal_pattern(ts, actors=actors)
    assert res["analyzed"] is True
    top_offsets = [tz["utc_offset"] for tz in res["top_timezones"][:2]]
    assert any(3.0 <= off <= 8.0 for off in top_offsets)
    assert res["actor_matches"][0]["actor_id"] in ("actor_zero_kestrel", "actor_kronos_v", "actor_silkworm_apt")


def test_web_html_ioc_and_favicon_hash():
    fav_hash = compute_shodan_favicon_hash(b"dummy-favicon-ico-bytes")
    assert isinstance(fav_hash, int)

    html = """
    <html>
      <head><title>Mirror</title><meta name="author" content="kr0n0s_dev"></head>
      <!-- built by vasiliev -->
      <body>
        Send BTC to bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh or email kr0n0s_dev@proton.me
        <script>gtag('config', 'UA-48291044-2');</script>
      </body>
    </html>
    """
    parsed = analyze_html_document(html, "http://testmirror.onion")
    assert "UA-48291044-2" in parsed["iocs"]["analytics_ids"]
    assert "kr0n0s_dev@proton.me" in parsed["iocs"]["emails"]
    assert "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh" in parsed["iocs"]["crypto_addresses"]
    assert len(parsed["html_comments"]) == 1


def test_pgp_email_and_image_exif_forensics():
    # Minimal valid RFC-4880 Public Key packet (tag 6, v4, ts=1700000000, RSA=1, dummy modulus) + User ID packet (tag 13)
    pk_body = bytes([4]) + (1700000000).to_bytes(4, "big") + bytes([1, 0, 8, 0xFF])
    pk_pkt = bytes([0x80 | (6 << 2) | 0, len(pk_body)]) + pk_body
    uid_bytes = b"Kronos Dev <kr0n0s_dev@proton.me>"
    uid_pkt = bytes([0x80 | (13 << 2) | 0, len(uid_bytes)]) + uid_bytes
    b64 = base64.encodebytes(pk_pkt + uid_pkt).decode("ascii")
    armor = f"-----BEGIN PGP PUBLIC KEY BLOCK-----\n\n{b64}=ABCD\n-----END PGP PUBLIC KEY BLOCK-----"

    actors = list_actors()
    pgp_res = parse_pgp_block(armor, actors=actors)
    assert pgp_res["analyzed"] is True
    assert pgp_res["algorithm"] == "RSA (Encrypt or Sign)"
    assert "Kronos Dev <kr0n0s_dev@proton.me>" in pgp_res["user_ids"]
    assert len(pgp_res["corpus_matches"]) >= 1

    # Email header test
    raw_eml = (
        "From: actor@example.com\n"
        "Date: Thu, 10 Dec 2026 14:20:00 +0300\n"
        "X-Originating-IP: [185.220.101.45]\n"
        "X-Mailer: Thunderbird 115.0\n\nHello"
    )
    em_res = analyze_email_headers(raw_eml)
    assert em_res["timezone_offset_leak"] == "UTC+3.0"
    assert "185.220.101.45" in (em_res["x_originating_ip"] or "")

    # Image EXIF test
    img = Image.new("RGB", (32, 32), color=(10, 20, 30))
    exif = img.getexif()
    exif[0x0131] = "Adobe Photoshop 25.0"  # Software tag
    buf = io.BytesIO()
    img.save(buf, format="JPEG", exif=exif)
    file_res = analyze_uploaded_file("leak.jpg", buf.getvalue())
    assert file_res["exif"].get("Software") == "Adobe Photoshop 25.0"
    assert file_res["shannon_entropy"] > 0
    assert file_res["steganography"] is not None
    assert any("Software" in leak for leak in file_res["opsec_leaks"])


def test_alias_correlation_and_fusion():
    actors = list_actors()
    assert jaro_winkler("kronos", "kronos_v") > 0.85
    assert soundex("kestrel") == soundex("kestrell")

    al_res = asyncio.run(correlate_alias("kr0n0s_dev99", actors=actors, live_osint_lookup=False))
    assert al_res["matches"][0]["actor_id"] == "actor_kronos_v"


def test_fastapi_end_to_end_pipeline():
    with TestClient(app) as client:
        h = client.get("/api/health")
        assert h.status_code == 200
        assert len(h.json()["engines"]) == 8

        resp = client.post(
            "/api/investigate",
            json={
                "title": "Pytest E2E Kronos Attribution",
                "raw_html_or_text": (
                    "All your corporate network backups have been encrypted using ChaCha20. "
                    "Do not recover with third-party software -- send payment to bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh "
                    "or email kr0n0s_dev@proton.me. <!-- UA-48291044-2 -->"
                ),
                "alias": "kr0n0s_ops",
                "crypto_addresses": ["bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh"],
                "timestamps": ["2026-12-10T09:00:00Z", "2026-12-10T12:00:00Z", "2026-12-10T16:00:00Z"],
                "live_blockchain_lookup": False,
                "live_osint_lookup": False,
            },
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["top_candidate_id"] == "actor_kronos_v"
        assert data["attribution_score"] >= 75.0

        exp = client.get(f"/api/investigations/{data['id']}/export")
        assert exp.status_code == 200
        assert "TRACEX FORENSIC ATTRIBUTION DOSSIER" in exp.text

        sweep = client.post(
            "/api/engines/ioc-sweep",
            json={"text": "Wallet bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh and email admin@example.com"},
        )
        assert sweep.status_code == 200
        assert sweep.json()["total_indicators"] >= 2

        g = client.get("/api/graph")
        assert g.status_code == 200
        assert g.json()["stats"]["total_nodes"] > 5

        # Delete the test investigation and confirm cleanup
        del_resp = client.delete(f"/api/investigations/{data['id']}")
        assert del_resp.status_code == 200
        assert del_resp.json()["deleted"] is True
        assert client.get(f"/api/investigations/{data['id']}").status_code == 404
        g_after = client.get("/api/graph").json()
        assert all(n["id"] != f"case:{data['id']}" for n in g_after["nodes"])


def test_per_device_workspace_isolation():
    with TestClient(app) as client:
        dev_a = {"X-TraceX-Workspace": "dev_device_alpha_01"}
        dev_b = {"X-TraceX-Workspace": "dev_device_beta_02"}

        # Device A runs an investigation
        ra = client.post(
            "/api/investigate",
            headers=dev_a,
            json={
                "title": "Device A Secret Case",
                "alias": "alpha_only_alias",
                "live_blockchain_lookup": False,
                "live_osint_lookup": False,
            },
        )
        assert ra.status_code == 200
        inv_a_id = ra.json()["id"]

        # Device A sees its case; Device B sees ZERO of Device A's cases
        list_a = client.get("/api/investigations", headers=dev_a).json()
        list_b = client.get("/api/investigations", headers=dev_b).json()
        assert any(i["id"] == inv_a_id for i in list_a)
        assert all(i["id"] != inv_a_id for i in list_b)

        # Device B cannot read, export, or delete Device A's investigation
        assert client.get(f"/api/investigations/{inv_a_id}", headers=dev_b).status_code == 404
        assert client.delete(f"/api/investigations/{inv_a_id}", headers=dev_b).status_code == 404

        # Device B's graph does not contain Device A's case or alias node
        g_a = client.get("/api/graph", headers=dev_a).json()
        g_b = client.get("/api/graph", headers=dev_b).json()
        assert any(n["id"] == f"case:{inv_a_id}" for n in g_a["nodes"])
        assert all(n["id"] != f"case:{inv_a_id}" for n in g_b["nodes"])

        # Cleanup Device A test case
        assert client.delete(f"/api/investigations/{inv_a_id}", headers=dev_a).status_code == 200


def test_computer_vision_forensics_engine():
    from app.engines.vision_forensics import (
        analyze_image_cv,
        compare_images_cv,
        generate_synthetic_demo_sample,
    )

    name_t, bytes_t, _ = generate_synthetic_demo_sample("tampered")
    res = analyze_image_cv(name_t, bytes_t)
    assert res["analyzed"] is True
    assert len(res["perceptual_hashes"]["phash"]) == 16
    assert len(res["sobel_hog"]["hog_12bin"]) == 12
    assert res["ela"]["heatmap_png"].startswith("data:image/png;base64,")
    assert res["sobel_hog"]["edge_map_png"].startswith("data:image/png;base64,")
    assert res["fft_noise"]["fft_spectrum_png"].startswith("data:image/png;base64,")
    assert res["ela"]["tamper_probability"] > 15.0

    name_c, bytes_a, bytes_b = generate_synthetic_demo_sample("clone_pair")
    assert bytes_b is not None
    cmp_res = compare_images_cv(name_c, bytes_a, "variant.jpg", bytes_b)
    assert cmp_res["composite_similarity"] >= 65.0
    assert cmp_res["metrics"]["phash_similarity"] >= 75.0
    assert cmp_res["structural_diff_png"].startswith("data:image/png;base64,")

    with TestClient(app) as client:
        r_demo = client.post("/api/engines/vision-demo/tampered")
        assert r_demo.status_code == 200
        assert r_demo.json()["mode"] == "single"
        assert r_demo.json()["vision"]["ela"]["tamper_probability"] > 0

        r_up = client.post(
            "/api/engines/vision-analyze",
            files={"file": ("probe.jpg", bytes_t, "image/jpeg")},
        )
        assert r_up.status_code == 200
        assert r_up.json()["vision"]["dimensions"] == "420x260"

        r_cmp = client.post(
            "/api/engines/vision-compare",
            files={
                "file_a": ("a.jpg", bytes_a, "image/jpeg"),
                "file_b": ("b.jpg", bytes_b, "image/jpeg"),
            },
        )
        assert r_cmp.status_code == 200
        assert r_cmp.json()["composite_similarity"] >= 65.0
