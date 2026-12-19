"""Computer Vision Forensics & Visual Attribution Engine.

Implements multi-modal digital image forensics using NumPy, SciPy, and Pillow:
- Error Level Analysis (ELA) compression residual & tamper localization heatmap
- 2D-DCT Perceptual Hash (pHash), Difference Hash (dHash), and Average Hash (aHash)
- 2D Sobel Edge Gradient Magnitude & 12-bin Edge Orientation Descriptor (HOG-lite)
- 2D FFT Radial Power Spectrum & High-Frequency Sensor Noise PRNU Residual Analysis
- LSB Bit-Plane 0 Steganalysis Visual Map & Structural Similarity (SSIM) Image Matching
"""

from __future__ import annotations

import base64
import io
import math
from typing import Any

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
from scipy.fftpack import dct
from scipy.ndimage import gaussian_filter, sobel

from .artifact_forensics import analyze_image_stego_lsb, compute_shannon_entropy


def _encode_png_b64(img: Image.Image) -> str:
    """Serialize a Pillow Image as a data-URI PNG string."""
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def _load_rgb_capped(image_bytes: bytes, max_dim: int = 720) -> tuple[Image.Image, int, int]:
    """Decode bytes into RGB Pillow Image, returning (resized_rgb, orig_w, orig_h)."""
    raw = Image.open(io.BytesIO(image_bytes))
    orig_w, orig_h = raw.size
    rgb = raw.convert("RGB")
    if max(rgb.size) > max_dim:
        rgb.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
    return rgb, orig_w, orig_h


def _bits_to_hex(bits: np.ndarray) -> str:
    """Pack a 64-element boolean array into a 16-char lowercase hex string."""
    packed = np.packbits(bits.astype(np.uint8).flatten()[:64])
    return packed.tobytes().hex()


def hamming_distance_hex(h1: str, h2: str) -> int:
    """Compute exact bitwise Hamming distance between two equal-length hex hashes."""
    if not h1 or not h2 or len(h1) != len(h2):
        return 64
    return (int(h1, 16) ^ int(h2, 16)).bit_count()


def compute_perceptual_hashes(rgb: Image.Image) -> dict[str, str]:
    """Compute 64-bit 2D-DCT pHash, gradient dHash, and mean aHash signatures."""
    # pHash: 32x32 grayscale -> 2D DCT -> top-left 8x8 low-frequency block (excluding DC)
    gray32 = np.asarray(rgb.convert("L").resize((32, 32), Image.Resampling.LANCZOS), dtype=np.float64)
    dct_rows = dct(gray32, type=2, axis=0, norm="ortho")
    dct_2d = dct(dct_rows, type=2, axis=1, norm="ortho")
    low_freq = dct_2d[:8, :8].flatten()
    ac_median = float(np.median(low_freq[1:]))
    phash_bits = low_freq > ac_median

    # dHash: 9x8 grayscale horizontal gradient comparison
    gray9x8 = np.asarray(rgb.convert("L").resize((9, 8), Image.Resampling.LANCZOS), dtype=np.float64)
    dhash_bits = (gray9x8[:, 1:] > gray9x8[:, :-1]).flatten()

    # aHash: 8x8 grayscale thresholded at mean
    gray8x8 = np.asarray(rgb.convert("L").resize((8, 8), Image.Resampling.LANCZOS), dtype=np.float64)
    ahash_bits = (gray8x8 > float(np.mean(gray8x8))).flatten()

    return {
        "phash": _bits_to_hex(phash_bits),
        "dhash": _bits_to_hex(dhash_bits),
        "ahash": _bits_to_hex(ahash_bits),
    }


