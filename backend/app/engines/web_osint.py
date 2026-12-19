"""Real-time Web, Clearnet, and .onion OSINT / OPSEC Leak Extraction Engine."""

from __future__ import annotations

import base64
import hashlib
import re
import socket
import ssl
from typing import Any
from urllib.parse import urljoin, urlparse

import dns.resolver
import httpx
from bs4 import BeautifulSoup, Comment
from cryptography import x509
from cryptography.hazmat.backends import default_backend
from cryptography.hazmat.primitives import hashes

from .infra_intel import (
    detect_tech_stack,
    grade_security_headers,
    lookup_ct_subdomains,
    lookup_ip_rdap,
    lookup_rdap_domain,
)


def murmurhash3_x86_32(data: bytes, seed: int = 0) -> int:
    """Pure-Python MurmurHash3 x86 32-bit signed hash (matches Shodan mmh3.hash)."""
    c1 = 0xCC9E2D51
    c2 = 0x1B873593
    length = len(data)
    h1 = seed & 0xFFFFFFFF
    nblocks = length // 4

    for i in range(nblocks):
        idx = i * 4
        k1 = (
            data[idx]
            | (data[idx + 1] << 8)
            | (data[idx + 2] << 16)
            | (data[idx + 3] << 24)
        )
        k1 = (k1 * c1) & 0xFFFFFFFF
        k1 = ((k1 << 15) | (k1 >> 17)) & 0xFFFFFFFF
        k1 = (k1 * c2) & 0xFFFFFFFF

        h1 ^= k1
        h1 = ((h1 << 13) | (h1 >> 19)) & 0xFFFFFFFF
        h1 = (h1 * 5 + 0xE6546B64) & 0xFFFFFFFF

    tail_index = nblocks * 4
    k1 = 0
    rem = length & 3
    if rem >= 3:
        k1 ^= data[tail_index + 2] << 16
    if rem >= 2:
        k1 ^= data[tail_index + 1] << 8
    if rem >= 1:
        k1 ^= data[tail_index]
        k1 = (k1 * c1) & 0xFFFFFFFF
        k1 = ((k1 << 15) | (k1 >> 17)) & 0xFFFFFFFF
        k1 = (k1 * c2) & 0xFFFFFFFF
        h1 ^= k1

    h1 ^= length
    h1 ^= h1 >> 16
    h1 = (h1 * 0x85EBCA6B) & 0xFFFFFFFF
    h1 ^= h1 >> 13
    h1 = (h1 * 0xC2B2AE35) & 0xFFFFFFFF
    h1 ^= h1 >> 16

    if h1 & 0x80000000:
        return h1 - 0x100000000
    return h1


def compute_shodan_favicon_hash(favicon_bytes: bytes) -> int:
    """Compute Shodan-compatible base64-wrapped MurmurHash3 favicon hash."""
    b64 = base64.encodebytes(favicon_bytes)  # inserts \n every 76 chars like Python codecs.encode(..., 'base64')
    return murmurhash3_x86_32(b64, 0)


# IOC Regexes
EMAIL_RE = re.compile(r"\b[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,24}\b")
IPV4_RE = re.compile(
    r"\b(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\b"
)
ONION_RE = re.compile(r"\b[a-z2-7]{56}\.onion\b|\b[a-z2-7]{16}\.onion\b", re.IGNORECASE)
GA_UA_RE = re.compile(r"\bUA-\d{4,10}-\d{1,4}\b")
GA_G4_RE = re.compile(r"\bG-[A-Z0-9]{8,12}\b")
GTM_RE = re.compile(r"\bGTM-[A-Z0-9]{6,10}\b")
ADSENSE_RE = re.compile(r"\bpub-\d{10,20}\b")
BTC_RE = re.compile(r"\b(?:bc1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{25,62}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})\b")
ETH_RE = re.compile(r"\b0x[a-fA-F0-9]{40}\b")
XMR_RE = re.compile(r"\b4[0-9AB][1-9A-HJ-NP-Za-km-z]{93}\b")
PGP_FP_RE = re.compile(r"\b(?:[A-F0-9]{4}[\s:]?){9}[A-F0-9]{4}\b")
TELEGRAM_RE = re.compile(r"(?:https?://)?(?:t\.me|telegram\.me)/([a-zA-Z0-9_]{4,32})", re.IGNORECASE)
GITHUB_RE = re.compile(r"(?:https?://)?github\.com/([a-zA-Z0-9\-]{2,39})", re.IGNORECASE)
JABBER_RE = re.compile(r"\b[a-zA-Z0-9._\-]+@(?:exploit\.im|xmpp\.jp|jabber\.[a-z.]+|thesecure\.biz|cock\.li|onionmail\.org)\b", re.IGNORECASE)
AWS_KEY_RE = re.compile(r"\bAKIA[0-9A-Z]{16}\b")


