"""Infrastructure Intelligence: RDAP/WHOIS, ASN/IP Geo, Certificate Transparency (crt.sh), Tech Stack & Security Grading."""

from __future__ import annotations

import ipaddress
import re
from typing import Any
from urllib.parse import urlparse

import httpx

SECURITY_HEADERS = [
    ("strict-transport-security", "HSTS", 20),
    ("content-security-policy", "CSP", 25),
    ("x-frame-options", "X-Frame-Options", 15),
    ("x-content-type-options", "X-Content-Type-Options", 15),
    ("referrer-policy", "Referrer-Policy", 15),
    ("permissions-policy", "Permissions-Policy", 10),
]


def _registrable_domain(hostname: str) -> str:
    parts = [p for p in hostname.lower().split(".") if p]
    if len(parts) <= 2:
        return hostname.lower()
    # Handle common two-level ccTLDs like .co.uk, .co.in, .org.uk
    if parts[-2] in ("co", "org", "gov", "ac", "net", "edu") and len(parts[-1]) == 2 and len(parts) >= 3:
        return ".".join(parts[-3:])
    return ".".join(parts[-2:])


def detect_tech_stack(headers: dict[str, str], html: str) -> list[dict[str, str]]:
    """Fingerprint server, CDN, framework, CMS, and tracker stack from headers & HTML."""
    stack: list[dict[str, str]] = []
    seen: set[str] = set()

    def add(name: str, category: str) -> None:
        if name not in seen:
            seen.add(name)
            stack.append({"name": name, "category": category})

    srv = headers.get("server", "").lower()
    xpb = headers.get("x-powered-by", "").lower()
    all_hdrs = " ".join(f"{k}:{v}" for k, v in headers.items()).lower()
    low_html = html[:60000].lower()

    if "cloudflare" in srv or "cf-ray" in headers:
        add("Cloudflare", "CDN / WAF")
    if "fastly" in all_hdrs or "x-served-by" in headers and "cache-" in headers.get("x-served-by", "").lower():
        add("Fastly", "CDN")
    if "nginx" in srv:
        add("Nginx", "Web Server")
    if "apache" in srv:
        add("Apache HTTPD", "Web Server")
    if "microsoft-iis" in srv:
        add("Microsoft IIS", "Web Server")
    if "openresty" in srv:
        add("OpenResty", "Web Server")
    if "php" in xpb or ".php" in low_html:
        add("PHP", "Backend")
    if "express" in xpb:
        add("Express.js", "Backend")
    if "asp.net" in xpb or "__viewstate" in low_html:
        add("ASP.NET", "Backend")
    if "wp-content" in low_html or "wordpress" in low_html:
        add("WordPress", "CMS")
    if "__next_data__" in low_html or "/_next/" in low_html:
        add("Next.js", "Frontend")
    if "data-reactroot" in low_html or "react" in low_html:
        add("React", "Frontend")
    if "vue" in low_html or "data-v-" in low_html:
        add("Vue.js", "Frontend")
    if "bootstrap" in low_html:
        add("Bootstrap", "UI")
    if "jquery" in low_html:
        add("jQuery", "JS Lib")
    if "googletagmanager.com" in low_html or "gtm-" in low_html:
        add("Google Tag Manager", "Analytics")
    if "google-analytics.com" in low_html or "gtag(" in low_html:
        add("Google Analytics", "Analytics")
    if "onion-location" in headers:
        add("Tor Onion-Location", "Privacy/Onion")

    return stack


def grade_security_headers(headers: dict[str, str]) -> dict[str, Any]:
    """Evaluate HTTP security posture (grade A+ to F)."""
    score = 0
    details: list[dict[str, Any]] = []
    for hdr_key, label, weight in SECURITY_HEADERS:
        present = hdr_key in headers and bool(headers[hdr_key].strip())
        if present:
            score += weight
        details.append({"header": label, "present": present, "value": headers.get(hdr_key, "")[:120]})

    grade = (
        "A+" if score >= 95 else
        "A" if score >= 80 else
        "B" if score >= 65 else
        "C" if score >= 45 else
        "D" if score >= 25 else "F"
    )
    return {"score": score, "grade": grade, "headers": details}