def compute_ela_forensics(rgb: Image.Image, quality: int = 90) -> dict[str, Any]:
    """Run Error Level Analysis (ELA) to reveal compression inconsistencies and spliced overlays."""
    buf = io.BytesIO()
    rgb.save(buf, format="JPEG", quality=quality)
    buf.seek(0)
    recompressed = Image.open(buf).convert("RGB")

    diff = ImageChops.difference(rgb, recompressed)
    arr = np.asarray(diff, dtype=np.float32)  # H x W x 3
    mag = np.mean(arr, axis=2)  # H x W grayscale ELA energy

    max_val = float(np.max(mag)) or 1.0
    mean_ela = float(np.mean(mag))
    std_ela = float(np.std(mag))
    p99 = float(np.percentile(mag, 99))

    # Compute 8x8 spatial block energy dispersion to localize edited zones
    h, w = mag.shape
    bh, bw = max(1, h // 8), max(1, w // 8)
    block_means = []
    suspicious_regions: list[dict[str, Any]] = []
    for by in range(8):
        for bx in range(8):
            patch = mag[by * bh:(by + 1) * bh, bx * bw:(bx + 1) * bw]
            if patch.size == 0:
                continue
            pm = float(np.mean(patch))
            block_means.append(pm)
            if pm > mean_ela + 2.1 * max(0.35, std_ela):
                suspicious_regions.append(
                    {
                        "grid_x": bx,
                        "grid_y": by,
                        "x_pct": round((bx / 8) * 100, 1),
                        "y_pct": round((by / 8) * 100, 1),
                        "energy": round(pm, 2),
                    }
                )

    block_arr = np.array(block_means, dtype=np.float64) if block_means else np.array([0.0])
    cv_blocks = float(np.std(block_arr) / (np.mean(block_arr) + 1e-6))

    # Amplified cool glacier-to-bright monochrome heatmap (zero yellow/red clash)
    norm = np.clip((arr / max(8.0, p99)) * 255.0, 0, 255)
    # Tint into cool ice-blue/white intensity map
    intensity = np.mean(norm, axis=2)
    heatmap_rgb = np.zeros((h, w, 3), dtype=np.uint8)
    heatmap_rgb[..., 0] = np.clip(intensity * 0.55 + norm[..., 0] * 0.35, 0, 255).astype(np.uint8)
    heatmap_rgb[..., 1] = np.clip(intensity * 0.85 + norm[..., 1] * 0.15, 0, 255).astype(np.uint8)
    heatmap_rgb[..., 2] = np.clip(intensity * 1.15, 0, 255).astype(np.uint8)
    ela_img = Image.fromarray(heatmap_rgb, mode="RGB")

    # Tamper score combines block variance anisotropy + extreme high-percentile spikes
    tamper_score = min(98.5, max(2.0, cv_blocks * 42.0 + max(0.0, p99 - mean_ela * 2.4) * 1.8))

    return {
        "mean_error": round(mean_ela, 3),
        "std_error": round(std_ela, 3),
        "p99_peak": round(p99, 3),
        "block_anisotropy_cv": round(cv_blocks, 3),
        "tamper_probability": round(tamper_score, 1),
        "verdict": (
            "LOCALIZED MANIPULATION / COMPOSITE DETECTED"
            if tamper_score >= 62
            else "MODERATE RE-ENCODING VARIANCE"
            if tamper_score >= 35
            else "CONSISTENT SINGLE-CAPTURE COMPRESSION"
        ),
        "suspicious_regions": suspicious_regions[:8],
        "heatmap_png": _encode_png_b64(ela_img),
    }


def compute_sobel_hog_descriptor(rgb: Image.Image) -> dict[str, Any]:
    """Extract 2D Sobel edge gradient map, edge density, Laplacian sharpness, and 12-bin orientation vector."""
    gray = np.asarray(rgb.convert("L"), dtype=np.float64)
    gx = sobel(gray, axis=1, mode="reflect")
    gy = sobel(gray, axis=0, mode="reflect")
    mag = np.hypot(gx, gy)
    ang = (np.degrees(np.arctan2(gy, gx)) + 180.0) % 180.0  # Unsigned 0..180 deg

    # 12-bin L2-normalized Edge Orientation Histogram
    hist, _ = np.histogram(ang.flatten(), bins=12, range=(0.0, 180.0), weights=mag.flatten())
    norm = float(np.linalg.norm(hist)) or 1.0
    hog_vec = [round(float(v / norm), 4) for v in hist]

    # Laplacian focus / sharpness variance (9x9 Sobel surrogate)
    lap = np.abs(sobel(gx, axis=1) + sobel(gy, axis=0))
    sharpness = float(np.var(lap))
    edge_density = float(np.mean(mag > np.percentile(mag, 78)))

    # Render crisp ice-cyan Sobel edge visualization
    mag_vis = np.clip((mag / (float(np.percentile(mag, 98.5)) + 1e-6)) * 255.0, 0, 255)
    h, w = mag_vis.shape
    edge_rgb = np.zeros((h, w, 3), dtype=np.uint8)
    edge_rgb[..., 0] = (mag_vis * 0.45).astype(np.uint8)
    edge_rgb[..., 1] = (mag_vis * 0.85).astype(np.uint8)
    edge_rgb[..., 2] = np.clip(mag_vis * 1.05, 0, 255).astype(np.uint8)

    return {
        "edge_density": round(edge_density, 3),
        "laplacian_sharpness": round(sharpness, 2),
        "hog_12bin": hog_vec,
        "edge_map_png": _encode_png_b64(Image.fromarray(edge_rgb, mode="RGB")),
    }


def compute_fft_and_noise_residual(rgb: Image.Image) -> dict[str, Any]:
    """Compute 2D FFT spectral roll-off and high-frequency sensor PRNU noise quadrant coherence."""
    gray = np.asarray(rgb.convert("L").resize((256, 256), Image.Resampling.BILINEAR), dtype=np.float64)

    # 2D FFT centered log-magnitude power spectrum
    f2 = np.fft.fftshift(np.fft.fft2(gray - np.mean(gray)))
    mag_spec = np.log1p(np.abs(f2))

    # Radial spectral energy profile (DC inner vs mid vs outer Nyquist frequencies)
    yy, xx = np.indices((256, 256))
    rad = np.hypot(xx - 128.0, yy - 128.0)
    low_band = float(np.mean(mag_spec[(rad >= 2) & (rad < 24)]))
    mid_band = float(np.mean(mag_spec[(rad >= 24) & (rad < 72)]))
    high_band = float(np.mean(mag_spec[(rad >= 72) & (rad <= 125)]))
    hf_ratio = high_band / (low_band + 1e-6)

    # Sensor noise residual: original minus Gaussian-denoised signal across 4 quadrants
    smooth = gaussian_filter(gray, sigma=1.35)
    noise = gray - smooth
    quad_stds = [
        float(np.std(noise[:128, :128])),
        float(np.std(noise[:128, 128:])),
        float(np.std(noise[128:, :128])),
        float(np.std(noise[128:, 128:])),
    ]
    noise_mean = float(np.mean(quad_stds))
    noise_anisotropy = float(np.std(quad_stds) / (noise_mean + 1e-6))

    # Render clean monochrome-mint 2D FFT spectrum PNG
    spec_norm = np.clip((mag_spec / (float(np.max(mag_spec)) + 1e-6)) * 255.0, 0, 255)
    spec_rgb = np.zeros((256, 256, 3), dtype=np.uint8)
    spec_rgb[..., 0] = (spec_norm * 0.35).astype(np.uint8)
    spec_rgb[..., 1] = np.clip(spec_norm * 0.92, 0, 255).astype(np.uint8)
    spec_rgb[..., 2] = np.clip(spec_norm * 0.85, 0, 255).astype(np.uint8)

    synthetic_likelihood = round(min(96.0, max(4.0, (1.0 - min(1.0, hf_ratio * 1.45)) * 68.0 + noise_anisotropy * 35.0)), 1)

    return {
        "low_freq_energy": round(low_band, 3),
        "mid_freq_energy": round(mid_band, 3),
        "high_freq_energy": round(high_band, 3),
        "hf_spectral_ratio": round(hf_ratio, 3),
        "sensor_noise_floor": round(noise_mean, 3),
        "quadrant_noise_stds": [round(q, 3) for q in quad_stds],
        "noise_anisotropy": round(noise_anisotropy, 3),
        "synthetic_or_rendered_score": synthetic_likelihood,
        "fft_spectrum_png": _encode_png_b64(Image.fromarray(spec_rgb, mode="RGB")),
    }


def generate_lsb_bitplane_map(rgb: Image.Image) -> str:
    """Render Bit-Plane 0 (Least Significant Bits) magnified to expose hidden stego regions."""
    arr = np.asarray(rgb, dtype=np.uint8)
    lsb = (arr & 1) * 255
    # Tint subtle emerald where bit 0 is set so embedded patterns stand out immediately
    vis = np.zeros_like(lsb)
    vis[..., 0] = (lsb[..., 0] * 0.25).astype(np.uint8)
    vis[..., 1] = np.clip(lsb[..., 1] * 0.95, 0, 255).astype(np.uint8)
    vis[..., 2] = (lsb[..., 2] * 0.65).astype(np.uint8)
    return _encode_png_b64(Image.fromarray(vis, mode="RGB"))


def compute_ssim_score(img_a: Image.Image, img_b: Image.Image) -> float:
    """Compute Structural Similarity Index (SSIM) on 128x128 luminance grids."""
    a = np.asarray(img_a.convert("L").resize((128, 128), Image.Resampling.BILINEAR), dtype=np.float64)
    b = np.asarray(img_b.convert("L").resize((128, 128), Image.Resampling.BILINEAR), dtype=np.float64)

    c1 = (0.01 * 255.0) ** 2
    c2 = (0.03 * 255.0) ** 2

    mu_a = gaussian_filter(a, sigma=1.5)
    mu_b = gaussian_filter(b, sigma=1.5)
    sigma_a2 = gaussian_filter(a * a, sigma=1.5) - mu_a * mu_a
    sigma_b2 = gaussian_filter(b * b, sigma=1.5) - mu_b * mu_b
    sigma_ab = gaussian_filter(a * b, sigma=1.5) - mu_a * mu_b

    num = (2.0 * mu_a * mu_b + c1) * (2.0 * sigma_ab + c2)
    den = (mu_a * mu_a + mu_b * mu_b + c1) * (sigma_a2 + sigma_b2 + c2)
    ssim_map = num / (den + 1e-9)
    return round(float(np.clip(np.mean(ssim_map), -1.0, 1.0)) * 100.0, 2)


def analyze_image_cv(filename: str, content: bytes) -> dict[str, Any]:
    """Run full Computer Vision forensic pipeline on a single uploaded image."""
    rgb, orig_w, orig_h = _load_rgb_capped(content)
    hashes = compute_perceptual_hashes(rgb)
    ela = compute_ela_forensics(rgb)
    sobel_hog = compute_sobel_hog_descriptor(rgb)
    fft_noise = compute_fft_and_noise_residual(rgb)
    stego = analyze_image_stego_lsb(rgb)
    lsb_map_png = generate_lsb_bitplane_map(rgb)
    entropy = compute_shannon_entropy(content)

    # Color channel stats
    arr = np.asarray(rgb, dtype=np.float64)
    rgb_means = [round(float(np.mean(arr[..., c])), 1) for c in range(3)]
    aspect = round(orig_w / max(1, orig_h), 3)

    findings: list[str] = []
    if ela["tamper_probability"] >= 60:
        findings.append(
            f"ELA anomaly ({ela['tamper_probability']}%): {len(ela['suspicious_regions'])} localized high-delta regions suggest pasted text/overlay."
        )
    if stego["stego_anomaly_detected"]:
        findings.append(stego["assessment"])
    if fft_noise["noise_anisotropy"] > 0.35:
        findings.append(
            f"Non-uniform camera sensor noise across quadrants (anisotropy {fft_noise['noise_anisotropy']}) indicates cropping/splicing."
        )
    if not findings:
        findings.append("No spatial splicing or LSB steganographic manipulation detected above baseline thresholds.")

    return {
        "analyzed": True,
        "filename": filename,
        "dimensions": f"{orig_w}x{orig_h}",
        "aspect_ratio": aspect,
        "shannon_entropy": entropy,
        "rgb_channel_means": rgb_means,
        "perceptual_hashes": hashes,
        "ela": ela,
        "sobel_hog": sobel_hog,
        "fft_noise": fft_noise,
        "steganography": {**stego, "lsb_bitplane_png": lsb_map_png},
        "original_preview_png": _encode_png_b64(rgb),
        "forensic_findings": findings,
    }


def compare_images_cv(
    name_a: str,
    bytes_a: bytes,
    name_b: str,
    bytes_b: bytes,
) -> dict[str, Any]:
    """Compare two visual artifacts across pHash, dHash, aHash, SSIM, and Sobel HOG similarity."""
    rgb_a, w_a, h_a = _load_rgb_capped(bytes_a, max_dim=560)
    rgb_b, w_b, h_b = _load_rgb_capped(bytes_b, max_dim=560)

    hash_a = compute_perceptual_hashes(rgb_a)
    hash_b = compute_perceptual_hashes(rgb_b)

    phash_dist = hamming_distance_hex(hash_a["phash"], hash_b["phash"])
    dhash_dist = hamming_distance_hex(hash_a["dhash"], hash_b["dhash"])
    ahash_dist = hamming_distance_hex(hash_a["ahash"], hash_b["ahash"])

    phash_sim = round((1.0 - phash_dist / 64.0) * 100.0, 1)
    dhash_sim = round((1.0 - dhash_dist / 64.0) * 100.0, 1)

    hog_a = compute_sobel_hog_descriptor(rgb_a)
    hog_b = compute_sobel_hog_descriptor(rgb_b)
    v_a = np.array(hog_a["hog_12bin"], dtype=np.float64)
    v_b = np.array(hog_b["hog_12bin"], dtype=np.float64)
    hog_cos = round(float(np.dot(v_a, v_b) / ((np.linalg.norm(v_a) * np.linalg.norm(v_b)) + 1e-9)) * 100.0, 1)

    ssim_pct = compute_ssim_score(rgb_a, rgb_b)

    # Pixel absolute diff preview at aligned 320x220 size
    al_a = rgb_a.resize((320, 220), Image.Resampling.BILINEAR)
    al_b = rgb_b.resize((320, 220), Image.Resampling.BILINEAR)
    diff_arr = np.abs(np.asarray(al_a, dtype=np.int16) - np.asarray(al_b, dtype=np.int16)).astype(np.uint8)
    diff_vis = np.clip(diff_arr.astype(np.float32) * 2.2, 0, 255).astype(np.uint8)
    diff_png = _encode_png_b64(Image.fromarray(diff_vis, mode="RGB"))

    composite = round(
        0.38 * phash_sim + 0.24 * dhash_sim + 0.22 * max(0.0, ssim_pct) + 0.16 * max(0.0, hog_cos),
        1,
    )
    verdict = (
        "VISUAL CLONE / IDENTICAL ORIGIN"
        if composite >= 82
        else "DERIVATIVE / RE-ENCODED VARIANT"
        if composite >= 60
        else "PARTIAL STRUCTURAL SIMILARITY"
        if composite >= 40
        else "DISTINCT VISUAL ARTIFACTS"
    )

    return {
        "analyzed": True,
        "composite_similarity": composite,
        "verdict": verdict,
        "metrics": {
            "phash_similarity": phash_sim,
            "phash_hamming": phash_dist,
            "dhash_similarity": dhash_sim,
            "dhash_hamming": dhash_dist,
            "ahash_hamming": ahash_dist,
            "ssim_percent": ssim_pct,
            "hog_edge_cosine": hog_cos,
        },
        "image_a": {"filename": name_a, "dimensions": f"{w_a}x{h_a}", "hashes": hash_a, "preview_png": _encode_png_b64(rgb_a)},
        "image_b": {"filename": name_b, "dimensions": f"{w_b}x{h_b}", "hashes": hash_b, "preview_png": _encode_png_b64(rgb_b)},
        "structural_diff_png": diff_png,
    }


def generate_synthetic_demo_sample(kind: str) -> tuple[str, bytes, bytes | None]:
    """Generate clean or forensically tampered PNG/JPEG test samples for live CV demonstration."""
    # Base textured dark architectural card with organic gradient noise (clean natural base)
    rng = np.random.default_rng(42)
    h, w = 260, 420
    yy, xx = np.mgrid[0:h, 0:w]
    base = np.zeros((h, w, 3), dtype=np.float32)
    base[..., 0] = 28 + 18 * np.sin(xx / 45.0) + rng.normal(0, 2.2, (h, w))
    base[..., 1] = 36 + 22 * np.cos(yy / 40.0) + rng.normal(0, 2.2, (h, w))
    base[..., 2] = 50 + 28 * np.sin((xx + yy) / 60.0) + rng.normal(0, 2.2, (h, w))

    clean_img = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8), mode="RGB")
    draw = ImageDraw.Draw(clean_img)
    draw.rectangle([24, 24, 396, 236], outline=(120, 175, 215), width=2)
    draw.text((40, 46), "TRACEX EVIDENCE CAPTURE #8821", fill=(235, 242, 250))
    draw.text((40, 74), "HOST: mirror-node-04 | STATUS: ONLINE", fill=(160, 195, 220))
    draw.text((40, 102), "WALLET: bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh", fill=(140, 210, 190))

    if kind == "stego":
        # Embed synthetic ASCII secret message into RGB LSBs
        arr = np.asarray(clean_img, dtype=np.uint8).copy()
        secret = b"TRACEX_HIDDEN_OPERATOR_KEY:ssh-ed25519-AAAAC3NzaC1lZDI1NTE5-node77;" * 16
        bits = np.unpackbits(np.frombuffer(secret, dtype=np.uint8))
        flat = arr.reshape(-1)
        n = min(len(bits), len(flat))
        flat[:n] = (flat[:n] & 0xFE) | bits[:n]
        stego_img = Image.fromarray(arr, mode="RGB")
        buf = io.BytesIO()
        stego_img.save(buf, format="PNG")
        return "suspected_stego_payload.png", buf.getvalue(), None

    # First save base as Q=72 JPEG so natural pixels have Q=72 compression history
    q72_buf = io.BytesIO()
    clean_img.save(q72_buf, format="JPEG", quality=72)
    q72_buf.seek(0)
    reopened = Image.open(q72_buf).convert("RGB")

    if kind == "clone_pair":
        # Variant B: slightly resized & re-encoded version of the same screenshot
        variant = reopened.resize((360, 222), Image.Resampling.LANCZOS)
        v_buf = io.BytesIO()
        variant.save(v_buf, format="JPEG", quality=84)
        return "original_capture.jpg", q72_buf.getvalue(), v_buf.getvalue()

    # Default "tampered": splice an un-compressed crisp patch spoofing ransom payment timestamp/IP
    tampered = reopened.copy()
    tdraw = ImageDraw.Draw(tampered)
    tdraw.rectangle([38, 145, 382, 214], fill=(14, 18, 26), outline=(125, 211, 252), width=2)
    tdraw.text((52, 160), "SPOOFED IP: 198.51.100.44 [EDITED REGION]", fill=(255, 255, 255))
    tdraw.text((52, 184), "TRANSFERRED: 4.50 BTC @ 2026-12-19 19:00 UTC", fill=(52, 211, 153))
    t_buf = io.BytesIO()
    tampered.save(t_buf, format="JPEG", quality=98)
    return "tampered_extortion_proof.jpg", t_buf.getvalue(), None
