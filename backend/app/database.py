"""SQLite persistence layer with per-device workspace isolation and seeded corpus."""

from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

DB_PATH = Path(__file__).resolve().parent.parent / "data" / "shadowtrace.db"
GLOBAL_WORKSPACE = "global"


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _table_columns(conn: sqlite3.Connection, table: str) -> set[str]:
    rows = conn.execute(f"PRAGMA table_info({table})").fetchall()
    return {r[1] for r in rows}


def init_db() -> None:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with get_conn() as conn:
        # Migrate legacy tables if workspace_id is missing
        if "threat_actors" in _existing_tables(conn) and "workspace_id" not in _table_columns(conn, "threat_actors"):
            conn.execute("ALTER TABLE threat_actors ADD COLUMN workspace_id TEXT NOT NULL DEFAULT 'global'")
        if "investigations" in _existing_tables(conn) and "workspace_id" not in _table_columns(conn, "investigations"):
            conn.execute("ALTER TABLE investigations ADD COLUMN workspace_id TEXT NOT NULL DEFAULT 'default'")
        if "graph_nodes" in _existing_tables(conn) and "workspace_id" not in _table_columns(conn, "graph_nodes"):
            # Rebuild graph tables with composite (workspace_id, id) primary key
            conn.executescript(
                """
                DROP TABLE IF EXISTS graph_nodes;
                DROP TABLE IF EXISTS graph_edges;
                """
            )

        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS threat_actors (
                id TEXT PRIMARY KEY,
                workspace_id TEXT NOT NULL DEFAULT 'global',
                primary_alias TEXT NOT NULL,
                aliases_json TEXT NOT NULL DEFAULT '[]',
                category TEXT NOT NULL DEFAULT 'Unknown',
                origin_region TEXT NOT NULL DEFAULT 'Unknown',
                expected_utc_offset REAL,
                pgp_fingerprint TEXT DEFAULT '',
                emails_json TEXT NOT NULL DEFAULT '[]',
                crypto_wallets_json TEXT NOT NULL DEFAULT '[]',
                infra_iocs_json TEXT NOT NULL DEFAULT '{}',
                writing_samples_json TEXT NOT NULL DEFAULT '[]',
                activity_hours_json TEXT NOT NULL DEFAULT '[]',
                notes TEXT DEFAULT '',
                severity TEXT NOT NULL DEFAULT 'HIGH',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS investigations (
                id TEXT PRIMARY KEY,
                workspace_id TEXT NOT NULL DEFAULT 'default',
                title TEXT NOT NULL,
                target_type TEXT NOT NULL,
                target_value TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'completed',
                attribution_score REAL NOT NULL DEFAULT 0.0,
                confidence_tier TEXT NOT NULL DEFAULT 'LOW',
                top_candidate_id TEXT,
                top_candidate_alias TEXT,
                summary TEXT DEFAULT '',
                results_json TEXT NOT NULL DEFAULT '{}',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS graph_nodes (
                workspace_id TEXT NOT NULL DEFAULT 'global',
                id TEXT NOT NULL,
                label TEXT NOT NULL,
                node_type TEXT NOT NULL,
                risk_score REAL NOT NULL DEFAULT 0.0,
                metadata_json TEXT NOT NULL DEFAULT '{}',
                updated_at TEXT NOT NULL,
                PRIMARY KEY (workspace_id, id)
            );

            CREATE TABLE IF NOT EXISTS graph_edges (
                workspace_id TEXT NOT NULL DEFAULT 'global',
                id TEXT NOT NULL,
                source TEXT NOT NULL,
                target TEXT NOT NULL,
                relation TEXT NOT NULL,
                weight REAL NOT NULL DEFAULT 1.0,
                evidence TEXT DEFAULT '',
                investigation_id TEXT DEFAULT '',
                updated_at TEXT NOT NULL,
                PRIMARY KEY (workspace_id, id)
            );

            CREATE INDEX IF NOT EXISTS idx_inv_ws ON investigations (workspace_id, updated_at);
            CREATE INDEX IF NOT EXISTS idx_actors_ws ON threat_actors (workspace_id);
            CREATE INDEX IF NOT EXISTS idx_nodes_ws ON graph_nodes (workspace_id);
            CREATE INDEX IF NOT EXISTS idx_edges_ws ON graph_edges (workspace_id, investigation_id);
            """
        )
        seed_initial_corpus(conn)


def _existing_tables(conn: sqlite3.Connection) -> set[str]:
    rows = conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
    return {r[0] for r in rows}


@contextmanager
def get_conn() -> Iterator[sqlite3.Connection]:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


SEED_ACTORS: list[dict[str, Any]] = [
    {
        "id": "actor_kronos_v",
        "primary_alias": "KronosV",
        "aliases": ["kronos_v", "kr0n0s_dev", "v_kronos99", "k.vasiliev"],
        "category": "Ransomware-as-a-Service (RaaS) Developer",
        "origin_region": "Eastern Europe (Inferred UTC+3)",
        "expected_utc_offset": 3.0,
        "pgp_fingerprint": "9A4F8C21D7E3B105662A11C9E04B7D82F3A19C04",
        "emails": ["kr0n0s_dev@proton.me", "vasiliev.sec99@mail.ru"],
        "crypto_wallets": [
            "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
            "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh",
            "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
        ],
        "infra_iocs": {
            "favicon_hashes": [-1588080585, 116323821],
            "analytics_ids": ["UA-48291044-2"],
            "servers": ["nginx/1.18.0 (Ubuntu)", "PHP/8.1.2"],
            "domains": ["kronos-mirror-panel.example", "cdn-v99-assets.example"],
            "ips": ["185.220.101.45"],
        },
        "writing_samples": [
            (
                "All your corporate network backups have been encrypted using ChaCha20 and RSA-4096. "
                "Do not try to recover files with third-party software -- it will damage headers permanently. "
                "We are strictly business oriented: you pay within 72 hours and receive decryptor plus full "
                "audit log of initial access vector. Contact us via Tor mirror only, no negotiations by email."
            ),
            (
                "Update v2.4 pushed to private panel today. Fixed ESXi snapshot killer and improved multithreaded "
                "SMB lateral spreader. Affiliates must keep 15 percent fee structure; anyone caught targeting "
                "CIS healthcare nodes will have key revoked immediately. Check PGP signed changelog before deploy."
            ),
            (
                "Listen carefully admins: your Veeam vault was misconfigured with domain admin cached token. "
                "Ignoring our portal chat will trigger staged exfiltration release on leak blog. Time is ticking -- "
                "send proof of wallet funding to verify serious dialogue."
            ),
        ],
        "activity_hours": [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 8, 9, 11, 14, 16, 19, 21],
        "notes": "Exhibits Russian-to-English syntactic calques (omitted articles before nouns, double-hyphen dashes '--', CIS exclusion clauses).",
        "severity": "CRITICAL",
    },
    {
        "id": "actor_nyx_phantom",
        "primary_alias": "NyxPhantom",
        "aliases": ["nyx.ph4ntom", "phantom_nyx", "nyx0x", "elena_m_dev"],
        "category": "Initial Access Broker (IAB) & Credential Harvester",
        "origin_region": "Western / Central Europe (Inferred UTC+1)",
        "expected_utc_offset": 1.0,
        "pgp_fingerprint": "4D21E908AC337F12B9904E5A120088CD4E71B209",
        "emails": ["nyx0x@tutanota.com"],
        "crypto_wallets": [
            "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq",
            "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
        ],
        "infra_iocs": {
            "favicon_hashes": [999357577],
            "analytics_ids": ["G-9X82KLMN12"],
            "servers": ["cloudflare", "Express"],
            "domains": ["sso-login-verify-corp.example"],
            "ips": ["91.132.147.22"],
        },
        "writing_samples": [
            (
                "Fresh corporate VPN and Citrix NetScaler access available for EU fintech organisation. "
                "Domain admin privileges verified yesterday; revenue approx 420M EUR. Realised early during recon "
                "that MFA was bypassed via legacy OWA endpoint. Escrow via trusted forum guarantor only, cheers."
            ),
            (
                "Selling clean stealer logs parsed by country and SaaS session cookies. High validity rate, "
                "checked behaviour against enterprise Okta tenants. Please inspect the sample JSON structure first "
                "and ping my Jabber if you require bespoke filtering by industry vertical."
            ),
            (
                "Honest review of the new adversary-in-the-middle reverse proxy kit: colour me impressed, "
                "TLS handshake latency stays under 40ms and token capture works seamlessly on mobile SSO flows."
            ),
        ],
        "activity_hours": [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 10, 13, 16, 19, 21],
        "notes": "Consistent British/Commonwealth orthography ('organisation', 'realised', 'behaviour', 'colour'), polite sign-offs ('cheers').",
        "severity": "HIGH",
    },
    {
        "id": "actor_zero_kestrel",
        "primary_alias": "ZeroKestrel",
        "aliases": ["z3r0_kestrel", "kestrel_sec", "zk_exploit", "arjun.k.sec"],
        "category": "Exploit Developer & Zero-Day Broker",
        "origin_region": "South Asia (Inferred UTC+5:30)",
        "expected_utc_offset": 5.5,
        "pgp_fingerprint": "7B19F440E2D8193A5C00112233445566778899AA",
        "emails": ["zk_exploit@onionmail.org"],
        "crypto_wallets": [
            "3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy",
            "0x28C6c06298d514Db089934071355E5743bf21d60",
        ],
        "infra_iocs": {
            "favicon_hashes": [-244088504],
            "analytics_ids": ["GTM-W8831XZ"],
            "servers": ["Apache/2.4.57 (Debian)"],
            "domains": ["poc-vault-archive.example"],
            "ips": ["103.85.24.19"],
        },
        "writing_samples": [
            (
                "Kindly verify the attached PoC for pre-auth SSRF in enterprise gateway appliance. "
                "Actually the gadget chain triggers deserialisation directly inside the worker thread! "
                "Ping me once you test it out on your staging lab, will share full weaponised RCE module post confirmation."
            ),
            (
                "Looking for serious buyers only, no timepass please. Built custom heap spray bypass for "
                "kernel driver ioctl handler. Have already tested same on latest build and it is working 100 percent fine. "
                "Escrow accepted, BTC or XMR preferred."
            ),
            (
                "Today I am releasing the scanner script for misconfigured GraphQL introspection endpoints. "
                "Kindly check line 44 before running against large CIDR ranges so that rate limiter does not block your proxy."
            ),
        ],
        "activity_hours": [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 5, 7, 10, 12, 15, 17],
        "notes": "South Asian English discourse markers ('Kindly verify', 'no timepass', 'working 100 percent fine', 'test it out'); UTC+5:30 waking hours (03:30-18:30 UTC).",
        "severity": "HIGH",
    },
    {
        "id": "actor_ghost_ledger",
        "primary_alias": "GhostLedger",
        "aliases": ["ghostledger", "gl_carder", "ledger_admin", "m_harris_ops"],
        "category": "Darknet Marketplace Admin & Fraud Ring",
        "origin_region": "North America East (Inferred UTC-5)",
        "expected_utc_offset": -5.0,
        "pgp_fingerprint": "C11299AA77EE330199BB88CC77DD66EE55FF4400",
        "emails": ["ledger_admin@dnmx.org"],
        "crypto_wallets": [
            "1BoatSLRHtKNngkdXEeobR76b53LETtpyT",
            "0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B",
        ],
        "infra_iocs": {
            "favicon_hashes": [81586312],
            "analytics_ids": ["UA-77120319-1"],
            "servers": ["openresty", "cloudflare"],
            "domains": ["ghost-market-v3.example"],
            "ips": ["104.21.48.10"],
        },
        "writing_samples": [
            (
                "Attention vendors and buyers: scheduled maintenance completed at 3 AM EST. "
                "We upgraded our multisig escrow engine and purged inactive vendor bonds. "
                "Keep your OPSEC tight, rotate PGP subkeys monthly, and never reuse clearnet handles on our marketplace."
            ),
            (
                "Dispute #4819 resolved in favor of buyer after vendor failed to provide tracking within 48 hours. "
                "Remember folks, exit scamming gets you permanently blacklisted across all partner boards. "
                "Stay safe out there and double check the canary signature on the footer."
            ),
            (
                "New bulk dump batch normalized and deduplicated: US/CA corporate cards with full billing color-coded "
                "by BIN health score. Automated checker API is back online with zero downtime."
            ),
        ],
        "activity_hours": [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 0, 1, 2, 3, 4, 15, 18, 21, 0, 2],
        "notes": "US English spelling ('favorite/favor', 'color-coded', 'normalized'), explicit EST time references, UTC-5 circadian window.",
        "severity": "CRITICAL",
    },
    {
        "id": "actor_silkworm_apt",
        "primary_alias": "SilkWormAPT",
        "aliases": ["silkworm_ops", "sw_c2", "jade_dragon_9", "lin_wei_sec"],
        "category": "Espionage / Living-off-the-Land C2 Operator",
        "origin_region": "East Asia (Inferred UTC+8)",
        "expected_utc_offset": 8.0,
        "pgp_fingerprint": "E882104F77C9B21055A10987654321FEDCBA9876",
        "emails": ["sw_c2@163.com"],
        "crypto_wallets": [
            "bc1q9vza2e8x573nczrlzms0wvx3gsqjx7vavgkx0l",
        ],
        "infra_iocs": {
            "favicon_hashes": [1485257653],
            "analytics_ids": [],
            "servers": ["Microsoft-IIS/10.0", "ASP.NET"],
            "domains": ["telemetry-sync-cloud.example"],
            "ips": ["47.91.202.18"],
        },
        "writing_samples": [
            (
                "System diagnostic complete. Beacon interval adjusted to 3600s with jitter 15 percent. "
                "Target Active Directory forest enumeration finished; Kerberoasting ticket extracted cleanly. "
                "Awaiting next tasking order before lateral movement to database segment."
            ),
            (
                "Warning: EDR hook detected on workstation 04. Switch payload loader to direct syscall stub "
                "and clear PowerShell operational log immediately. Confirm C2 DNS TXT channel healthy."
            ),
            (
                "Deployed webshell behind IIS virtual directory. Remember not to run interactive cmd.exe "
                "during target local office hours. Maintain low profile and compress archive in 10MB chunks."
            ),
        ],
        "activity_hours": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 2, 4, 6, 8, 10, 12],
        "notes": "Terse operational phrasing, UTC+8 work shift pattern (01:00-14:00 UTC = 09:00-22:00 UTC+8).",
        "severity": "CRITICAL",
    },
]


def _row_to_actor(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "workspace_id": row["workspace_id"],
        "primary_alias": row["primary_alias"],
        "aliases": json.loads(row["aliases_json"]),
        "category": row["category"],
        "origin_region": row["origin_region"],
        "expected_utc_offset": row["expected_utc_offset"],
        "pgp_fingerprint": row["pgp_fingerprint"],
        "emails": json.loads(row["emails_json"]),
        "crypto_wallets": json.loads(row["crypto_wallets_json"]),
        "infra_iocs": json.loads(row["infra_iocs_json"]),
        "writing_samples": json.loads(row["writing_samples_json"]),
        "activity_hours": json.loads(row["activity_hours_json"]),
        "notes": row["notes"],
        "severity": row["severity"],
        "created_at": row["created_at"],
    }


def seed_initial_corpus(conn: sqlite3.Connection) -> None:
    count = conn.execute("SELECT COUNT(*) FROM threat_actors WHERE workspace_id = ?", (GLOBAL_WORKSPACE,)).fetchone()[0]
    graph_count = conn.execute("SELECT COUNT(*) FROM graph_nodes WHERE workspace_id = ?", (GLOBAL_WORKSPACE,)).fetchone()[0]
    if count > 0 and graph_count > 0:
        return
    now = utc_now_iso()
    for actor in SEED_ACTORS:
        conn.execute(
            """
            INSERT OR IGNORE INTO threat_actors (
                id, workspace_id, primary_alias, aliases_json, category, origin_region,
                expected_utc_offset, pgp_fingerprint, emails_json,
                crypto_wallets_json, infra_iocs_json, writing_samples_json,
                activity_hours_json, notes, severity, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                actor["id"],
                GLOBAL_WORKSPACE,
                actor["primary_alias"],
                json.dumps(actor["aliases"]),
                actor["category"],
                actor["origin_region"],
                actor["expected_utc_offset"],
                actor["pgp_fingerprint"],
                json.dumps(actor["emails"]),
                json.dumps(actor["crypto_wallets"]),
                json.dumps(actor["infra_iocs"]),
                json.dumps(actor["writing_samples"]),
                json.dumps(actor["activity_hours"]),
                actor["notes"],
                actor["severity"],
                now,
            ),
        )
        _upsert_node(
            conn,
            GLOBAL_WORKSPACE,
            actor["id"],
            actor["primary_alias"],
            "ThreatActor",
            90.0 if actor["severity"] == "CRITICAL" else 75.0,
            {"category": actor["category"], "region": actor["origin_region"]},
            now,
        )
        for alias in actor["aliases"][:2]:
            aid = f"alias:{alias}"
            _upsert_node(conn, GLOBAL_WORKSPACE, aid, alias, "Alias", 55.0, {}, now)
            _upsert_edge(conn, GLOBAL_WORKSPACE, actor["id"], aid, "KNOWN_ALIAS", 0.9, "Corpus Intel", "seed", now)
        for wallet in actor["crypto_wallets"]:
            wid = f"wallet:{wallet}"
            _upsert_node(conn, GLOBAL_WORKSPACE, wid, wallet[:14] + "...", "CryptoWallet", 70.0, {"address": wallet}, now)
            _upsert_edge(conn, GLOBAL_WORKSPACE, actor["id"], wid, "CONTROLS_WALLET", 0.95, "Historical Attribution", "seed", now)
        for aid_id in actor["infra_iocs"].get("analytics_ids", []):
            gid = f"analytics:{aid_id}"
            _upsert_node(conn, GLOBAL_WORKSPACE, gid, aid_id, "AnalyticsID", 85.0, {"tracker": aid_id}, now)
            _upsert_edge(conn, GLOBAL_WORKSPACE, actor["id"], gid, "SHARED_ANALYTICS_ID", 0.92, "Historical Opsec Leak", "seed", now)
        for fhash in actor["infra_iocs"].get("favicon_hashes", []):
            fid = f"favicon:{fhash}"
            _upsert_node(conn, GLOBAL_WORKSPACE, fid, f"mmh3:{fhash}", "FaviconHash", 70.0, {"hash": fhash}, now)
            _upsert_edge(conn, GLOBAL_WORKSPACE, actor["id"], fid, "USED_FAVICON", 0.85, "Shodan Favicon Fingerprint", "seed", now)
        if actor["pgp_fingerprint"]:
            pid = f"pgp:{actor['pgp_fingerprint']}"
            _upsert_node(conn, GLOBAL_WORKSPACE, pid, actor["pgp_fingerprint"][:16] + "...", "PGPKey", 80.0, {"fingerprint": actor["pgp_fingerprint"]}, now)
            _upsert_edge(conn, GLOBAL_WORKSPACE, actor["id"], pid, "SIGNS_WITH_PGP", 0.98, "PGP Identity Key", "seed", now)


def _upsert_node(
    conn: sqlite3.Connection,
    workspace_id: str,
    node_id: str,
    label: str,
    node_type: str,
    risk_score: float,
    metadata: dict[str, Any],
    now: str,
) -> None:
    conn.execute(
        """
        INSERT INTO graph_nodes (workspace_id, id, label, node_type, risk_score, metadata_json, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(workspace_id, id) DO UPDATE SET
            label=excluded.label,
            risk_score=MAX(graph_nodes.risk_score, excluded.risk_score),
            metadata_json=excluded.metadata_json,
            updated_at=excluded.updated_at
        """,
        (workspace_id, node_id, label, node_type, risk_score, json.dumps(metadata), now),
    )


def _upsert_edge(
    conn: sqlite3.Connection,
    workspace_id: str,
    source: str,
    target: str,
    relation: str,
    weight: float,
    evidence: str,
    investigation_id: str,
    now: str,
) -> None:
    edge_id = f"{source}__{relation}__{target}"
    conn.execute(
        """
        INSERT INTO graph_edges (workspace_id, id, source, target, relation, weight, evidence, investigation_id, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(workspace_id, id) DO UPDATE SET
            weight=MAX(graph_edges.weight, excluded.weight),
            evidence=excluded.evidence,
            updated_at=excluded.updated_at
        """,
        (workspace_id, edge_id, source, target, relation, weight, evidence, investigation_id, now),
    )


def list_actors(workspace_id: str = "default") -> list[dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM threat_actors WHERE workspace_id IN (?, ?) ORDER BY created_at DESC",
            (GLOBAL_WORKSPACE, workspace_id),
        ).fetchall()
        return [_row_to_actor(r) for r in rows]


def get_actor(actor_id: str, workspace_id: str = "default") -> dict[str, Any] | None:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM threat_actors WHERE id = ? AND workspace_id IN (?, ?)",
            (actor_id, GLOBAL_WORKSPACE, workspace_id),
        ).fetchone()
        return _row_to_actor(row) if row else None