def _is_private_ip(ip: str) -> bool:
    parts = [int(p) for p in ip.split(".")]
    if parts[0] == 10:
        return True
    if parts[0] == 172 and 16 <= parts[1] <= 31:
        return True
    if parts[0] == 192 and parts[1] == 168:
        return True
    if parts[0] == 127:
        return True
    return False


def extract_iocs_from_text(text: str) -> dict[str, Any]:
    emails = sorted(set(EMAIL_RE.findall(text)))
    ips = sorted(set(IPV4_RE.findall(text)))
    private_ips = [ip for ip in ips if _is_private_ip(ip)]
    public_ips = [ip for ip in ips if not _is_private_ip(ip)]
    onions = sorted(set(m.lower() for m in ONION_RE.findall(text)))
    analytics_ids = sorted(
        set(GA_UA_RE.findall(text) + GA_G4_RE.findall(text) + GTM_RE.findall(text) + ADSENSE_RE.findall(text))
    )
    btc = sorted(set(BTC_RE.findall(text)))
    eth = sorted(set(ETH_RE.findall(text)))
    xmr = sorted(set(XMR_RE.findall(text)))
    telegram_handles = sorted(set(TELEGRAM_RE.findall(text)))
    github_handles = sorted(set(GITHUB_RE.findall(text)))
    jabber_ids = sorted(set(JABBER_RE.findall(text)))
    aws_keys = sorted(set(AWS_KEY_RE.findall(text)))
    pgp_fps = sorted(set(re.sub(r"[\s:]", "", m).upper() for m in PGP_FP_RE.findall(text)))

    return {
        "emails": emails[:40],
        "private_ips": private_ips[:25],
        "public_ips": public_ips[:25],
        "onion_links": onions[:30],
        "analytics_ids": analytics_ids[:20],
        "crypto_addresses": sorted(set(btc + eth + xmr))[:30],
        "telegram_handles": telegram_handles[:20],
        "github_handles": github_handles[:20],
        "jabber_ids": jabber_ids[:20],
        "aws_keys": aws_keys[:10],
        "pgp_fingerprints": pgp_fps[:15],
    }


def inspect_tls_certificate(hostname: str, port: int = 443, timeout: float = 6.0) -> dict[str, Any]:
    """Fetch and parse live X.509 TLS certificate from target host."""
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    try:
        with socket.create_connection((hostname, port), timeout=timeout) as sock:
            with ctx.wrap_socket(sock, server_hostname=hostname) as ssock:
                der_cert = ssock.getpeercert(binary_form=True)
                cipher = ssock.cipher()
                tls_version = ssock.version()
        if not der_cert:
            return {"available": False, "error": "No peer certificate returned"}
        cert = x509.load_der_x509_certificate(der_cert, default_backend())
        san_list: list[str] = []
        try:
            san_ext = cert.extensions.get_extension_for_class(x509.SubjectAlternativeName)
            san_list = [str(name) for name in san_ext.value.get_values_for_type(x509.DNSName)]
        except x509.ExtensionNotFound:
            pass

        subject = {attr.oid._name: attr.value for attr in cert.subject}
        issuer = {attr.oid._name: attr.value for attr in cert.issuer}
        sha256_fp = cert.fingerprint(hashes.SHA256()).hex().upper()
        pub_key = cert.public_key()
        key_size = getattr(pub_key, "key_size", None)

        return {
            "available": True,
            "tls_version": tls_version,
            "cipher": cipher[0] if cipher else None,
            "subject": subject,
            "issuer": issuer,
            "san_domains": san_list[:40],
            "not_before": cert.not_valid_before_utc.isoformat(),
            "not_after": cert.not_valid_after_utc.isoformat(),
            "serial_number": hex(cert.serial_number),
            "sha256_fingerprint": sha256_fp,
            "key_size": key_size,
            "opsec_risk": (
                "HIGH - Multiple SAN domains exposed on single certificate"
                if len(san_list) > 3
                else "LOW"
            ),
        }
    except Exception as exc:
        return {"available": False, "error": str(exc)}


