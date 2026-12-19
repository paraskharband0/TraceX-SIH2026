"""FastAPI entrypoint and multi-modal Dark Web De-anonymization orchestration."""

from __future__ import annotations

import re
import socket
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import Depends, FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from fastapi.staticfiles import StaticFiles

from .database import (
    clear_investigations,
    create_actor,
    delete_investigation,
    get_actor,
    get_investigation,
    init_db,
    list_actors,
    list_investigations,
    save_investigation,
    utc_now_iso,
)
from .engines.alias_correlator import correlate_alias
from .engines.artifact_forensics import (
    analyze_email_headers,
    analyze_uploaded_file,
    parse_pgp_block,
)
from .engines.attribution_graph import (
    build_graph_analytics,
    fuse_attribution_signals,
    generate_markdown_dossier,
    persist_investigation_to_graph,
)
from .engines.crypto_forensics import analyze_crypto_addresses
from .engines.stylometry import attribute_text_to_actors, compare_two_texts
from .engines.temporal import analyze_temporal_pattern
from .engines.vision_forensics import (
    analyze_image_cv,
    compare_images_cv,
    generate_synthetic_demo_sample,
)
from .engines.web_osint import (
    analyze_html_document,
    extract_iocs_from_text,
    scan_website,
)
from .models import (
    AliasAnalyzeRequest,
    CompareSitesRequest,
    CreateActorRequest,
    CryptoAnalyzeRequest,
    FullInvestigationRequest,
    IocSweepRequest,
    StylometryCompareRequest,
    TemporalAnalyzeRequest,
    WebScanRequest,
)


def _check_tor_socks() -> bool:
    try:
        with socket.create_connection(("127.0.0.1", 9050), timeout=0.4):
            return True
    except OSError:
        return False


def get_workspace_id(request: Request) -> str:
    """Resolve per-device workspace isolation ID from header or query param."""
    raw = (
        request.headers.get("X-TraceX-Workspace")
        or request.query_params.get("workspace_id")
        or "default"
    ).strip()
    cleaned = re.sub(r"[^a-zA-Z0-9_-]", "", raw)[:64]
    if len(cleaned) < 4 or cleaned.lower() == "global":
        return "default"
    return cleaned


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="TraceX // Dark Web Threat Actor De-anonymization API",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check(workspace_id: str = Depends(get_workspace_id)) -> dict[str, Any]:
    actors = list_actors(workspace_id)
    invs = list_investigations(workspace_id)
    graph = build_graph_analytics(workspace_id)
    tor_ready = _check_tor_socks()
    return {
        "status": "operational",
        "workspace_id": workspace_id,
        "tor_socks5_active": tor_ready,
        "corpus_actors": len(actors),
        "saved_investigations": len(invs),
        "graph_stats": graph["stats"],
        "engines": [
            {"id": "web_osint", "name": "Web / TLS / DNS / RDAP / CT Logs", "status": "READY"},
            {"id": "stylometry", "name": "ML Stylometry & Burrows' Delta", "status": "READY"},
            {"id": "temporal", "name": "Circadian Timezone & Automation", "status": "READY"},
            {"id": "crypto", "name": "Crypto Checksum & Co-Spend Forensics", "status": "READY"},
            {"id": "artifact", "name": "PGP RFC-4880, EXIF, Entropy & Stego", "status": "READY"},
            {"id": "alias", "name": "Alias Mutation & Live OSINT Correlator", "status": "READY"},
            {"id": "graph", "name": "Multi-Modal Fusion & NetworkX Graph", "status": "READY"},
            {"id": "vision", "name": "Computer Vision Forensics (ELA / DCT pHash / FFT / Sobel)", "status": "READY"},
        ],
    }