async def lookup_rdap_domain(hostname: str) -> dict[str, Any]:
    """Query public RDAP registration data for a domain."""
    if not hostname or hostname.endswith(".onion"):
        return {"available": False, "reason": "No RDAP for .onion"}
    try:
        ipaddress.ip_address(hostname)
        return {"available": False, "reason": "Target is raw IP"}
    except ValueError:
        pass

    domain = _registrable_domain(hostname)
    try:
        async with httpx.AsyncClient(timeout=7.0, follow_redirects=True) as client:
            r = await client.get(f"https://rdap.org/domain/{domain}")
            if r.status_code != 200:
                return {"available": False, "domain": domain, "status_code": r.status_code}
            d = r.json()
            events = {ev.get("eventAction"): ev.get("eventDate") for ev in d.get("events", [])}
            nameservers = [ns.get("ldhName") for ns in d.get("nameservers", []) if ns.get("ldhName")]
            registrar = None
            abuse_email = None
            for ent in d.get("entities", []):
                roles = ent.get("roles", [])
                vcard = (ent.get("vcardArray") or [None, []])[1]
                for item in vcard:
                    if isinstance(item, list) and len(item) >= 4:
                        if item[0] == "fn" and "registrar" in roles:
                            registrar = item[3]
                        if item[0] == "email" and ("abuse" in roles or not abuse_email):
                            abuse_email = item[3]
                for sub in ent.get("entities", []):
                    svcard = (sub.get("vcardArray") or [None, []])[1]
                    for item in svcard:
                        if isinstance(item, list) and len(item) >= 4 and item[0] == "email":
                            abuse_email = abuse_email or item[3]
            return {
                "available": True,
                "domain": domain,
                "registrar": registrar,
                "registered_at": events.get("registration"),
                "expires_at": events.get("expiration"),
                "last_changed": events.get("last changed"),
                "status": d.get("status", [])[:6],
                "nameservers": nameservers[:8],
                "abuse_email": abuse_email,
            }
    except Exception as exc:
        return {"available": False, "domain": domain, "error": str(exc)}


async def lookup_ip_rdap(ip: str) -> dict[str, Any]:
    """Query public RDAP network/ASN ownership for an IPv4/IPv6 address."""
    try:
        async with httpx.AsyncClient(timeout=6.0, follow_redirects=True) as client:
            r = await client.get(f"https://rdap.org/ip/{ip}")
            if r.status_code != 200:
                return {"ip": ip, "available": False}
            d = r.json()
            org_name = d.get("name")
            for ent in d.get("entities", []):
                vcard = (ent.get("vcardArray") or [None, []])[1]
                for item in vcard:
                    if isinstance(item, list) and len(item) >= 4 and item[0] == "fn":
                        org_name = item[3]
                        break
            return {
                "ip": ip,
                "available": True,
                "handle": d.get("handle"),
                "org_name": org_name,
                "country": d.get("country"),
                "cidr": d.get("cidr0_cidrs", [{}])[0] if d.get("cidr0_cidrs") else None,
                "start_address": d.get("startAddress"),
                "end_address": d.get("endAddress"),
            }
    except Exception as exc:
        return {"ip": ip, "available": False, "error": str(exc)}


async def lookup_ct_subdomains(hostname: str) -> dict[str, Any]:
    """Query crt.sh Certificate Transparency logs for historical certs & subdomains."""
    if not hostname or hostname.endswith(".onion"):
        return {"available": False, "subdomains": []}
    try:
        ipaddress.ip_address(hostname)
        return {"available": False, "subdomains": []}
    except ValueError:
        pass

    domain = _registrable_domain(hostname)
    try:
        async with httpx.AsyncClient(timeout=9.0) as client:
            r = await client.get(f"https://crt.sh/?q=%25.{domain}&output=json")
            if r.status_code != 200:
                return {"available": False, "domain": domain, "subdomains": []}
            rows = r.json()
            subs: set[str] = set()
            issuers: set[str] = set()
            for row in rows[:250]:
                nv = row.get("name_value", "")
                for line in nv.splitlines():
                    clean = line.strip().lower().lstrip("*.")
                    if clean and domain in clean:
                        subs.add(clean)
                iss = row.get("issuer_name", "")
                m = re.search(r"O=([^,]+)", iss)
                if m:
                    issuers.add(m.group(1).strip())
            sorted_subs = sorted(subs)
            interesting = [
                s for s in sorted_subs
                if any(k in s for k in ("admin", "dev", "staging", "test", "mail", "vpn", "api", "panel", "cpanel", "internal"))
            ]
            return {
                "available": True,
                "domain": domain,
                "total_unique_subdomains": len(sorted_subs),
                "subdomains": sorted_subs[:40],
                "high_interest_subdomains": interesting[:15],
                "historical_cas": sorted(issuers)[:10],
            }
    except Exception as exc:
        return {"available": False, "domain": domain, "error": str(exc), "subdomains": []}