def inspect_dns_records(hostname: str) -> dict[str, Any]:
    """Perform live DNS record reconnaissance (A, AAAA, MX, NS, TXT, CNAME)."""
    if hostname.endswith(".onion"):
        return {"available": False, "reason": ".onion hidden service has no public DNS"}
    try:
        socket.inet_aton(hostname)
        return {"available": False, "reason": "Target is already an IPv4 address"}
    except OSError:
        pass

    records: dict[str, list[str]] = {}
    resolver = dns.resolver.Resolver()
    resolver.lifetime = 4.0
    resolver.timeout = 2.5
    for rtype in ("A", "AAAA", "MX", "NS", "TXT", "CNAME"):
        try:
            answers = resolver.resolve(hostname, rtype)
            records[rtype] = [str(rdata).strip('"') for rdata in answers][:15]
        except Exception:
            records[rtype] = []

    txt_leaks = [
        txt
        for txt in records.get("TXT", [])
        if any(
            marker in txt.lower()
            for marker in ("google-site-verification", "v=spf1", "facebook-domain", "yandex", "keybase", "protonmail", "include:")
        )
    ]
    return {
        "available": True,
        "hostname": hostname,
        "records": records,
        "verification_and_spf_leaks": txt_leaks,
    }


def analyze_html_document(html: str, source_url: str = "uploaded://document") -> dict[str, Any]:
    """Extract structural fingerprints, comments, scripts, trackers, and IOCs from HTML."""
    soup = BeautifulSoup(html, "lxml")
    title = soup.title.string.strip() if soup.title and soup.title.string else ""
    metas: dict[str, str] = {}
    for m in soup.find_all("meta"):
        name = m.get("name") or m.get("property") or m.get("http-equiv")
        content = m.get("content")
        if name and content:
            metas[str(name).lower()] = str(content)[:200]

    comments = [str(c).strip() for c in soup.find_all(string=lambda t: isinstance(t, Comment)) if str(c).strip()]
    scripts = [s.get("src") for s in soup.find_all("script") if s.get("src")]
    stylesheets = [l.get("href") for l in soup.find_all("link", rel="stylesheet") if l.get("href")]

    # Favicon URL detection
    favicon_href = None
    for l in soup.find_all("link"):
        rel = " ".join(l.get("rel", [])).lower() if isinstance(l.get("rel"), list) else str(l.get("rel", "")).lower()
        if "icon" in rel and l.get("href"):
            favicon_href = str(l.get("href"))
            break

    # DOM structural fingerprint (sequence of tag names)
    tag_seq = "|".join(tag.name for tag in soup.find_all(True)[:350])
    dom_hash = hashlib.sha256(tag_seq.encode("utf-8")).hexdigest()[:16]

    # Visible text for stylometry
    for bad in soup(["script", "style", "noscript"]):
        bad.decompose()
    visible_text = " ".join(soup.get_text(" ", strip=True).split())

    iocs = extract_iocs_from_text(html)

    # External host leaks in scripts/links
    parsed_src = urlparse(source_url)
    base_host = parsed_src.hostname or ""
    external_hosts: set[str] = set()
    for asset_url in scripts + stylesheets:
        full = urljoin(source_url, str(asset_url))
        h = urlparse(full).hostname
        if h and h != base_host:
            external_hosts.add(h)

    return {
        "title": title,
        "meta_tags": metas,
        "generator": metas.get("generator"),
        "author": metas.get("author"),
        "html_comments": comments[:25],
        "script_count": len(scripts),
        "external_asset_hosts": sorted(external_hosts)[:30],
        "favicon_href": favicon_href,
        "dom_fingerprint": dom_hash,
        "visible_text": visible_text[:15000],
        "visible_text_length": len(visible_text),
        "iocs": iocs,
    }