@app.get("/api/presets")
def get_investigation_presets() -> list[dict[str, Any]]:
    """Curated forensic investigation scenarios + live clearnet website benchmark."""
    return [
        {
            "id": "preset_kronos_extortion",
            "name": "Case #01: Ransomware Leak Portal & Extortion Note",
            "description": "Correlates an extortion note, leaked BTC payout wallet, HTML mirror dump with analytics tracker, and Moscow working hours.",
            "payload": {
                "title": "Kronos Mirror Portal Leak Attribution",
                "raw_html_or_text": (
                    "All your corporate network backups have been encrypted using ChaCha20 and RSA-4096. "
                    "Do not try to recover files with third-party software -- it will damage headers permanently. "
                    "Check our Tor mirror and send 4.5 BTC to bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh within 72 hours. "
                    "Contact admin via kr0n0s_dev@proton.me or tracker UA-48291044-2."
                ),
                "alias": "kr0n0s_ops",
                "crypto_addresses": ["bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh"],
                "timestamps": [
                    "2026-12-10T08:14:00Z", "2026-12-10T11:42:00Z", "2026-12-10T15:09:00Z",
                    "2026-12-11T09:30:00Z", "2026-12-11T14:22:00Z", "2026-12-11T18:55:00Z",
                ],
                "live_blockchain_lookup": True,
                "live_osint_lookup": False,
            },
        },
        {
            "id": "preset_kestrel_exploit",
            "name": "Case #02: Zero-Day Broker & South Asian Dialect Leak",
            "description": "Tests ML stylometry, alias mutation, and UTC+5:30 circadian timezone inference.",
            "payload": {
                "title": "Zero-Day Broker Attribution (z3r0kestrel_dev)",
                "raw_html_or_text": (
                    "Kindly verify the attached PoC for pre-auth SSRF exploit module. "
                    "Actually it is working 100 percent fine on latest appliance firmware! "
                    "Ping me once you test it out on your staging lab, no timepass please. "
                    "Escrow wallet: 3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy"
                ),
                "alias": "z3r0kestrel_dev",
                "crypto_addresses": ["3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy"],
                "timestamps": [
                    "2026-12-12T05:10:00Z", "2026-12-12T07:45:00Z", "2026-12-12T10:15:00Z",
                    "2026-12-12T13:30:00Z", "2026-12-12T16:40:00Z",
                ],
                "live_blockchain_lookup": True,
                "live_osint_lookup": False,
            },
        },
        {
            "id": "preset_live_website",
            "name": "Case #03: Live Real Website OSINT Scan (python.org)",
            "description": "Runs real live HTTPS/TLS/DNS/Header/Favicon MMH3/HTML/Stylometry analysis on a real public website.",
            "payload": {
                "title": "Live Infrastructure & OSINT Recon: python.org",
                "target_url": "https://www.python.org",
                "live_blockchain_lookup": False,
                "live_osint_lookup": False,
            },
        },
    ]


