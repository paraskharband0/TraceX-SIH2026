"""Temporal & Circadian Timezone Attribution Engine."""

from __future__ import annotations

import math
import re
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from typing import Any

# Idealized local human waking-work activity weight by local hour 0..23
# Low during sleep (01:00 - 06:59), rising 08:00 - 23:00
LOCAL_AWAKE_TEMPLATE = [
    0.25, 0.10, 0.05, 0.04, 0.05, 0.08,
    0.18, 0.42, 0.72, 0.88, 0.95, 0.98,
    0.94, 0.96, 1.00, 0.98, 0.95, 0.92,
    0.88, 0.85, 0.82, 0.76, 0.62, 0.42,
]

TIMEZONE_CATALOG: list[tuple[float, str]] = [
    (-8.0, "UTC-8 (US Pacific / PST)"),
    (-5.0, "UTC-5 (US Eastern / EST)"),
    (-3.0, "UTC-3 (Brazil / Argentina)"),
    (0.0, "UTC+0 (UK / West Africa)"),
    (1.0, "UTC+1 (Central/Western Europe / CET)"),
    (2.0, "UTC+2 (Eastern Europe / EET)"),
    (3.0, "UTC+3 (Moscow / Middle East)"),
    (5.5, "UTC+5:30 (India / South Asia / IST)"),
    (7.0, "UTC+7 (Southeast Asia)"),
    (8.0, "UTC+8 (China / Singapore / HK)"),
    (9.0, "UTC+9 (Japan / Korea)"),
    (10.0, "UTC+10 (Australia East)"),
]


def parse_timestamps(raw_items: list[str]) -> tuple[list[datetime], list[str]]:
    """Parse ISO-8601, RFC-2822 email dates, HH:MM UTC, or bare hour strings."""
    parsed_dts: list[datetime] = []
    explicit_tz_offsets: list[str] = []

    for item in raw_items:
        s = item.strip()
        if not s:
            continue
        # Bare integer hour 0..23
        if re.fullmatch(r"\d{1,2}", s) and 0 <= int(s) <= 23:
            parsed_dts.append(datetime(2026, 1, 1, int(s), 0, tzinfo=timezone.utc))
            continue
        # HH:MM
        m_hm = re.fullmatch(r"(\d{1,2}):(\d{2})(?::(\d{2}))?", s)
        if m_hm:
            h, mn = int(m_hm.group(1)), int(m_hm.group(2))
            if 0 <= h <= 23 and 0 <= mn <= 59:
                parsed_dts.append(datetime(2026, 1, 1, h, mn, tzinfo=timezone.utc))
                continue
        # ISO-8601
        try:
            iso = s.replace("Z", "+00:00")
            dt = datetime.fromisoformat(iso)
            if dt.tzinfo is not None:
                offset = dt.utcoffset()
                if offset is not None and offset.total_seconds() != 0:
                    hrs = offset.total_seconds() / 3600.0
                    explicit_tz_offsets.append(f"UTC{hrs:+.1f}")
                dt_utc = dt.astimezone(timezone.utc)
            else:
                dt_utc = dt.replace(tzinfo=timezone.utc)
            parsed_dts.append(dt_utc)
            continue
        except Exception:
            pass
        # RFC-2822 email Date header
        try:
            dt = parsedate_to_datetime(s)
            if dt.tzinfo is not None:
                offset = dt.utcoffset()
                if offset is not None and offset.total_seconds() != 0:
                    hrs = offset.total_seconds() / 3600.0
                    explicit_tz_offsets.append(f"UTC{hrs:+.1f}")
                dt_utc = dt.astimezone(timezone.utc)
            else:
                dt_utc = dt.replace(tzinfo=timezone.utc)
            parsed_dts.append(dt_utc)
        except Exception:
            pass

    return parsed_dts, sorted(set(explicit_tz_offsets))