def create_actor(actor: dict[str, Any], workspace_id: str = "default") -> dict[str, Any]:
    now = utc_now_iso()
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO threat_actors (
                id, workspace_id, primary_alias, aliases_json, category, origin_region,
                expected_utc_offset, pgp_fingerprint, emails_json,
                crypto_wallets_json, infra_iocs_json, writing_samples_json,
                activity_hours_json, notes, severity, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                actor["id"],
                workspace_id,
                actor["primary_alias"],
                json.dumps(actor.get("aliases", [])),
                actor.get("category", "Suspected Actor"),
                actor.get("origin_region", "Unknown"),
                actor.get("expected_utc_offset"),
                actor.get("pgp_fingerprint", ""),
                json.dumps(actor.get("emails", [])),
                json.dumps(actor.get("crypto_wallets", [])),
                json.dumps(actor.get("infra_iocs", {})),
                json.dumps(actor.get("writing_samples", [])),
                json.dumps(actor.get("activity_hours", [])),
                actor.get("notes", ""),
                actor.get("severity", "HIGH"),
                now,
            ),
        )
        _upsert_node(
            conn,
            workspace_id,
            actor["id"],
            actor["primary_alias"],
            "ThreatActor",
            75.0,
            {"category": actor.get("category", "")},
            now,
        )
    return get_actor(actor["id"], workspace_id)  # type: ignore[return-value]


