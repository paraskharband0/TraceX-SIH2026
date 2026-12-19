"""Multi-Modal Attribution Fusion & NetworkX Knowledge Graph Engine."""

from __future__ import annotations

import uuid
from typing import Any

import networkx as nx

from ..database import add_graph_elements, load_graph


def fuse_attribution_signals(
    actors: list[dict[str, Any]],
    web_result: dict[str, Any] | None = None,
    stylometry_result: dict[str, Any] | None = None,
    temporal_result: dict[str, Any] | None = None,
    crypto_result: dict[str, Any] | None = None,
    pgp_result: dict[str, Any] | None = None,
    alias_result: dict[str, Any] | None = None,
    email_result: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Combine evidence across all 6 engines into ranked attribution candidates with explainable trails."""
    candidate_scores: dict[str, dict[str, Any]] = {}
    for actor in actors:
        candidate_scores[actor["id"]] = {
            "actor_id": actor["id"],
            "primary_alias": actor["primary_alias"],
            "category": actor["category"],
            "origin_region": actor["origin_region"],
            "severity": actor["severity"],
            "modality_scores": {
                "stylometry": 0.0,
                "infrastructure_opsec": 0.0,
                "crypto_forensics": 0.0,
                "pgp_identity": 0.0,
                "alias_correlation": 0.0,
                "temporal_circadian": 0.0,
            },
            "evidence_chain": [],
            "final_confidence": 0.0,
        }

    active_weights: dict[str, float] = {}

    # 1. Stylometry signals
    if stylometry_result and stylometry_result.get("analyzed"):
        active_weights["stylometry"] = 0.25
        for c in stylometry_result.get("candidates", []):
            aid = c["actor_id"]
            if aid in candidate_scores:
                sc = float(c["stylometry_score"])
                candidate_scores[aid]["modality_scores"]["stylometry"] = sc
                if sc >= 25.0:
                    terms = ", ".join(c.get("shared_distinctive_terms", [])[:4])
                    note = f"ML Stylometry score {sc:.1f}% (Burrows' Delta {c.get('burrows_delta_distance')})"
                    if terms:
                        note += f"; shared vocabulary: [{terms}]"
                    candidate_scores[aid]["evidence_chain"].append(
                        {"engine": "Stylometry ML", "score": sc, "detail": note}
                    )

    # 2. Web / Infrastructure OPSEC signals (Favicon MMH3, Analytics IDs, Emails, Servers, Domains)
    if web_result:
        active_weights["infrastructure_opsec"] = 0.28
        fav_hash = (web_result.get("favicon") or {}).get("shodan_mmh3_hash")
        html_a = web_result.get("html_analysis") or {}
        iocs = html_a.get("iocs") or {}
        analytics = set(iocs.get("analytics_ids", []))
        found_emails = set(e.lower() for e in iocs.get("emails", []))
        found_ips = set(iocs.get("public_ips", []))
        dns_ips = set(((web_result.get("dns") or {}).get("records") or {}).get("A", []))
        all_ips = found_ips | dns_ips
        server_hdr = ((web_result.get("http") or {}).get("headers") or {}).get("server", "")

        for actor in actors:
            aid = actor["id"]
            infra = actor.get("infra_iocs", {})
            infra_pts = 0.0
            if fav_hash is not None and fav_hash in infra.get("favicon_hashes", []):
                infra_pts += 45.0
                candidate_scores[aid]["evidence_chain"].append(
                    {"engine": "Web/Infra OPSEC", "score": 92.0, "detail": f"Exact Shodan Favicon MMH3 match ({fav_hash})"}
                )
            shared_ga = analytics & set(infra.get("analytics_ids", []))
            if shared_ga:
                infra_pts += 50.0
                candidate_scores[aid]["evidence_chain"].append(
                    {"engine": "Web/Infra OPSEC", "score": 96.0, "detail": f"Shared Analytics/Tracker ID: {', '.join(shared_ga)}"}
                )
            actor_emails = set(e.lower() for e in actor.get("emails", []))
            shared_em = found_emails & actor_emails
            if shared_em:
                infra_pts += 45.0
                candidate_scores[aid]["evidence_chain"].append(
                    {"engine": "Web/Infra OPSEC", "score": 90.0, "detail": f"Leaked contact email match: {', '.join(shared_em)}"}
                )
            shared_ips = all_ips & set(infra.get("ips", []))
            if shared_ips:
                infra_pts += 40.0
                candidate_scores[aid]["evidence_chain"].append(
                    {"engine": "Web/Infra OPSEC", "score": 88.0, "detail": f"Infrastructure IP overlap: {', '.join(shared_ips)}"}
                )
            if server_hdr and any(s.lower() in server_hdr.lower() or server_hdr.lower() in s.lower() for s in infra.get("servers", [])):
                infra_pts += 12.0
                candidate_scores[aid]["evidence_chain"].append(
                    {"engine": "Web/Infra OPSEC", "score": 35.0, "detail": f"Matching HTTP Server banner ({server_hdr})"}
                )
            candidate_scores[aid]["modality_scores"]["infrastructure_opsec"] = min(100.0, infra_pts)

    # 3. Crypto wallet hits
    if crypto_result and crypto_result.get("analyzed"):
        active_weights["crypto_forensics"] = 0.22
        for hit in crypto_result.get("corpus_hits", []):
            aid = hit["actor_id"]
            if aid in candidate_scores:
                candidate_scores[aid]["modality_scores"]["crypto_forensics"] = 98.0
                candidate_scores[aid]["evidence_chain"].append(
                    {
                        "engine": "Crypto Forensics",
                        "score": 98.0,
                        "detail": f"Exact blockchain wallet reuse: {hit['address']}",
                    }
                )

    # 4. PGP key / UID hits
    if pgp_result and pgp_result.get("analyzed"):
        active_weights["pgp_identity"] = 0.20
        for m in pgp_result.get("corpus_matches", []):
            aid = m["actor_id"]
            if aid in candidate_scores:
                candidate_scores[aid]["modality_scores"]["pgp_identity"] = 99.0
                detail = (
                    f"PGP Fingerprint match ({m['matched_fingerprint']})"
                    if "matched_fingerprint" in m
                    else f"PGP User ID email match ({m.get('matched_email_uid')})"
                )
                candidate_scores[aid]["evidence_chain"].append(
                    {"engine": "PGP Forensics", "score": 99.0, "detail": detail}
                )

    # 5. Alias similarity
    if alias_result and alias_result.get("analyzed"):
        active_weights["alias_correlation"] = 0.18
        for m in alias_result.get("matches", []):
            aid = m["actor_id"]
            if aid in candidate_scores:
                sc = float(m["similarity_score"])
                candidate_scores[aid]["modality_scores"]["alias_correlation"] = sc
                if sc >= 50.0:
                    candidate_scores[aid]["evidence_chain"].append(
                        {"engine": "Alias Correlator", "score": sc, "detail": m["reason"]}
                    )

    # 6. Temporal / circadian overlap
    if temporal_result and temporal_result.get("analyzed"):
        active_weights["temporal_circadian"] = 0.12
        for m in temporal_result.get("actor_matches", []):
            aid = m["actor_id"]
            if aid in candidate_scores:
                sc = float(m["temporal_similarity"])
                candidate_scores[aid]["modality_scores"]["temporal_circadian"] = sc
                if sc >= 60.0:
                    top_tz = (temporal_result.get("top_timezones") or [{}])[0].get("label", "Unknown")
                    candidate_scores[aid]["evidence_chain"].append(
                        {
                            "engine": "Temporal Engine",
                            "score": sc,
                            "detail": f"Circadian activity matches {top_tz} ({sc:.1f}% overlap)",
                        }
                    )

    # Normalize active weights and apply hard-identifier boost (PGP/Wallet/Analytics/Favicon)
    total_w = sum(active_weights.values()) or 1.0
    ranked: list[dict[str, Any]] = []
    for aid, entry in candidate_scores.items():
        mods = entry["modality_scores"]
        weighted = sum(mods[k] * active_weights.get(k, 0.0) for k in mods) / total_w
        hard_max = max(mods["crypto_forensics"], mods["pgp_identity"], mods["infrastructure_opsec"])
        # If deterministic hard evidence >= 85%, fuse via noisy-OR boost so real attribution isn't diluted
        if hard_max >= 85.0:
            fused = max(weighted, 0.65 * hard_max + 0.35 * weighted)
        else:
            fused = weighted
        entry["final_confidence"] = round(min(99.6, fused), 2)
        entry["evidence_chain"].sort(key=lambda e: e["score"], reverse=True)
        ranked.append(entry)

    ranked.sort(key=lambda r: r["final_confidence"], reverse=True)
    top = ranked[0] if ranked else None
    top_score = top["final_confidence"] if top else 0.0
    tier = (
        "CRITICAL ATTRIBUTION"
        if top_score >= 80.0
        else "HIGH"
        if top_score >= 60.0
        else "MEDIUM"
        if top_score >= 38.0
        else "LOW"
    )

    return {
        "active_engines": list(active_weights.keys()),
        "top_candidate": top,
        "attribution_score": top_score,
        "confidence_tier": tier,
        "ranked_candidates": ranked,
    }


def persist_investigation_to_graph(
    investigation_id: str,
    title: str,
    target_label: str,
    fusion: dict[str, Any],
    web_result: dict[str, Any] | None = None,
    crypto_result: dict[str, Any] | None = None,
    pgp_result: dict[str, Any] | None = None,
    alias_result: dict[str, Any] | None = None,
    workspace_id: str = "default",
) -> dict[str, Any]:
    """Insert newly discovered IOCs and attribution links into the persistent Knowledge Graph."""
    nodes: list[dict[str, Any]] = []
    edges: list[dict[str, Any]] = []

    case_node_id = f"case:{investigation_id}"
    nodes.append(
        {
            "id": case_node_id,
            "label": target_label[:28] or title[:28],
            "node_type": "Investigation",
            "risk_score": fusion.get("attribution_score", 50.0),
            "metadata": {"title": title, "tier": fusion.get("confidence_tier")},
        }
    )

    # Link to top candidate if confidence >= 30%
    for cand in fusion.get("ranked_candidates", [])[:2]:
        if cand["final_confidence"] >= 30.0:
            edges.append(
                {
                    "source": case_node_id,
                    "target": cand["actor_id"],
                    "relation": "ATTRIBUTED_TO",
                    "weight": round(cand["final_confidence"] / 100.0, 2),
                    "evidence": f"{cand['final_confidence']}% multi-modal fusion",
                }
            )

    if web_result:
        host = web_result.get("hostname") or "web-target"
        site_id = f"site:{host}"
        nodes.append(
            {
                "id": site_id,
                "label": host,
                "node_type": "Website",
                "risk_score": float(web_result.get("opsec_exposure_score", 40)),
                "metadata": {"url": web_result.get("target_url")},
            }
        )
        edges.append({"source": case_node_id, "target": site_id, "relation": "TARGETS_SITE", "weight": 0.9, "evidence": "Target URL"})

        fav = (web_result.get("favicon") or {}).get("shodan_mmh3_hash")
        if fav is not None:
            fid = f"favicon:{fav}"
            nodes.append({"id": fid, "label": f"mmh3:{fav}", "node_type": "FaviconHash", "risk_score": 70.0, "metadata": {"hash": fav}})
            edges.append({"source": site_id, "target": fid, "relation": "USES_FAVICON", "weight": 0.85, "evidence": "Shodan MMH3"})

        iocs = (web_result.get("html_analysis") or {}).get("iocs") or {}
        for aid_id in iocs.get("analytics_ids", [])[:5]:
            gid = f"analytics:{aid_id}"
            nodes.append({"id": gid, "label": aid_id, "node_type": "AnalyticsID", "risk_score": 85.0, "metadata": {}})
            edges.append({"source": site_id, "target": gid, "relation": "EMBEDS_TRACKER", "weight": 0.92, "evidence": "HTML Analytics Leak"})
        for em in iocs.get("emails", [])[:5]:
            eid = f"email:{em.lower()}"
            nodes.append({"id": eid, "label": em, "node_type": "Email", "risk_score": 72.0, "metadata": {}})
            edges.append({"source": site_id, "target": eid, "relation": "EXPOSES_EMAIL", "weight": 0.85, "evidence": "HTML Source"})
        for ip in ((web_result.get("dns") or {}).get("records") or {}).get("A", [])[:4]:
            ipid = f"ip:{ip}"
            nodes.append({"id": ipid, "label": ip, "node_type": "IPAddress", "risk_score": 65.0, "metadata": {}})
            edges.append({"source": site_id, "target": ipid, "relation": "RESOLVES_TO", "weight": 0.9, "evidence": "DNS A Record"})

    if crypto_result:
        for addr_info in crypto_result.get("addresses", [])[:6]:
            addr = addr_info["address"]
            wid = f"wallet:{addr}"
            nodes.append({"id": wid, "label": addr[:14] + "...", "node_type": "CryptoWallet", "risk_score": 75.0, "metadata": {"chain": addr_info["chain"], "address": addr}})
            edges.append({"source": case_node_id, "target": wid, "relation": "REFERENCES_WALLET", "weight": 0.9, "evidence": addr_info["chain"]})
            for co in addr_info.get("cospend_linked_addresses", [])[:4]:
                cwid = f"wallet:{co}"
                nodes.append({"id": cwid, "label": co[:14] + "...", "node_type": "CryptoWallet", "risk_score": 68.0, "metadata": {"address": co}})
                edges.append({"source": wid, "target": cwid, "relation": "CRYPTO_COSPEND", "weight": 0.88, "evidence": "Common-Input-Ownership"})

    if pgp_result and pgp_result.get("fingerprint_v4"):
        fp = pgp_result["fingerprint_v4"]
        pid = f"pgp:{fp}"
        nodes.append({"id": pid, "label": fp[:16] + "...", "node_type": "PGPKey", "risk_score": 82.0, "metadata": {"fingerprint": fp, "uids": pgp_result.get("user_ids", [])}})
        edges.append({"source": case_node_id, "target": pid, "relation": "SIGNED_BY_PGP", "weight": 0.95, "evidence": "RFC-4880 Key"})

    if alias_result and alias_result.get("query_alias"):
        al = alias_result["query_alias"]
        alid = f"alias:{al}"
        nodes.append({"id": alid, "label": al, "node_type": "Alias", "risk_score": 65.0, "metadata": {}})
        edges.append({"source": case_node_id, "target": alid, "relation": "INVESTIGATES_ALIAS", "weight": 0.85, "evidence": "Handle Input"})

    add_graph_elements(nodes, edges, investigation_id, workspace_id=workspace_id)
    return {"nodes_added": len(nodes), "edges_added": len(edges)}


def build_graph_analytics(workspace_id: str = "default") -> dict[str, Any]:
    """Load persistent graph into NetworkX and compute centrality + pivot hubs."""
    nodes, edges = load_graph(workspace_id=workspace_id)
    G = nx.Graph()
    for n in nodes:
        G.add_node(n["id"], **n)
    for e in edges:
        if e["source"] in G and e["target"] in G:
            G.add_edge(e["source"], e["target"], **e)

    if G.number_of_nodes() > 0:
        pr = nx.pagerank(G, weight="weight") if G.number_of_edges() > 0 else {n: 1.0 / G.number_of_nodes() for n in G}
        deg = dict(G.degree())
        components = nx.number_connected_components(G)
    else:
        pr = {}
        deg = {}
        components = 0

    enriched_nodes = []
    for n in nodes:
        nid = n["id"]
        enriched_nodes.append(
            {
                **n,
                "degree": deg.get(nid, 0),
                "centrality": round(pr.get(nid, 0.0) * 100.0, 2),
            }
        )
    enriched_nodes.sort(key=lambda x: x["centrality"], reverse=True)

    return {
        "stats": {
            "total_nodes": len(enriched_nodes),
            "total_edges": len(edges),
            "connected_components": components,
        },
        "nodes": enriched_nodes,
        "edges": edges,
    }


def generate_markdown_dossier(investigation: dict[str, Any]) -> str:
    """Produce a clean forensic intelligence dossier in Markdown for export."""
    res = investigation.get("results", {})
    fusion = res.get("fusion", {})
    top = fusion.get("top_candidate") or {}

    lines = [
        f"# TRACEX FORENSIC ATTRIBUTION DOSSIER",
        f"- **Case ID**: `{investigation['id']}`",
        f"- **Title**: {investigation['title']}",
        f"- **Target**: `{investigation['target_value']}` ({investigation['target_type']})",
        f"- **Generated (UTC)**: {investigation['updated_at']}",
        f"- **Attribution Confidence**: **{investigation['attribution_score']}% ({investigation['confidence_tier']})**",
        f"- **Primary Attributed Actor**: **{top.get('primary_alias', 'Unattributed')}** ({top.get('category', 'N/A')})",
        "",
        "## 1. Explainable Evidence Chain",
    ]
    for ev in top.get("evidence_chain", []):
        lines.append(f"- **[{ev['engine']}]** ({ev['score']}%): {ev['detail']}")

    web = res.get("web_osint")
    if web:
        lines.extend([
            "",
            "## 2. Infrastructure & Web OPSEC Findings",
            f"- **Target URL**: `{web.get('target_url')}`",
            f"- **OPSEC Exposure Score**: {web.get('opsec_exposure_score', 0)}/100",
            f"- **Favicon Shodan MMH3**: `{(web.get('favicon') or {}).get('shodan_mmh3_hash', 'N/A')}`",
        ])
        for f in web.get("opsec_findings", []):
            lines.append(f"  - [{f['severity']}] **{f['category']}**: {f['detail']}")

    stylo = res.get("stylometry")
    if stylo and stylo.get("analyzed"):
        qp = stylo.get("query_profile", {})
        lines.extend([
            "",
            "## 3. ML Stylometry & Linguistic Fingerprint",
            f"- **Words**: {qp.get('word_count')} | **TTR**: {qp.get('type_token_ratio')} | **Avg Sentence Length**: {qp.get('avg_sentence_length')}",
            f"- **Dialect Hints**: {', '.join(qp.get('dialect_hints', [])) or 'None'}",
        ])

    crypto = res.get("crypto")
    if crypto and crypto.get("analyzed"):
        lines.append("\n## 4. Cryptocurrency Forensics")
        for c in crypto.get("addresses", []):
            lines.append(f"- `{c['address']}` ({c['chain']} | Checksum Valid: {c['checksum_valid']})")

    lines.append("\n---\n*Generated by TraceX Dark Web Threat Actor De-anonymization Platform (SIH 2026)*")
    return "\n".join(lines)
