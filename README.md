# TraceX v2.0 — Dark Web Threat Actor De-anonymization Platform (SIH 2026)

**Live Deployment:** https://tracex-production-7565309b.up.railway.app  
**Smart India Hackathon (SIH) 2026 — Problem Statement `SIH26151` (Dark Web Threat Actor De-anonymization)**  
**Team Leader:** Paras Kharbanda (Bennett University)

Multi-modal forensic attribution and threat intelligence platform combining **7 real analytical & ML engines** with an interactive Cyber Threat Intelligence UI and a NetworkX persistent Knowledge Graph.

## Engines Implemented
1. **Web, Clearnet & `.onion` OSINT + RDAP + CT Logs** (`web_osint.py`, `infra_intel.py`): Live HTTP headers, Security Header Grading (`A+`–`F`), Tech Stack Fingerprinting, X.509 TLS cert & SAN inspection, DNS (`A/AAAA/MX/NS/TXT/CNAME`), RDAP domain & IP ASN/Geo lookup, `crt.sh` Certificate Transparency subdomain discovery, Shodan MurmurHash3 favicon hashing, and optional Tor SOCKS5 (`127.0.0.1:9050`).
2. **ML Stylometry & Authorship Attribution** (`stylometry.py`): `scikit-learn` Character (`3–5`) + Word (`1–2`) TF-IDF `FeatureUnion`, calibrated `LogisticRegression`, centroid cosine similarity, Burrows' Delta, and Pairwise Authorship Verification.
3. **Temporal & Circadian Timezone Engine** (`temporal.py`): 24h UTC heatmap, sleep-trough detection, circular cross-correlation against 12 global timezones (`UTC+5:30 IST`, etc.), and bot vs. human cadence scoring.
4. **Cryptocurrency Forensics** (`crypto_forensics.py`): Base58Check, Bech32/Bech32m, and pure-Python Keccak-256 EIP-55 validation + live Mempool.space BTC lookup & Common-Input-Ownership co-spend clustering.
5. **PGP RFC-4880, Email, Entropy & Steganography Forensics** (`artifact_forensics.py`): PGP public-key packet decoder, `.eml` hop/timezone parser, EXIF GPS/software extractor, byte-level Shannon Entropy, and RGB LSB Steganography anomaly detector.
6. **Alias Mutation & Cross-Platform OSINT** (`alias_correlator.py`): Jaro-Winkler, Soundex, leet normalization, and live GitHub / Keybase / Gravatar checks.
7. **Multi-Modal Attribution Fusion & NetworkX Knowledge Graph** (`attribution_graph.py`): Explainable evidence chains, SQLite + NetworkX PageRank graph, Site-vs-Site Mirror Comparer, Instant IOC Sweeper, and Markdown/JSON dossier export.

## Quick Start

### Option 1 — Live Hosted App (Zero Setup)
Open **`https://tracex-production-7565309b.up.railway.app`** in any desktop or mobile browser.

### Option 2 — Run Locally (Windows / Linux / macOS)
```bash
# 1. Build frontend
cd frontend && npm install && npm run build && cd ..

# 2. Setup Python backend environment
python -m venv .venv
# Windows: .venv\Scripts\pip install -r backend/requirements.txt
# Linux/macOS: .venv/bin/pip install -r backend/requirements.txt

# 3. Start TraceX (or double-click start_tracex.bat on Windows)
cd backend && ../.venv/Scripts/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```
Then open **`http://127.0.0.1:8000`** on your PC (or `http://<your-wifi-ip>:8000` on mobile).

### Option 3 — Docker
```bash
docker build -t tracex-sih2026 .
docker run -p 7860:7860 tracex-sih2026
```
