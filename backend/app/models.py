"""Pydantic request and response schemas for ShadowTrace."""

from __future__ import annotations

from typing import Any
from pydantic import BaseModel, Field


class FullInvestigationRequest(BaseModel):
    title: str = Field(default="Untitled Investigation", max_length=160)
    target_url: str | None = Field(default=None, description="Live clearnet or .onion URL to analyze")
    raw_html_or_text: str | None = Field(default=None, description="Threat actor post, ransom note, forum dump, or raw HTML")
    alias: str | None = Field(default=None, description="Suspected handle / username")
    crypto_addresses: list[str] = Field(default_factory=list, description="Explicit BTC/ETH/XMR/TRX/SOL addresses")
    pgp_key_or_block: str | None = Field(default=None, description="ASCII-armored PGP public key or signed block")
    timestamps: list[str] = Field(default_factory=list, description="ISO-8601 timestamps or HH:MM UTC strings")
    email_headers_or_raw: str | None = Field(default=None, description="Raw email headers or .eml text")
    use_tor_proxy: bool = Field(default=False, description="Route .onion or web fetch through local Tor SOCKS5 (127.0.0.1:9050)")
    live_blockchain_lookup: bool = Field(default=True, description="Query public blockchain APIs for BTC/ETH telemetry")
    live_osint_lookup: bool = Field(default=True, description="Check public GitHub/Keybase/Gravatar presence for aliases")


class WebScanRequest(BaseModel):
    url: str
    use_tor_proxy: bool = False
    probe_opsec_paths: bool = True


class StylometryCompareRequest(BaseModel):
    text_a: str
    text_b: str | None = None


class TemporalAnalyzeRequest(BaseModel):
    timestamps: list[str]


class CryptoAnalyzeRequest(BaseModel):
    addresses: list[str]
    live_lookup: bool = True


class AliasAnalyzeRequest(BaseModel):
    alias: str
    live_osint_lookup: bool = True


class IocSweepRequest(BaseModel):
    text: str


class CompareSitesRequest(BaseModel):
    url_a: str
    url_b: str
    use_tor_proxy: bool = False


class CreateActorRequest(BaseModel):
    primary_alias: str
    aliases: list[str] = Field(default_factory=list)
    category: str = "Suspected Threat Actor"
    origin_region: str = "Unknown"
    expected_utc_offset: float | None = None
    pgp_fingerprint: str = ""
    emails: list[str] = Field(default_factory=list)
    crypto_wallets: list[str] = Field(default_factory=list)
    writing_samples: list[str] = Field(default_factory=list)
    activity_hours: list[int] = Field(default_factory=list)
    notes: str = ""
    severity: str = "HIGH"


class EngineStatus(BaseModel):
    name: str
    status: str
    details: dict[str, Any] = Field(default_factory=dict)