@app.post("/api/investigate")
async def run_full_investigation(
    req: FullInvestigationRequest,
    workspace_id: str = Depends(get_workspace_id),
) -> dict[str, Any]:
    """Run all applicable forensic & ML engines and fuse into an attribution dossier."""
    actors = list_actors(workspace_id)
    inv_id = f"inv_{uuid.uuid4().hex[:10]}"

    web_result: dict[str, Any] | None = None
    extracted_text_chunks: list[str] = []
    discovered_crypto = list(req.crypto_addresses)
    discovered_emails: list[str] = []
    discovered_timestamps = list(req.timestamps)
    inferred_alias = req.alias

    # 1. Web / URL OSINT scan
    if req.target_url and req.target_url.strip():
        web_result = await scan_website(req.target_url.strip(), use_tor_proxy=req.use_tor_proxy)
        html_a = web_result.get("html_analysis") or {}
        if html_a.get("visible_text"):
            extracted_text_chunks.append(html_a["visible_text"])
        iocs = html_a.get("iocs") or {}
        discovered_crypto.extend(iocs.get("crypto_addresses", []))
        discovered_emails.extend(iocs.get("emails", []))
        if not inferred_alias:
            if html_a.get("author"):
                inferred_alias = html_a["author"]
            elif iocs.get("telegram_handles"):
                inferred_alias = iocs["telegram_handles"][0]
            elif iocs.get("github_handles"):
                inferred_alias = iocs["github_handles"][0]
        hdr_date = ((web_result.get("http") or {}).get("headers") or {}).get("date")
        if hdr_date:
            discovered_timestamps.append(hdr_date)

    # 2. Raw HTML or text artifact
    raw_input = (req.raw_html_or_text or "").strip()
    if raw_input:
        if "<html" in raw_input.lower() or "<div" in raw_input.lower() or "<script" in raw_input.lower():
            raw_html_res = analyze_html_document(raw_input, "pasted://html-artifact")
            if web_result is None:
                web_result = {
                    "target_url": "pasted://html-artifact",
                    "hostname": "pasted-html-artifact",
                    "is_onion": False,
                    "http": {"reachable": True, "headers": {}},
                    "tls": {"available": False},
                    "dns": {"available": False},
                    "favicon": {"available": False},
                    "html_analysis": raw_html_res,
                    "opsec_findings": [],
                    "opsec_exposure_score": 0,
                }
            if raw_html_res.get("visible_text"):
                extracted_text_chunks.append(raw_html_res["visible_text"])
            iocs = raw_html_res.get("iocs", {})
        else:
            extracted_text_chunks.append(raw_input)
            iocs = extract_iocs_from_text(raw_input)

        discovered_crypto.extend(iocs.get("crypto_addresses", []))
        discovered_emails.extend(iocs.get("emails", []))

    # 3. Email header forensics
    email_result = None
    if req.email_headers_or_raw and req.email_headers_or_raw.strip():
        email_result = analyze_email_headers(req.email_headers_or_raw)
        if email_result.get("date"):
            discovered_timestamps.append(email_result["date"])
        em_iocs = extract_iocs_from_text(req.email_headers_or_raw)
        discovered_emails.extend(em_iocs.get("emails", []))

    # 4. PGP forensics
    pgp_source = req.pgp_key_or_block or ""
    if not pgp_source and "BEGIN PGP" in raw_input:
        pgp_source = raw_input
    pgp_result = parse_pgp_block(pgp_source, actors=actors) if pgp_source.strip() else None

    # 5. ML Stylometry
    combined_text = "\n".join(extracted_text_chunks).strip()
    stylometry_result = attribute_text_to_actors(combined_text, actors) if combined_text else None

    # 6. Temporal / Circadian Engine
    temporal_result = analyze_temporal_pattern(discovered_timestamps, actors=actors) if discovered_timestamps else None

    # 7. Crypto Forensics
    crypto_result = (
        await analyze_crypto_addresses(discovered_crypto, actors=actors, live_lookup=req.live_blockchain_lookup)
        if discovered_crypto
        else None
    )

    # 8. Alias Correlation
    alias_result = (
        await correlate_alias(
            inferred_alias,
            actors=actors,
            emails=list(dict.fromkeys(discovered_emails)),
            live_osint_lookup=req.live_osint_lookup,
        )
        if inferred_alias and inferred_alias.strip()
        else None
    )

    # 9. Multi-Modal Attribution Fusion
    fusion = fuse_attribution_signals(
        actors=actors,
        web_result=web_result,
        stylometry_result=stylometry_result,
        temporal_result=temporal_result,
        crypto_result=crypto_result,
        pgp_result=pgp_result,
        alias_result=alias_result,
        email_result=email_result,
    )

    target_type = "URL" if req.target_url else ("PGP" if req.pgp_key_or_block else ("ALIAS" if req.alias else "TEXT_ARTIFACT"))
    target_value = req.target_url or req.alias or (discovered_crypto[0] if discovered_crypto else "Text / Artifact Bundle")

    graph_update = persist_investigation_to_graph(
        investigation_id=inv_id,
        title=req.title,
        target_label=str(target_value),
        fusion=fusion,
        web_result=web_result,
        crypto_result=crypto_result,
        pgp_result=pgp_result,
        alias_result=alias_result,
        workspace_id=workspace_id,
    )

    top = fusion.get("top_candidate") or {}
    summary = (
        f"Attributed to {top.get('primary_alias', 'Unknown')} at {fusion['attribution_score']}% "
        f"({fusion['confidence_tier']}) across {len(fusion['active_engines'])} active engine(s)."
    )

    results_payload = {
        "fusion": fusion,
        "web_osint": web_result,
        "stylometry": stylometry_result,
        "temporal": temporal_result,
        "crypto": crypto_result,
        "pgp": pgp_result,
        "alias": alias_result,
        "email": email_result,
        "extracted_emails": sorted(set(discovered_emails)),
        "graph_update": graph_update,
    }

    now = utc_now_iso()
    inv_record = {
        "id": inv_id,
        "workspace_id": workspace_id,
        "title": req.title,
        "target_type": target_type,
        "target_value": str(target_value),
        "status": "completed",
        "attribution_score": fusion["attribution_score"],
        "confidence_tier": fusion["confidence_tier"],
        "top_candidate_id": top.get("actor_id"),
        "top_candidate_alias": top.get("primary_alias"),
        "summary": summary,
        "results": results_payload,
        "created_at": now,
        "updated_at": now,
    }
    save_investigation(inv_record, workspace_id=workspace_id)
    return inv_record


