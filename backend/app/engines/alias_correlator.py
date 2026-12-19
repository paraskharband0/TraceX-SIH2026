"""Username / Alias Mutation, Similarity & Cross-Platform OSINT Correlation Engine."""

from __future__ import annotations

import hashlib
import re
from typing import Any

import httpx

LEET_MAP = str.maketrans({"0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s"})


def normalize_handle(handle: str) -> str:
    s = handle.strip().lower().translate(LEET_MAP)
    return re.sub(r"[^a-z0-9]", "", s)


def jaro_winkler(s1: str, s2: str) -> float:
    if s1 == s2:
        return 1.0
    len1, len2 = len(s1), len(s2)
    if len1 == 0 or len2 == 0:
        return 0.0
    max_dist = max(0, max(len1, len2) // 2 - 1)
    m1 = [False] * len1
    m2 = [False] * len2
    matches = 0
    for i in range(len1):
        start = max(0, i - max_dist)
        end = min(i + max_dist + 1, len2)
        for j in range(start, end):
            if not m2[j] and s1[i] == s2[j]:
                m1[i] = True
                m2[j] = True
                matches += 1
                break
    if matches == 0:
        return 0.0
    t = 0
    k = 0
    for i in range(len1):
        if m1[i]:
            while not m2[k]:
                k += 1
            if s1[i] != s2[k]:
                t += 1
            k += 1
    jaro = (matches / len1 + matches / len2 + (matches - t / 2) / matches) / 3.0
    prefix = 0
    for i in range(min(4, len1, len2)):
        if s1[i] == s2[i]:
            prefix += 1
        else:
            break
    return jaro + 0.1 * prefix * (1.0 - jaro)


def soundex(word: str) -> str:
    clean = re.sub(r"[^a-z]", "", word.lower())
    if not clean:
        return ""
    codes = {
        "b": "1", "f": "1", "p": "1", "v": "1",
        "c": "2", "g": "2", "j": "2", "k": "2", "q": "2", "s": "2", "x": "2", "z": "2",
        "d": "3", "t": "3",
        "l": "4",
        "m": "5", "n": "5",
        "r": "6",
    }
    first = clean[0].upper()
    encoded = [codes.get(c, "0") for c in clean[1:]]
    dedup = []
    prev = codes.get(clean[0], "")
    for c in encoded:
        if c != "0" and c != prev:
            dedup.append(c)
        prev = c
    return (first + "".join(dedup) + "000")[:4]


def generate_handle_mutations(alias: str) -> list[str]:
    raw = alias.strip().lower()
    if not raw:
        return []
    base = re.sub(r"[^a-z0-9_.-]", "", raw)
    stripped = re.sub(r"[\d_.-]+$", "", base)
    norm = normalize_handle(base)
    candidates = {
        base,
        norm,
        base.replace("_", "."),
        base.replace(".", "_"),
        base.replace("_", ""),
        stripped,
        f"{stripped}_dev" if stripped else "",
        f"{stripped}_sec" if stripped else "",
        f"{stripped}99" if stripped else "",
        base.replace("o", "0").replace("e", "3").replace("a", "4"),
    }
    return sorted(c for c in candidates if len(c) >= 3)[:12]


async def check_public_osint_presence(alias: str, emails: list[str] | None = None) -> list[dict[str, Any]]:
    """Non-intrusive public API checks on GitHub, Keybase, and Gravatar."""
    findings: list[dict[str, Any]] = []
    clean_alias = re.sub(r"[^a-zA-Z0-9\-_.]", "", alias.strip())
    if not clean_alias:
        return findings

    async with httpx.AsyncClient(timeout=6.0, headers={"User-Agent": "TraceX-CTI/2.0"}) as client:
        # 1. GitHub public user API
        gh_handle = re.sub(r"[^a-zA-Z0-9\-]", "", clean_alias)
        if gh_handle:
            try:
                r = await client.get(f"https://api.github.com/users/{gh_handle}")
                if r.status_code == 200:
                    d = r.json()
                    findings.append(
                        {
                            "platform": "GitHub",
                            "handle": gh_handle,
                            "exists": True,
                            "url": d.get("html_url"),
                            "details": {
                                "name": d.get("name"),
                                "location": d.get("location"),
                                "company": d.get("company"),
                                "bio": d.get("bio"),
                                "public_repos": d.get("public_repos"),
                                "created_at": d.get("created_at"),
                            },
                        }
                    )
                elif r.status_code == 404:
                    findings.append({"platform": "GitHub", "handle": gh_handle, "exists": False})
            except Exception as exc:
                findings.append({"platform": "GitHub", "handle": gh_handle, "exists": None, "error": str(exc)})

        # 2. Keybase public lookup
        kb_handle = re.sub(r"[^a-zA-Z0-9_]", "", clean_alias.lower())
        if kb_handle:
            try:
                r = await client.get(f"https://keybase.io/_/api/1.0/user/lookup.json?usernames={kb_handle}")
                if r.status_code == 200:
                    them = r.json().get("them") or []
                    if them and them[0]:
                        u = them[0]
                        proofs = [p.get("presentation_group") for p in u.get("proofs_summary", {}).get("all", [])]
                        findings.append(
                            {
                                "platform": "Keybase",
                                "handle": kb_handle,
                                "exists": True,
                                "url": f"https://keybase.io/{kb_handle}",
                                "details": {"proofs": proofs[:8]},
                            }
                        )
                    else:
                        findings.append({"platform": "Keybase", "handle": kb_handle, "exists": False})
            except Exception as exc:
                findings.append({"platform": "Keybase", "handle": kb_handle, "exists": None, "error": str(exc)})

        # 3. Gravatar MD5 profile check for discovered emails
        for em in (emails or [])[:3]:
            md5_hash = hashlib.md5(em.strip().lower().encode("utf-8")).hexdigest()
            try:
                r = await client.get(f"https://en.gravatar.com/{md5_hash}.json")
                if r.status_code == 200:
                    entry = (r.json().get("entry") or [{}])[0]
                    findings.append(
                        {
                            "platform": "Gravatar",
                            "handle": em,
                            "exists": True,
                            "url": entry.get("profileUrl"),
                            "details": {
                                "displayName": entry.get("displayName"),
                                "preferredUsername": entry.get("preferredUsername"),
                                "currentLocation": entry.get("currentLocation"),
                            },
                        }
                    )
            except Exception:
                pass

    return findings


async def correlate_alias(
    alias: str,
    actors: list[dict[str, Any]],
    emails: list[str] | None = None,
    live_osint_lookup: bool = True,
) -> dict[str, Any]:
    """Correlate an alias against known threat actor handles + mutations + optional live OSINT."""
    clean = alias.strip()
    if not clean:
        return {"analyzed": False, "matches": [], "mutations": [], "osint_checks": []}

    q_norm = normalize_handle(clean)
    q_sdx = soundex(q_norm)
    q_tokens = set(re.findall(r"[a-z]{3,}", q_norm))

    matches: list[dict[str, Any]] = []
    for actor in actors:
        all_names = [actor["primary_alias"]] + list(actor.get("aliases", []))
        best_score = 0.0
        best_ref = actor["primary_alias"]
        best_reason = ""
        for ref in all_names:
            r_norm = normalize_handle(ref)
            jw = jaro_winkler(q_norm, r_norm)
            sdx_bonus = 0.12 if (q_sdx and q_sdx == soundex(r_norm)) else 0.0
            sub_bonus = 0.15 if (len(q_norm) >= 4 and (q_norm in r_norm or r_norm in q_norm)) else 0.0
            r_tokens = set(re.findall(r"[a-z]{3,}", r_norm))
            tok_jaccard = (
                len(q_tokens & r_tokens) / max(1, len(q_tokens | r_tokens))
                if q_tokens and r_tokens
                else 0.0
            )
            score = min(1.0, 0.65 * jw + 0.20 * tok_jaccard + sdx_bonus + sub_bonus)
            if q_norm == r_norm:
                score = 1.0
                reason = f"Exact normalized match to '{ref}'"
            elif sub_bonus > 0:
                reason = f"Substring & leet-normalized overlap with '{ref}'"
            elif sdx_bonus > 0:
                reason = f"Phonetic Soundex + Jaro-Winkler match to '{ref}'"
            else:
                reason = f"Lexical similarity to '{ref}'"

            if score > best_score:
                best_score = score
                best_ref = ref
                best_reason = reason

        matches.append(
            {
                "actor_id": actor["id"],
                "primary_alias": actor["primary_alias"],
                "matched_handle": best_ref,
                "similarity_score": round(best_score * 100.0, 2),
                "reason": best_reason,
            }
        )

    matches.sort(key=lambda m: m["similarity_score"], reverse=True)
    osint_checks = await check_public_osint_presence(clean, emails) if live_osint_lookup else []

    return {
        "analyzed": True,
        "query_alias": clean,
        "normalized": q_norm,
        "soundex": q_sdx,
        "mutations": generate_handle_mutations(clean),
        "matches": matches,
        "osint_checks": osint_checks,
    }