def _cosine_24(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0 or nb == 0:
        return 0.0
    return dot / (na * nb)


def analyze_temporal_pattern(
    raw_timestamps: list[str],
    actors: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Infer timezone, sleep window, automation burstiness, and actor overlap."""
    dts, explicit_offsets = parse_timestamps(raw_timestamps)
    if not dts:
        return {
            "analyzed": False,
            "reason": "No valid timestamps provided.",
            "hourly_utc_histogram": [0] * 24,
            "top_timezones": [],
            "actor_matches": [],
        }

    hist = [0] * 24
    for dt in dts:
        hist[dt.hour] += 1

    total = len(dts)
    norm_hist = [h / total for h in hist]

    # Identify sleep trough (lowest 6-hour contiguous UTC window)
    best_trough_start = 0
    best_trough_sum = float("inf")
    for start in range(24):
        s = sum(norm_hist[(start + k) % 24] for k in range(6))
        if s < best_trough_sum:
            best_trough_sum = s
            best_trough_start = start
    trough_end = (best_trough_start + 6) % 24

    # Cross-correlate against global timezone circadian curves
    tz_scores: list[dict[str, Any]] = []
    for offset, label in TIMEZONE_CATALOG:
        # Map each UTC hour u -> local hour (u + offset) mod 24
        expected_utc = []
        for u in range(24):
            local_h = (u + offset) % 24
            h_low = int(math.floor(local_h)) % 24
            h_high = (h_low + 1) % 24
            frac = local_h - math.floor(local_h)
            val = LOCAL_AWAKE_TEMPLATE[h_low] * (1.0 - frac) + LOCAL_AWAKE_TEMPLATE[h_high] * frac
            expected_utc.append(val)
        corr = _cosine_24(norm_hist, expected_utc)
        tz_scores.append(
            {
                "utc_offset": offset,
                "label": label,
                "confidence": round(corr * 100.0, 2),
            }
        )
    tz_scores.sort(key=lambda x: x["confidence"], reverse=True)

    # Burstiness / Automation check if >= 3 distinct full datetimes
    sorted_dts = sorted(dts)
    deltas = [
        (sorted_dts[i + 1] - sorted_dts[i]).total_seconds()
        for i in range(len(sorted_dts) - 1)
        if (sorted_dts[i + 1] - sorted_dts[i]).total_seconds() > 0
    ]
    automation_risk = "INSUFFICIENT_DATA"
    cv = None
    if len(deltas) >= 3:
        mean_d = sum(deltas) / len(deltas)
        std_d = math.sqrt(sum((d - mean_d) ** 2 for d in deltas) / len(deltas))
        cv = round(std_d / max(1.0, mean_d), 3)
        automation_risk = "LIKELY_AUTOMATED_BOT" if cv < 0.25 else "HUMAN_OPERATOR_CADENCE"

    # Match against corpus actors' activity_hours
    actor_matches: list[dict[str, Any]] = []
    if actors:
        for actor in actors:
            ah = actor.get("activity_hours", [])
            if not ah:
                continue
            ahist = [0.0] * 24
            for h in ah:
                if 0 <= int(h) <= 23:
                    ahist[int(h)] += 1.0
            sim = _cosine_24(norm_hist, ahist)
            # Bonus if top timezone aligns with actor expected_utc_offset
            tz_bonus = 0.0
            if actor.get("expected_utc_offset") is not None and tz_scores:
                if abs(tz_scores[0]["utc_offset"] - float(actor["expected_utc_offset"])) <= 1.5:
                    tz_bonus = 12.0
            score = min(98.0, sim * 88.0 + tz_bonus)
            actor_matches.append(
                {
                    "actor_id": actor["id"],
                    "primary_alias": actor["primary_alias"],
                    "expected_utc_offset": actor.get("expected_utc_offset"),
                    "temporal_similarity": round(score, 2),
                }
            )
        actor_matches.sort(key=lambda x: x["temporal_similarity"], reverse=True)

    return {
        "analyzed": True,
        "sample_count": total,
        "hourly_utc_histogram": hist,
        "inferred_sleep_window_utc": f"{best_trough_start:02d}:00 - {trough_end:02d}:00 UTC",
        "explicit_header_offsets": explicit_offsets,
        "top_timezones": tz_scores[:4],
        "inter_arrival_cv": cv,
        "operator_behavior": automation_risk,
        "actor_matches": actor_matches,
    }