async def scan_website(url: str, use_tor_proxy: bool = False, probe_opsec_paths: bool = True) -> dict[str, Any]:
    """Perform comprehensive live OSINT & OPSEC leak scan on a clearnet or .onion URL."""
    normalized_url = url.strip()
    if not normalized_url.startswith(("http://", "https://")):
        normalized_url = f"http://{normalized_url}" if ".onion" in normalized_url else f"https://{normalized_url}"

    parsed = urlparse(normalized_url)
    hostname = parsed.hostname or ""
    port = parsed.port or (443 if parsed.scheme == "https" else 80)
    is_onion = hostname.endswith(".onion")

    proxy_url = "socks5h://127.0.0.1:9050" if (use_tor_proxy or is_onion) else None
    client_kwargs: dict[str, Any] = {
        "timeout": httpx.Timeout(12.0, connect=8.0),
        "follow_redirects": True,
        "verify": False,
        "headers": {
            "User-Agent": "TraceX-CTI/2.0 (Defensive Forensic OSINT Analyzer)"
        },
    }
    if proxy_url:
        client_kwargs["proxy"] = proxy_url

    dns_info = inspect_dns_records(hostname)
    tls_info = (
        inspect_tls_certificate(hostname, port)
        if parsed.scheme == "https" and not is_onion
        else {"available": False, "reason": "Non-HTTPS or .onion target"}
    )

    opsec_findings: list[dict[str, str]] = []
    http_result: dict[str, Any] = {"reachable": False}
    favicon_info: dict[str, Any] = {"available": False}
    html_analysis: dict[str, Any] = {}
    probed_paths: dict[str, Any] = {}
    tech_stack: list[dict[str, str]] = []
    security_grade: dict[str, Any] = {"score": 0, "grade": "N/A", "headers": []}

    try:
        async with httpx.AsyncClient(**client_kwargs) as client:
            resp = await client.get(normalized_url)
            resp_headers = {k.lower(): v for k, v in resp.headers.items()}
            tech_stack = detect_tech_stack(resp_headers, resp.text)
            security_grade = grade_security_headers(resp_headers)
            header_leaks: dict[str, str] = {}
            for interesting in (
                "server",
                "x-powered-by",
                "via",
                "x-forwarded-for",
                "x-real-ip",
                "cf-ray",
                "etag",
                "x-generator",
                "x-aspnet-version",
                "date",
                "last-modified",
                "access-control-allow-origin",
                "content-security-policy",
            ):
                if interesting in resp_headers:
                    header_leaks[interesting] = resp_headers[interesting]

            if "server" in header_leaks:
                opsec_findings.append(
                    {
                        "severity": "MEDIUM",
                        "category": "Server Banner Leak",
                        "detail": f"Exposed Server header: {header_leaks['server']}",
                    }
                )
            if "x-powered-by" in header_leaks:
                opsec_findings.append(
                    {
                        "severity": "MEDIUM",
                        "category": "Stack Fingerprint Leak",
                        "detail": f"Exposed X-Powered-By: {header_leaks['x-powered-by']}",
                    }
                )
            if "x-real-ip" in header_leaks or "x-forwarded-for" in header_leaks:
                opsec_findings.append(
                    {
                        "severity": "CRITICAL",
                        "category": "Origin IP Header Leak",
                        "detail": "Proxy forwarding IP header present in HTTP response",
                    }
                )
            if header_leaks.get("access-control-allow-origin") == "*":
                opsec_findings.append(
                    {
                        "severity": "LOW",
                        "category": "Permissive CORS",
                        "detail": "Access-Control-Allow-Origin: * allows cross-origin scraping",
                    }
                )

            http_result = {
                "reachable": True,
                "final_url": str(resp.url),
                "status_code": resp.status_code,
                "elapsed_ms": round(resp.elapsed.total_seconds() * 1000, 1) if resp.elapsed else None,
                "content_type": resp_headers.get("content-type", ""),
                "content_length": len(resp.content),
                "sha256_body": hashlib.sha256(resp.content).hexdigest(),
                "headers": header_leaks,
                "cookies": [c.name for c in resp.cookies.jar],
            }

            html_analysis = analyze_html_document(resp.text, str(resp.url))
            iocs = html_analysis.get("iocs", {})

            if iocs.get("analytics_ids"):
                opsec_findings.append(
                    {
                        "severity": "CRITICAL",
                        "category": "Analytics / Ad Tracker Leak",
                        "detail": f"Shared tracking IDs found: {', '.join(iocs['analytics_ids'])}",
                    }
                )
            if iocs.get("private_ips") or iocs.get("public_ips"):
                opsec_findings.append(
                    {
                        "severity": "HIGH",
                        "category": "Embedded IP Leak",
                        "detail": f"IPs in source: {', '.join(iocs.get('private_ips', []) + iocs.get('public_ips', []))}",
                    }
                )
            if iocs.get("emails"):
                opsec_findings.append(
                    {
                        "severity": "HIGH",
                        "category": "Email Address Leak",
                        "detail": f"Emails discovered: {', '.join(iocs['emails'][:5])}",
                    }
                )
            if html_analysis.get("html_comments"):
                opsec_findings.append(
                    {
                        "severity": "MEDIUM",
                        "category": "Developer HTML Comments",
                        "detail": f"{len(html_analysis['html_comments'])} HTML comments extracted",
                    }
                )
            if iocs.get("aws_keys"):
                opsec_findings.append(
                    {
                        "severity": "CRITICAL",
                        "category": "Cloud Credential Leak",
                        "detail": f"AWS Access Key pattern detected: {', '.join(iocs['aws_keys'])}",
                    }
                )

            # Fetch favicon for Shodan MurmurHash3 fingerprint
            fav_target = urljoin(str(resp.url), html_analysis.get("favicon_href") or "/favicon.ico")
            try:
                fav_resp = await client.get(fav_target)
                if fav_resp.status_code == 200 and len(fav_resp.content) > 0:
                    mmh3_hash = compute_shodan_favicon_hash(fav_resp.content)
                    favicon_info = {
                        "available": True,
                        "url": str(fav_resp.url),
                        "bytes": len(fav_resp.content),
                        "sha256": hashlib.sha256(fav_resp.content).hexdigest()[:16],
                        "shodan_mmh3_hash": mmh3_hash,
                        "shodan_query": f"http.favicon.hash:{mmh3_hash}",
                    }
            except Exception as exc:
                favicon_info = {"available": False, "error": str(exc)}

            # Probe well-known OPSEC paths
            if probe_opsec_paths:
                for path in ("/robots.txt", "/.well-known/security.txt"):
                    try:
                        pr = await client.get(urljoin(str(resp.url), path))
                        if pr.status_code == 200 and len(pr.text.strip()) > 0 and "<html" not in pr.text[:200].lower():
                            probed_paths[path] = pr.text[:1500]
                    except Exception:
                        pass

    except Exception as exc:
        err_msg = str(exc)
        if is_onion and ("10061" in err_msg or "connect" in err_msg.lower() or "socks" in err_msg.lower()):
            err_msg = (
                f"Tor SOCKS5 proxy (127.0.0.1:9050) not reachable for .onion target ({err_msg}). "
                "Start Tor service or provide raw HTML/text dump for offline forensic analysis."
            )
        http_result = {"reachable": False, "error": err_msg}

    if tls_info.get("available") and len(tls_info.get("san_domains", [])) > 1:
        opsec_findings.append(
            {
                "severity": "HIGH",
                "category": "TLS SAN Co-Hosting Exposure",
                "detail": f"Certificate covers {len(tls_info['san_domains'])} domains: {', '.join(tls_info['san_domains'][:4])}",
            }
        )
    if dns_info.get("verification_and_spf_leaks"):
        opsec_findings.append(
            {
                "severity": "MEDIUM",
                "category": "DNS TXT Ownership / Mail Leak",
                "detail": f"TXT records expose verification/SPF: {', '.join(dns_info['verification_and_spf_leaks'][:3])}",
            }
        )

    # Enrich with RDAP domain, primary IP ASN/Org, and Certificate Transparency subdomains
    rdap_domain = await lookup_rdap_domain(hostname) if not is_onion else {"available": False}
    ct_logs = await lookup_ct_subdomains(hostname) if not is_onion else {"available": False, "subdomains": []}
    a_records = (dns_info.get("records") or {}).get("A", [])
    ip_asn = await lookup_ip_rdap(a_records[0]) if a_records else {"available": False}

    if ct_logs.get("high_interest_subdomains"):
        opsec_findings.append(
            {
                "severity": "MEDIUM",
                "category": "Certificate Transparency Subdomain Exposure",
                "detail": f"CT logs reveal sensitive subdomains: {', '.join(ct_logs['high_interest_subdomains'][:4])}",
            }
        )

    opsec_score = min(
        100,
        sum(
            {"CRITICAL": 28, "HIGH": 18, "MEDIUM": 10, "LOW": 5}.get(f["severity"], 5)
            for f in opsec_findings
        ),
    )

    return {
        "target_url": normalized_url,
        "hostname": hostname,
        "is_onion": is_onion,
        "http": http_result,
        "tls": tls_info,
        "dns": dns_info,
        "rdap": rdap_domain,
        "ip_asn": ip_asn,
        "ct_logs": ct_logs,
        "tech_stack": tech_stack,
        "security_posture": security_grade,
        "favicon": favicon_info,
        "html_analysis": html_analysis,
        "probed_paths": probed_paths,
        "opsec_findings": opsec_findings,
        "opsec_exposure_score": opsec_score,
    }
