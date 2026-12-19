# TraceX — Dark Web Threat Actor De-anonymization & Computer Vision Forensics (SIH 2026)

**Live Cloud App:** https://tracex-production-7565309b.up.railway.app  
**Smart India Hackathon (SIH) 2026 — Problem Statement `SIH26151` (Dark Web Threat Actor De-anonymization)**  
**Team Leader:** Paras Kharbanda · Bennett University (B.Tech CSE)

Multi-modal forensic attribution, **Computer Vision image forensics**, and cyber threat intelligence platform combining **8 analytical & ML engines** with a monochrome obsidian-ice 3D WebGL workbench, **per-device isolated sessions**, and an interactive **Multi-Hop NetworkX Knowledge Graph**.

---

## Core Engines & Capabilities (8/8 Live)
1. **Web, Clearnet & `.onion` OSINT + RDAP + CT Logs** (`web_osint.py`, `infra_intel.py`): Live HTTP header inspection, Security Header Grading (`A+`–`F`), Tech Stack Fingerprinting, X.509 TLS cert & SAN extraction, DNS (`A/AAAA/MX/NS/TXT/CNAME`), RDAP domain & IP ASN/CIDR lookups, `crt.sh` Certificate Transparency subdomains, Shodan MurmurHash3 favicon hashing, and Tor SOCKS5 (`127.0.0.1:9050`) routing.
2. **ML Stylometry & Authorship Attribution** (`stylometry.py`): `scikit-learn` Character (`3–5`) + Word (`1–2`) TF-IDF `FeatureUnion`, balanced `LogisticRegression`, centroid cosine similarity, **Burrows' Delta** (48 function words), dialect markers, and Pairwise Authorship Verification.
3. **Temporal & Circadian Timezone Engine** (`temporal.py`): 24h UTC activity histogram, 6h sleep-trough detection, circular cross-correlation against 12 global timezones (`UTC+5:30 IST`, `UTC+3`, etc.), and bot vs. human cadence CV.
4. **Cryptocurrency Checksum & Co-Spend Forensics** (`crypto_forensics.py`): Pure-Python Base58Check (`BTC`/`TRX`), BIP-173/350 Bech32/Bech32m (`bc1q`/`bc1p`), custom Keccak-256 EIP-55 (`ETH`) validation + live Mempool.space telemetry & Common-Input-Ownership co-spend clustering.
5. **PGP RFC-4880, Email, Entropy & Steganography Forensics** (`artifact_forensics.py`): RFC-4880 PGP packet parser (creation UTC, algorithm, V4 fingerprint, UIDs), `.eml` Received-hop/timezone leak parser, EXIF GPS DMS-to-decimal extraction, Shannon Entropy (`0–8.0`), and RGB LSB stego anomaly checks.
6. **Alias Mutation & Cross-Platform OSINT** (`alias_correlator.py`): Leet normalization, Jaro-Winkler + Soundex similarity scoring, and live GitHub / Keybase / Gravatar lookups.
7. **Multi-Modal Attribution Fusion & 2D/3D Knowledge Graph** (`attribution_graph.py`): Normalized modality weights with Noisy-OR hard-identifier boost, **NetworkX PageRank centrality**, **1-Hop / 2-Hop Ego Matrix**, shortest attribution path tracing, edge/weight filters, Bridge Pivot detection, and interactive **3D WebGL Constellation** (`KnowledgeGraph3D.tsx`).
8. **Computer Vision Forensics Studio** (`vision_forensics.py`, `VisionStudio.tsx`):
   - **Error Level Analysis (ELA):** Compression residual (`Q=90`) amplification & `8×8` block variance tamper localization heatmap.
   - **64-Bit Perceptual Hashing:** `2D-DCT pHash`, horizontal gradient `dHash`, and mean `aHash` Hamming matcher.
   - **Sobel HOG & 2D FFT Spectrum:** 12-bin edge orientation histograms, Laplacian focus metric, radial Nyquist spectral roll-off (`synthetic_or_rendered_score`), 4-quadrant PRNU sensor noise anisotropy, and **LSB Bit-Plane 0** visual extraction.
   - **Dual-Image Visual Clone Matcher:** Composite **SSIM + pHash + dHash + HOG Cosine** correlation with pixel-aligned structural difference preview.

---

## Key UI & Platform Highlights
- **Sculptural 3D Entry Intro (`ThreeEntrySplash.tsx`) & 3D Gyroscope Hero (`CyberSentinelHero3D.tsx`)** with built-in 1-click **Quick Trace** auto-detecting URLs, `.onion` links, crypto wallets, and handles.
- **Architectural Obsidian Column & Signal Filament Canvas (`StageCanvas.tsx`)** + **6-Engine Live Readiness Matrix** & client-side IOC pre-scanner.
- **Per-Device Workspace Isolation (`X-TraceX-Workspace`):** Every user's searches, saved dossiers, custom actor enrollments, and Knowledge Graph additions stay completely private to their own browser/device.
- **Complete Technical PDF Guide:** See [`docs/TraceX_Complete_Technical_Guide.pdf`](docs/TraceX_Complete_Technical_Guide.pdf).

---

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

# 3. Verify automated tests (9/9 passing)
cd backend && ../.venv/Scripts/pytest -v && cd ..

# 4. Start TraceX (or double-click start_tracex.bat on Windows)
cd backend && ../.venv/Scripts/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```
Then open **`http://127.0.0.1:8000`**.

### Option 3 — Docker
```bash
docker build -t tracex-sih2026 .
docker run -p 7860:7860 tracex-sih2026
```