@app.post("/api/engines/web-scan")
async def api_web_scan(req: WebScanRequest) -> dict[str, Any]:
    return await scan_website(req.url, use_tor_proxy=req.use_tor_proxy, probe_opsec_paths=req.probe_opsec_paths)


@app.post("/api/engines/stylometry")
def api_stylometry(
    req: StylometryCompareRequest,
    workspace_id: str = Depends(get_workspace_id),
) -> dict[str, Any]:
    if req.text_b and req.text_b.strip():
        return {"mode": "pairwise", **compare_two_texts(req.text_a, req.text_b)}
    actors = list_actors(workspace_id)
    return {"mode": "corpus_attribution", **attribute_text_to_actors(req.text_a, actors)}


@app.post("/api/engines/temporal")
def api_temporal(
    req: TemporalAnalyzeRequest,
    workspace_id: str = Depends(get_workspace_id),
) -> dict[str, Any]:
    actors = list_actors(workspace_id)
    return analyze_temporal_pattern(req.timestamps, actors=actors)


@app.post("/api/engines/crypto")
async def api_crypto(
    req: CryptoAnalyzeRequest,
    workspace_id: str = Depends(get_workspace_id),
) -> dict[str, Any]:
    actors = list_actors(workspace_id)
    return await analyze_crypto_addresses(req.addresses, actors=actors, live_lookup=req.live_lookup)


@app.post("/api/engines/alias")
async def api_alias(
    req: AliasAnalyzeRequest,
    workspace_id: str = Depends(get_workspace_id),
) -> dict[str, Any]:
    actors = list_actors(workspace_id)
    return await correlate_alias(req.alias, actors=actors, live_osint_lookup=req.live_osint_lookup)


@app.post("/api/engines/ioc-sweep")
def api_ioc_sweep(req: IocSweepRequest) -> dict[str, Any]:
    """Extract and cryptographically validate all IOCs from arbitrary text/logs."""
    from .engines.crypto_forensics import classify_crypto_address

    iocs = extract_iocs_from_text(req.text)
    validated_crypto = [classify_crypto_address(addr) for addr in iocs.get("crypto_addresses", [])]
    return {
        "iocs": iocs,
        "validated_crypto": validated_crypto,
        "total_indicators": sum(len(v) for v in iocs.values() if isinstance(v, list)),
    }


