import React, { useState } from 'react';
import {
  Activity,
  Binary,
  CheckCircle2,
  Eye,
  FileUp,
  GitCompare,
  Layers,
  Loader2,
  Scan,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { api } from '../api';

type LayerMode = 'original' | 'ela' | 'sobel' | 'fft' | 'lsb';

export const VisionStudio: React.FC = () => {
  const [singleRes, setSingleRes] = useState<any>(null);
  const [compareRes, setCompareRes] = useState<any>(null);
  const [loadingSingle, setLoadingSingle] = useState(false);
  const [loadingCompare, setLoadingCompare] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [layerMode, setLayerMode] = useState<LayerMode>('ela');
  const [blendOpacity, setBlendOpacity] = useState(100);
  const [showRegions, setShowRegions] = useState(true);

  const [fileA, setFileA] = useState<File | null>(null);
  const [fileB, setFileB] = useState<File | null>(null);

  const handleUploadSingle = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const f = ev.target.files?.[0];
    if (!f) return;
    setError(null);
    setLoadingSingle(true);
    try {
      const res = await api.visionAnalyze(f);
      setSingleRes(res);
      setLayerMode('ela');
    } catch (e: any) {
      setError(e.message || 'Vision analysis failed');
    } finally {
      setLoadingSingle(false);
    }
  };

  const handleRunCompare = async () => {
    if (!fileA || !fileB) return;
    setError(null);
    setLoadingCompare(true);
    try {
      const res = await api.visionCompare(fileA, fileB);
      setCompareRes(res);
    } catch (e: any) {
      setError(e.message || 'Dual image comparison failed');
    } finally {
      setLoadingCompare(false);
    }
  };

  const runDemo = async (kind: 'tampered' | 'stego' | 'clone_pair') => {
    setError(null);
    if (kind === 'clone_pair') {
      setLoadingCompare(true);
      try {
        const res = await api.visionDemo('clone_pair');
        setCompareRes(res.comparison);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoadingCompare(false);
      }
      return;
    }
    setLoadingSingle(true);
    try {
      const res = await api.visionDemo(kind);
      setSingleRes(res);
      setLayerMode(kind === 'stego' ? 'lsb' : 'ela');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoadingSingle(false);
    }
  };

  const v = singleRes?.vision;
  const activeOverlaySrc =
    !v
      ? ''
      : layerMode === 'original'
      ? v.original_preview_png
      : layerMode === 'ela'
      ? v.ela.heatmap_png
      : layerMode === 'sobel'
      ? v.sobel_hog.edge_map_png
      : layerMode === 'fft'
      ? v.fft_noise.fft_spectrum_png
      : v.steganography.lsb_bitplane_png;

  return (
    <div className="space-y-6">
      {/* Top Algorithm Matrix */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {[
          { label: 'ELA Compression', desc: 'Q=90 Splicing Heatmap', accent: 'text-sky-300' },
          { label: '2D-DCT pHash', desc: '64-Bit Frequency Print', accent: 'text-[#f4f2ed]' },
          { label: 'Sobel + HOG', desc: '12-Bin Edge Vector', accent: 'text-teal-300' },
          { label: '2D FFT Spectrum', desc: 'Nyquist & Synthetic Slope', accent: 'text-indigo-300' },
          { label: 'PRNU Sensor Noise', desc: '4-Quad Noise Anisotropy', accent: 'text-emerald-300' },
          { label: 'SSIM & LSB Plane', desc: 'Clone & Stego Imaging', accent: 'text-sky-200' },
        ].map((alg) => (
          <div key={alg.label} className="glass-panel rounded-xl px-3.5 py-2.5">
            <div className={`text-xs font-medium ${alg.accent}`}>{alg.label}</div>
            <div className="text-[11px] font-mono text-white/45 mt-0.5">{alg.desc}</div>
          </div>
        ))}
      </div>

      {error && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-200 rounded-xl p-3 text-xs font-mono">
          {error}
        </div>
      )}

      {/* Primary Multi-Layer CV Inspector + Telemetry Dashboard */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 7 Cols: Interactive Visual Forensic Viewport */}
        <div className="xl:col-span-7 glass-panel-glow rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/10 flex items-center justify-center">
                <Eye className="w-4 h-4 text-sky-300" />
              </div>
              <div>
                <h2 className="font-display text-sm sm:text-base font-semibold text-[#f4f2ed]">
                  Multi-Layer Image Forensics Viewport
                </h2>
                <p className="text-[11px] text-white/45">
                  Error Level Analysis · Sobel Gradients · 2D FFT Power Spectrum · LSB Bit-Plane 0
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => runDemo('tampered')}
                disabled={loadingSingle}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium px-3 py-1.5 rounded-full border border-sky-400/35 bg-sky-400/10 text-sky-200 hover:bg-sky-400/20 transition cursor-pointer"
              >
                <Sparkles className="w-3 h-3" /> Demo: Tampered Proof
              </button>
              <button
                type="button"
                onClick={() => runDemo('stego')}
                disabled={loadingSingle}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium px-3 py-1.5 rounded-full border border-emerald-400/35 bg-emerald-400/10 text-emerald-200 hover:bg-emerald-400/20 transition cursor-pointer"
              >
                <Binary className="w-3 h-3" /> Demo: Stego PNG
              </button>
            </div>
          </div>

          {/* Upload Bar */}
          <label className="flex items-center justify-between gap-3 border border-dashed border-white/20 hover:border-sky-400/55 rounded-xl px-4 py-3 cursor-pointer bg-[#0b0c10]/80 transition">
            <div className="flex items-center gap-3">
              {loadingSingle ? (
                <Loader2 className="w-5 h-5 text-sky-300 animate-spin" />
              ) : (
                <FileUp className="w-5 h-5 text-sky-300" />
              )}
              <div>
                <div className="text-xs font-medium text-[#f4f2ed]">
                  {v ? `Inspecting: ${v.filename} (${v.dimensions})` : 'Upload darknet screenshot, extortion banner, or photo'}
                </div>
                <div className="text-[11px] text-white/45">
                  Supports PNG, JPG, WEBP, BMP, TIFF up to 12 MB
                </div>
              </div>
            </div>
            <span className="mono-pill-btn px-3.5 py-1.5 text-xs shrink-0">Select Image</span>
            <input type="file" accept="image/*" onChange={handleUploadSingle} className="hidden" />
          </label>

          {/* Visual Layer Switcher & Overlay Blend Controls */}
          {v && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex flex-wrap gap-1 bg-[#0b0c10] border border-white/10 rounded-xl p-1 text-xs">
                  {(
                    [
                      { id: 'original', label: 'Original' },
                      { id: 'ela', label: 'ELA Tamper Map' },
                      { id: 'sobel', label: 'Sobel Edges' },
                      { id: 'fft', label: '2D FFT Spectrum' },
                      { id: 'lsb', label: 'LSB Bit-Plane 0' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setLayerMode(m.id)}
                      className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                        layerMode === m.id
                          ? 'bg-[#f4f2ed] text-[#111113] font-medium'
                          : 'text-white/55 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3 text-[11px] font-mono text-white/55">
                  {layerMode === 'original' && v.ela.suspicious_regions.length > 0 && (
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showRegions}
                        onChange={(e) => setShowRegions(e.target.checked)}
                        className="accent-sky-300"
                      />
                      Highlight ELA Zones
                    </label>
                  )}
                  {layerMode !== 'original' && layerMode !== 'fft' && (
                    <div className="flex items-center gap-2">
                      <span>Layer Mix: {blendOpacity}%</span>
                      <input
                        type="range"
                        min={15}
                        max={100}
                        value={blendOpacity}
                        onChange={(e) => setBlendOpacity(Number(e.target.value))}
                        className="w-20 accent-sky-300 cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Dual-Stacked Blended Image Canvas */}
              <div className="relative rounded-xl border border-white/10 bg-[#07080b] overflow-hidden flex items-center justify-center min-h-[290px]">
                <img
                  src={v.original_preview_png}
                  alt="Base artifact"
                  className="max-h-[380px] w-auto object-contain select-none"
                />
                {layerMode !== 'original' && (
                  <img
                    src={activeOverlaySrc}
                    alt={`${layerMode} layer`}
                    style={{ opacity: layerMode === 'fft' ? 1 : blendOpacity / 100 }}
                    className={`absolute inset-0 m-auto max-h-[380px] ${
                      layerMode === 'fft' ? 'h-[320px] w-[320px]' : 'w-auto'
                    } object-contain pointer-events-none transition-opacity`}
                  />
                )}
                {layerMode === 'original' && showRegions && (
                  <div className="absolute inset-0 pointer-events-none">
                    {v.ela.suspicious_regions.map((r: any, idx: number) => (
                      <div
                        key={idx}
                        style={{
                          left: `${r.x_pct}%`,
                          top: `${r.y_pct}%`,
                          width: '12.5%',
                          height: '12.5%',
                        }}
                        className="absolute border border-sky-300/80 bg-sky-400/15"
                        title={`ELA Block Energy: ${r.energy}`}
                      />
                    ))}
                  </div>
                )}
                <div className="absolute bottom-2.5 left-3 font-mono text-[10px] px-2.5 py-1 rounded-md bg-[#0b0c10]/90 border border-white/10 text-white/70">
                  VIEW: {layerMode.toUpperCase()} · {v.dimensions} · ENTROPY {v.shannon_entropy}/8.0
                </div>
              </div>
            </>
          )}

          {!v && (
            <div className="rounded-xl border border-white/[0.07] bg-[#0b0c10]/70 p-10 text-center space-y-2">
              <Scan className="w-8 h-8 text-sky-300/70 mx-auto" />
              <div className="text-sm text-white/80 font-medium">
                Computer Vision Pipeline Ready
              </div>
              <p className="text-xs text-white/45 max-w-md mx-auto">
                Upload an evidence image above or click <strong className="text-sky-300">Demo: Tampered Proof</strong> to generate live Error Level Analysis heatmaps, 2D-DCT pHash fingerprints, Sobel HOG edges, and 2D FFT spectral plots.
              </p>
            </div>
          )}
        </div>

        {/* Right 5 Cols: Deep Quantitative CV Metrics & Vector Plots */}
        <div className="xl:col-span-5 space-y-4">
          {v ? (
            <>
              {/* ELA Tamper & Authenticity Assessment */}
              <div className="glass-panel rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#f4f2ed] flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-sky-300" />
                    Manipulation &amp; Sensor Coherence
                  </span>
                  <span className="font-mono text-sm font-semibold text-sky-300">
                    {v.ela.tamper_probability}% Tamper Score
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-sky-300 to-[#f4f2ed]"
                    style={{ width: `${Math.min(100, v.ela.tamper_probability)}%` }}
                  />
                </div>
                <div className="text-xs font-mono text-white/80">{v.ela.verdict}</div>

                <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                  <div className="bg-[#0b0c10] border border-white/[0.07] rounded-xl p-2.5">
                    <div className="text-[10px] text-white/45">ELA Block CV</div>
                    <div className="font-mono text-sky-200 font-semibold">{v.ela.block_anisotropy_cv}</div>
                  </div>
                  <div className="bg-[#0b0c10] border border-white/[0.07] rounded-xl p-2.5">
                    <div className="text-[10px] text-white/45">Noise Anisotropy</div>
                    <div className="font-mono text-teal-200 font-semibold">{v.fft_noise.noise_anisotropy}</div>
                  </div>
                  <div className="bg-[#0b0c10] border border-white/[0.07] rounded-xl p-2.5">
                    <div className="text-[10px] text-white/45">Synthetic Score</div>
                    <div className="font-mono text-[#f4f2ed] font-semibold">
                      {v.fft_noise.synthetic_or_rendered_score}%
                    </div>
                  </div>
                </div>
              </div>

              {/* Perceptual Hashing Fingerprints */}
              <div className="glass-panel rounded-2xl p-4 space-y-2.5">
                <div className="text-xs font-semibold text-[#f4f2ed] flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-teal-300" />
                  64-Bit Perceptual Hash Signatures
                </div>
                <div className="space-y-1.5 font-mono text-[11px]">
                  {[
                    { k: '2D-DCT pHash', val: v.perceptual_hashes.phash },
                    { k: 'Gradient dHash', val: v.perceptual_hashes.dhash },
                    { k: 'Mean aHash', val: v.perceptual_hashes.ahash },
                  ].map((item) => (
                    <div
                      key={item.k}
                      className="flex items-center justify-between bg-[#0b0c10] border border-white/[0.07] rounded-lg px-3 py-1.5"
                    >
                      <span className="text-white/45">{item.k}</span>
                      <span className="text-sky-200">{item.val}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 12-Bin Sobel Edge Orientation Histogram + Quad Noise */}
              <div className="glass-panel rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#f4f2ed] flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-emerald-300" />
                    12-Bin Sobel Edge Orientation (0°–180°)
                  </span>
                  <span className="font-mono text-[11px] text-white/50">
                    Sharpness: {v.sobel_hog.laplacian_sharpness}
                  </span>
                </div>
                <div className="flex items-end gap-1.5 h-20 pt-2">
                  {(v.sobel_hog.hog_12bin as number[]).map((val, idx) => (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                      <div
                        className="w-full rounded-t bg-gradient-to-t from-sky-400/50 to-sky-200"
                        style={{ height: `${Math.max(8, Math.min(100, val * 180))}%` }}
                        title={`${idx * 15}°: ${(val * 100).toFixed(1)}%`}
                      />
                    </div>
                  ))}
                </div>
                <div className="text-[11px] font-mono text-white/45 flex justify-between">
                  <span>PRNU Quad Noise: {v.fft_noise.quadrant_noise_stds.join(' · ')}</span>
                </div>
              </div>

              {/* Automated Findings & Leaks */}
              <div className="glass-panel rounded-2xl p-4 space-y-2">
                <div className="text-xs font-semibold text-[#f4f2ed]">Forensic CV Findings</div>
                {v.forensic_findings.map((f: string, idx: number) => (
                  <div key={idx} className="text-xs text-white/75 flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </div>
                ))}
                {(singleRes?.opsec_leaks || []).map((l: string, idx: number) => (
                  <div key={`op-${idx}`} className="text-xs text-sky-200 flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-sky-300 shrink-0 mt-0.5" />
                    <span>{l}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="glass-panel rounded-2xl p-6 text-xs text-white/55 space-y-3">
              <div className="text-sm font-semibold text-[#f4f2ed]">How TraceX Computer Vision Works</div>
              <p className="leading-relaxed">
                Dark-web threat actors frequently spoof ransom confirmation screenshots, crop clearnet assets into `.onion` portals, or embed payloads inside PNG color planes.
              </p>
              <ul className="space-y-1.5 text-white/65">
                <li>• <strong className="text-white/90">ELA:</strong> Re-compresses JPEG blocks to spotlight pasted text and spoofed IPs.</li>
                <li>• <strong className="text-white/90">2D-DCT pHash:</strong> Survives resizing and re-encoding to link stolen screenshots across domains.</li>
                <li>• <strong className="text-white/90">2D FFT &amp; PRNU:</strong> Measures Nyquist frequency roll-off and 4-quadrant sensor noise variance.</li>
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Dual-Image Visual Clone & Manipulation Correlator */}
      <div className="glass-panel-glow rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
          <div className="flex items-center gap-2.5">
            <GitCompare className="w-5 h-5 text-emerald-300" />
            <div>
              <h3 className="font-display text-sm sm:text-base font-semibold text-[#f4f2ed]">
                Dual-Image Perceptual Clone &amp; Structural Similarity (SSIM + pHash + HOG)
              </h3>
              <p className="text-xs text-white/45">
                Compare two suspected screenshots, banners, or forum avatars to detect cropped/re-encoded clones.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => runDemo('clone_pair')}
            disabled={loadingCompare}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-1.5 rounded-full border border-white/15 bg-white/[0.04] hover:bg-white/[0.09] text-[#f4f2ed] transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-300" />
            Demo: Cloned &amp; Re-Encoded Pair
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-center">
          <label className="md:col-span-4 border border-white/12 bg-[#0b0c10] hover:border-sky-400/50 rounded-xl px-3.5 py-2.5 text-xs cursor-pointer flex items-center justify-between">
            <span className="truncate text-white/75">{fileA ? fileA.name : 'Choose Image A (Suspect #1)'}</span>
            <span className="font-mono text-[10px] text-sky-300 ml-2">BROWSE</span>
            <input type="file" accept="image/*" onChange={(e) => setFileA(e.target.files?.[0] || null)} className="hidden" />
          </label>
          <label className="md:col-span-4 border border-white/12 bg-[#0b0c10] hover:border-sky-400/50 rounded-xl px-3.5 py-2.5 text-xs cursor-pointer flex items-center justify-between">
            <span className="truncate text-white/75">{fileB ? fileB.name : 'Choose Image B (Suspect #2)'}</span>
            <span className="font-mono text-[10px] text-sky-300 ml-2">BROWSE</span>
            <input type="file" accept="image/*" onChange={(e) => setFileB(e.target.files?.[0] || null)} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleRunCompare}
            disabled={loadingCompare || !fileA || !fileB}
            className="md:col-span-3 mono-pill-btn py-2.5 px-4 text-xs inline-flex items-center justify-center gap-2 disabled:opacity-45 cursor-pointer"
          >
            {loadingCompare ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitCompare className="w-4 h-4" />}
            Compare Two Images
          </button>
        </div>

        {compareRes && (
          <div className="space-y-4 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0b0c10] border border-white/[0.08] rounded-xl px-4 py-3">
              <div>
                <div className="text-xs font-mono text-white/45">CV SIMILARITY VERDICT</div>
                <div className="text-sm font-semibold text-emerald-300">{compareRes.verdict}</div>
              </div>
              <div className="flex flex-wrap gap-4 font-mono text-xs">
                <div>
                  <span className="text-white/45">Composite:</span>{' '}
                  <span className="text-[#f4f2ed] font-semibold">{compareRes.composite_similarity}%</span>
                </div>
                <div>
                  <span className="text-white/45">pHash:</span>{' '}
                  <span className="text-sky-300">{compareRes.metrics.phash_similarity}% (d={compareRes.metrics.phash_hamming})</span>
                </div>
                <div>
                  <span className="text-white/45">SSIM:</span>{' '}
                  <span className="text-teal-300">{compareRes.metrics.ssim_percent}%</span>
                </div>
                <div>
                  <span className="text-white/45">HOG Cos:</span>{' '}
                  <span className="text-indigo-300">{compareRes.metrics.hog_edge_cosine}%</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                { title: `A: ${compareRes.image_a.filename} (${compareRes.image_a.dimensions})`, src: compareRes.image_a.preview_png, sub: `pHash ${compareRes.image_a.hashes.phash}` },
                { title: `B: ${compareRes.image_b.filename} (${compareRes.image_b.dimensions})`, src: compareRes.image_b.preview_png, sub: `pHash ${compareRes.image_b.hashes.phash}` },
                { title: 'Aligned Pixel Structural Difference', src: compareRes.structural_diff_png, sub: `dHash Hamming: ${compareRes.metrics.dhash_hamming} bits` },
              ].map((card) => (
                <div key={card.title} className="bg-[#0b0c10] border border-white/[0.08] rounded-xl p-3 space-y-2">
                  <div className="text-[11px] font-mono text-white/75 truncate">{card.title}</div>
                  <img src={card.src} alt={card.title} className="w-full h-40 object-contain rounded-lg bg-black/50" />
                  <div className="text-[10px] font-mono text-white/45">{card.sub}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