def save_investigation(inv: dict[str, Any], workspace_id: str = "default") -> None:
    now = utc_now_iso()
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO investigations (
                id, workspace_id, title, target_type, target_value, status,
                attribution_score, confidence_tier, top_candidate_id,
                top_candidate_alias, summary, results_json, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                status=excluded.status,
                attribution_score=excluded.attribution_score,
                confidence_tier=excluded.confidence_tier,
                top_candidate_id=excluded.top_candidate_id,
                top_candidate_alias=excluded.top_candidate_alias,
                summary=excluded.summary,
                results_json=excluded.results_json,
                updated_at=excluded.updated_at
            """,
            (
                inv["id"],
                workspace_id,
                inv["title"],
                inv["target_type"],
                inv["target_value"],
                inv.get("status", "completed"),
                inv.get("attribution_score", 0.0),
                inv.get("confidence_tier", "LOW"),
                inv.get("top_candidate_id"),
                inv.get("top_candidate_alias"),
                inv.get("summary", ""),
                json.dumps(inv.get("results", {})),
                inv.get("created_at", now),
                now,
            ),
        )


def list_investigations(workspace_id: str = "default") -> list[dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM investigations WHERE workspace_id = ? ORDER BY updated_at DESC",
            (workspace_id,),
        ).fetchall()
        out = []
        for r in rows:
            out.append(
                {
                    "id": r["id"],
                    "title": r["title"],
                    "target_type": r["target_type"],
                    "target_value": r["target_value"],
                    "status": r["status"],
                    "attribution_score": r["attribution_score"],
                    "confidence_tier": r["confidence_tier"],
                    "top_candidate_id": r["top_candidate_id"],
                    "top_candidate_alias": r["top_candidate_alias"],
                    "summary": r["summary"],
                    "results": json.loads(r["results_json"]),
                    "created_at": r["created_at"],
                    "updated_at": r["updated_at"],
                }
            )
        return out


def get_investigation(inv_id: str, workspace_id: str = "default") -> dict[str, Any] | None:
    with get_conn() as conn:
        r = conn.execute(
            "SELECT * FROM investigations WHERE id = ? AND workspace_id = ?",
            (inv_id, workspace_id),
        ).fetchone()
        if not r:
            return None
        return {
            "id": r["id"],
            "title": r["title"],
            "target_type": r["target_type"],
            "target_value": r["target_value"],
            "status": r["status"],
            "attribution_score": r["attribution_score"],
            "confidence_tier": r["confidence_tier"],
            "top_candidate_id": r["top_candidate_id"],
            "top_candidate_alias": r["top_candidate_alias"],
            "summary": r["summary"],
            "results": json.loads(r["results_json"]),
            "created_at": r["created_at"],
            "updated_at": r["updated_at"],
        }


def delete_investigation(inv_id: str, workspace_id: str = "default") -> bool:
    """Delete a saved investigation in this workspace and prune exclusive graph entities."""
    with get_conn() as conn:
        cur = conn.execute(
            "DELETE FROM investigations WHERE id = ? AND workspace_id = ?",
            (inv_id, workspace_id),
        )
        if cur.rowcount == 0:
            return False
        conn.execute(
            "DELETE FROM graph_edges WHERE workspace_id = ? AND investigation_id = ?",
            (workspace_id, inv_id),
        )
        conn.execute(
            "DELETE FROM graph_nodes WHERE workspace_id = ? AND id = ?",
            (workspace_id, f"case:{inv_id}"),
        )
        conn.execute(
            """
            DELETE FROM graph_nodes
            WHERE workspace_id = ?
              AND node_type != 'ThreatActor'
              AND id NOT IN (
                  SELECT source FROM graph_edges WHERE workspace_id = ?
                  UNION
                  SELECT target FROM graph_edges WHERE workspace_id = ?
              )
            """,
            (workspace_id, workspace_id, workspace_id),
        )
        return True


def clear_investigations(workspace_id: str = "default") -> int:
    """Delete all saved investigations for this workspace and reset its graph additions."""
    with get_conn() as conn:
        cur = conn.execute("DELETE FROM investigations WHERE workspace_id = ?", (workspace_id,))
        deleted_count = cur.rowcount
        conn.execute("DELETE FROM graph_edges WHERE workspace_id = ?", (workspace_id,))
        conn.execute(
            "DELETE FROM graph_nodes WHERE workspace_id = ? AND node_type != 'ThreatActor'",
            (workspace_id,),
        )
        return deleted_count


def add_graph_elements(
    nodes: list[dict[str, Any]],
    edges: list[dict[str, Any]],
    investigation_id: str,
    workspace_id: str = "default",
) -> None:
    now = utc_now_iso()
    with get_conn() as conn:
        for n in nodes:
            _upsert_node(
                conn,
                workspace_id,
                n["id"],
                n["label"],
                n["node_type"],
                float(n.get("risk_score", 50.0)),
                n.get("metadata", {}),
                now,
            )
        for e in edges:
            _upsert_edge(
                conn,
                workspace_id,
                e["source"],
                e["target"],
                e["relation"],
                float(e.get("weight", 0.7)),
                e.get("evidence", ""),
                investigation_id,
                now,
            )


def load_graph(workspace_id: str = "default") -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Load global seeded corpus graph merged with this device workspace's own entities."""
    with get_conn() as conn:
        nrows = conn.execute(
            "SELECT * FROM graph_nodes WHERE workspace_id IN (?, ?)",
            (GLOBAL_WORKSPACE, workspace_id),
        ).fetchall()
        erows = conn.execute(
            "SELECT * FROM graph_edges WHERE workspace_id IN (?, ?)",
            (GLOBAL_WORKSPACE, workspace_id),
        ).fetchall()

        node_map: dict[str, dict[str, Any]] = {}
        for r in nrows:
            nid = r["id"]
            cand = {
                "id": nid,
                "label": r["label"],
                "node_type": r["node_type"],
                "risk_score": r["risk_score"],
                "metadata": json.loads(r["metadata_json"]),
            }
            if nid in node_map:
                node_map[nid]["risk_score"] = max(node_map[nid]["risk_score"], cand["risk_score"])
            else:
                node_map[nid] = cand

        edge_map: dict[str, dict[str, Any]] = {}
        for r in erows:
            eid = r["id"]
            edge_map[eid] = {
                "id": eid,
                "source": r["source"],
                "target": r["target"],
                "relation": r["relation"],
                "weight": r["weight"],
                "evidence": r["evidence"],
                "investigation_id": r["investigation_id"],
            }
        return list(node_map.values()), list(edge_map.values())