@app.post("/api/engines/compare-sites")
async def api_compare_sites(req: CompareSitesRequest) -> dict[str, Any]:
    """Compare two live websites/mirrors for shared infrastructure, favicon, TLS, IPs, and stylometry."""
    site_a = await scan_website(req.url_a, use_tor_proxy=req.use_tor_proxy, probe_opsec_paths=False)
    site_b = await scan_website(req.url_b, use_tor_proxy=req.use_tor_proxy, probe_opsec_paths=False)

    links: list[dict[str, Any]] = []
    score = 0.0

    fav_a = (site_a.get("favicon") or {}).get("shodan_mmh3_hash")
    fav_b = (site_b.get("favicon") or {}).get("shodan_mmh3_hash")
    if fav_a is not None and fav_a == fav_b:
        score += 32.0
        links.append({"signal": "Exact Shodan Favicon MMH3 Match", "detail": str(fav_a), "weight": 32})

    dom_a = (site_a.get("html_analysis") or {}).get("dom_fingerprint")
    dom_b = (site_b.get("html_analysis") or {}).get("dom_fingerprint")
    if dom_a and dom_a == dom_b:
        score += 25.0
        links.append({"signal": "Identical DOM Structural Hash", "detail": dom_a, "weight": 25})

    ips_a = set(((site_a.get("dns") or {}).get("records") or {}).get("A", []))
    ips_b = set(((site_b.get("dns") or {}).get("records") or {}).get("A", []))
    shared_ips = sorted(ips_a & ips_b)
    if shared_ips:
        score += 22.0
        links.append({"signal": "Shared Hosting IPv4", "detail": ", ".join(shared_ips), "weight": 22})

    ga_a = set(((site_a.get("html_analysis") or {}).get("iocs") or {}).get("analytics_ids", []))
    ga_b = set(((site_b.get("html_analysis") or {}).get("iocs") or {}).get("analytics_ids", []))
    shared_ga = sorted(ga_a & ga_b)
    if shared_ga:
        score += 35.0
        links.append({"signal": "Shared Analytics Tracker ID", "detail": ", ".join(shared_ga), "weight": 35})

    san_a = set((site_a.get("tls") or {}).get("san_domains", []))
    san_b = set((site_b.get("tls") or {}).get("san_domains", []))
    shared_san = sorted(san_a & san_b)
    if shared_san:
        score += 25.0
        links.append({"signal": "Shared TLS Certificate SANs", "detail": ", ".join(shared_san[:5]), "weight": 25})

    text_a = (site_a.get("html_analysis") or {}).get("visible_text", "")
    text_b = (site_b.get("html_analysis") or {}).get("visible_text", "")
    stylo = compare_two_texts(text_a, text_b) if len(text_a) > 40 and len(text_b) > 40 else None
    if stylo and stylo.get("compared"):
        s_sim = stylo["overall_similarity_score"]
        contrib = round(s_sim * 0.25, 1)
        score += contrib
        links.append({"signal": "Text Stylometry Similarity", "detail": f"{s_sim}%", "weight": contrib})

    final_score = round(min(99.5, score), 1)
    verdict = (
        "SAME OPERATOR / CLONE INFRASTRUCTURE"
        if final_score >= 60
        else "POSSIBLE INFRASTRUCTURE OVERLAP"
        if final_score >= 30
        else "DISTINCT INFRASTRUCTURE"
    )
    return {
        "similarity_score": final_score,
        "verdict": verdict,
        "shared_signals": links,
        "site_a": site_a,
        "site_b": site_b,
        "stylometry": stylo,
    }


@app.post("/api/engines/file-forensics")
async def api_file_forensics(
    file: UploadFile = File(...),
    workspace_id: str = Depends(get_workspace_id),
) -> dict[str, Any]:
    content = await file.read()
    if len(content) > 12 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File exceeds 12MB analysis limit")
    report = analyze_uploaded_file(file.filename or "artifact.bin", content)
    vision_report = None
    ext = (file.filename or "").lower().rsplit(".", 1)[-1] if "." in (file.filename or "") else ""
    if ext in ("jpg", "jpeg", "png", "webp", "bmp", "tiff"):
        try:
            vision_report = analyze_image_cv(file.filename or "image.png", content)
        except Exception:
            vision_report = None
    actors = list_actors(workspace_id)
    text = report.get("extracted_text", "")
    stylometry = attribute_text_to_actors(text, actors) if len(text) > 30 else None
    iocs = report.get("iocs", {})
    crypto = (
        await analyze_crypto_addresses(iocs.get("crypto_addresses", []), actors=actors, live_lookup=False)
        if iocs.get("crypto_addresses")
        else None
    )
    fusion = fuse_attribution_signals(
        actors=actors,
        stylometry_result=stylometry,
        crypto_result=crypto,
        pgp_result=report.get("pgp"),
        email_result=report.get("email"),
    )
    return {
        "file_report": report,
        "vision": vision_report,
        "stylometry": stylometry,
        "crypto": crypto,
        "fusion": fusion,
    }


@app.post("/api/engines/vision-analyze")
async def api_vision_analyze(
    file: UploadFile = File(...),
) -> dict[str, Any]:
    """Deep Computer Vision Forensics: ELA tamper heatmap, DCT pHash, Sobel HOG, 2D FFT, and LSB stego map."""
    content = await file.read()
    if len(content) > 12 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image exceeds 12MB analysis limit")
    try:
        cv_report = analyze_image_cv(file.filename or "evidence.png", content)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid or unsupported image file: {exc}") from exc
    meta_report = analyze_uploaded_file(file.filename or "evidence.png", content)
    return {
        "vision": cv_report,
        "exif": meta_report.get("exif", {}),
        "gps_coordinates": meta_report.get("gps_coordinates"),
        "sha256": meta_report.get("sha256"),
        "opsec_leaks": meta_report.get("opsec_leaks", []),
    }


@app.post("/api/engines/vision-compare")
async def api_vision_compare(
    file_a: UploadFile = File(...),
    file_b: UploadFile = File(...),
) -> dict[str, Any]:
    """Compare two visual artifacts for clone/manipulation links via 2D-DCT pHash, dHash, SSIM, and Sobel HOG."""
    bytes_a = await file_a.read()
    bytes_b = await file_b.read()
    if len(bytes_a) > 12 * 1024 * 1024 or len(bytes_b) > 12 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Images exceed 12MB analysis limit")
    try:
        return compare_images_cv(
            file_a.filename or "image_a.png",
            bytes_a,
            file_b.filename or "image_b.png",
            bytes_b,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not compare images: {exc}") from exc


@app.post("/api/engines/vision-demo/{sample_type}")
def api_vision_demo(sample_type: str) -> dict[str, Any]:
    """Run live CV forensics on synthesized forensic benchmark media (`tampered`, `stego`, `clone_pair`)."""
    if sample_type not in ("tampered", "stego", "clone_pair"):
        raise HTTPException(status_code=400, detail="sample_type must be 'tampered', 'stego', or 'clone_pair'")
    name_a, bytes_a, bytes_b = generate_synthetic_demo_sample(sample_type)
    if sample_type == "clone_pair" and bytes_b is not None:
        return {
            "mode": "compare",
            "comparison": compare_images_cv(name_a, bytes_a, "resized_clone_capture.jpg", bytes_b),
        }
    cv_report = analyze_image_cv(name_a, bytes_a)
    meta_report = analyze_uploaded_file(name_a, bytes_a)
    return {
        "mode": "single",
        "vision": cv_report,
        "exif": meta_report.get("exif", {}),
        "gps_coordinates": meta_report.get("gps_coordinates"),
        "sha256": meta_report.get("sha256"),
        "opsec_leaks": meta_report.get("opsec_leaks", []),
    }


@app.get("/api/actors")
def api_list_actors(workspace_id: str = Depends(get_workspace_id)) -> list[dict[str, Any]]:
    return list_actors(workspace_id)


@app.post("/api/actors")
def api_create_actor(
    req: CreateActorRequest,
    workspace_id: str = Depends(get_workspace_id),
) -> dict[str, Any]:
    aid = f"actor_{uuid.uuid4().hex[:8]}"
    return create_actor({"id": aid, **req.model_dump()}, workspace_id=workspace_id)


@app.get("/api/actors/{actor_id}")
def api_get_actor(
    actor_id: str,
    workspace_id: str = Depends(get_workspace_id),
) -> dict[str, Any]:
    actor = get_actor(actor_id, workspace_id)
    if not actor:
        raise HTTPException(status_code=404, detail="Threat actor not found")
    return actor


@app.get("/api/investigations")
def api_list_investigations(workspace_id: str = Depends(get_workspace_id)) -> list[dict[str, Any]]:
    return list_investigations(workspace_id)


@app.get("/api/investigations/{inv_id}")
def api_get_investigation(
    inv_id: str,
    workspace_id: str = Depends(get_workspace_id),
) -> dict[str, Any]:
    inv = get_investigation(inv_id, workspace_id)
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")
    return inv


@app.get("/api/investigations/{inv_id}/export")
def api_export_investigation(
    inv_id: str,
    workspace_id: str = Depends(get_workspace_id),
) -> PlainTextResponse:
    inv = get_investigation(inv_id, workspace_id)
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")
    md = generate_markdown_dossier(inv)
    return PlainTextResponse(
        content=md,
        headers={"Content-Disposition": f'attachment; filename="{inv_id}_dossier.md"'},
    )


@app.delete("/api/investigations/{inv_id}")
def api_delete_investigation(
    inv_id: str,
    workspace_id: str = Depends(get_workspace_id),
) -> dict[str, Any]:
    deleted = delete_investigation(inv_id, workspace_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Investigation not found")
    return {"deleted": True, "id": inv_id}


@app.delete("/api/investigations")
def api_clear_investigations(workspace_id: str = Depends(get_workspace_id)) -> dict[str, Any]:
    count = clear_investigations(workspace_id)
    return {"cleared": True, "deleted_count": count}


@app.get("/api/graph")
def api_get_graph(workspace_id: str = Depends(get_workspace_id)) -> dict[str, Any]:
    return build_graph_analytics(workspace_id)


# Serve built React frontend if present
FRONTEND_DIST = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if FRONTEND_DIST.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST), html=True), name="frontend")
