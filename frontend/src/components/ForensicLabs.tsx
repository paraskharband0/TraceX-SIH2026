import React, { useState } from 'react';
import {
  CheckCircle2,
  FileUp,
  GitCompare,
  Globe,
  Link2,
  Loader2,
  ScanSearch,
  ShieldAlert,
} from 'lucide-react';
import { api } from '../api';

export const ForensicLabs: React.FC = () => {
  // 1. Site-vs-Site Mirror Comparer
  const [urlA, setUrlA] = useState('https://www.python.org');
  const [urlB, setUrlB] = useState('https://docs.python.org');
  const [cmpRes, setCmpRes] = useState<any>(null);
  const [cmpLoading, setCmpLoading] = useState(false);

  // 2. Instant IOC Sweeper
  const [iocText, setIocText] = useState(
    'Suspect contact: kr0n0s_dev@proton.me | Wallet: bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh | ETH: 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045 | Tracker: UA-48291044-2 | Mirror: http://v3mirror7exampleabcdef123456.onion'
  );
  const [iocRes, setIocRes] = useState<any>(null);
  const [iocLoading, setIocLoading] = useState(false);

  // 3. Pairwise Stylometry
  const [textA, setTextA] = useState(
    'Fresh corporate VPN and Citrix access available for EU fintech organisation. Realised early during recon that MFA was bypassed via legacy OWA endpoint, cheers.'
  );
  const [textB, setTextB] = useState(
    'Selling clean stealer logs for EU fintech organisation. Checked behaviour against enterprise Okta tenants and realised mobile SSO flows work cleanly, cheers.'
  );
  const [styloRes, setStyloRes] = useState<any>(null);
  const [styloLoading, setStyloLoading] = useState(false);

  // 4. File / EXIF / Entropy / LSB Stego Lab
  const [fileRes, setFileRes] = useState<any>(null);
  const [fileLoading, setFileLoading] = useState(false);

  const runSiteCompare = async () => {
    setCmpLoading(true);
    try {
      setCmpRes(await api.compareSites(urlA, urlB));
    } catch (e: any) {
      setCmpRes({ error: e.message });
    } finally {
      setCmpLoading(false);
    }
  };

  const runIocSweep = async () => {
    setIocLoading(true);
    try {
      setIocRes(await api.iocSweep(iocText));
    } catch (e: any) {
      setIocRes({ error: e.message });
    } finally {
      setIocLoading(false);
    }
  };

  const runPairwise = async () => {
    setStyloLoading(true);
    try {
      setStyloRes(await api.stylometryCompare(textA, textB));
    } catch (e: any) {
      setStyloRes({ error: e.message });
    } finally {
      setStyloLoading(false);
    }
  };

  const handleFileUpload = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const f = ev.target.files?.[0];
    if (!f) return;
    setFileLoading(true);
    try {
      setFileRes(await api.uploadFileForensics(f));
    } catch (e: any) {
      setFileRes({ error: e.message });
    } finally {
      setFileLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Lab 1: Site-vs-Site Mirror & Clone Attribution Comparer */}
      <div className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link2 className="w-5 h-5 text-cyan-400" />
            <div>
              <h3 className="text-base font-semibold text-slate-100">
                Site-vs-Site Mirror &amp; Infrastructure Correlation Lab
              </h3>
              <p className="text-xs text-slate-400">
                Compares Favicon MMH3, DOM structural hash, hosting IPs, TLS SANs, trackers, and text stylometry across two live websites.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-center">
          <input
            value={urlA}
            onChange={(e) => setUrlA(e.target.value)}
            placeholder="https://site-a.example"
            className="md:col-span-4 bg-slate-950/90 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
          />
          <input
            value={urlB}
            onChange={(e) => setUrlB(e.target.value)}
            placeholder="https://site-b.example"
            className="md:col-span-4 bg-slate-950/90 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
          />
          <button
            onClick={runSiteCompare}
            disabled={cmpLoading}
            className="md:col-span-3 py-2.5 px-4 rounded-full vermilion-btn font-mono font-bold text-xs tracking-[0.14em] uppercase inline-flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
          >
            {cmpLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
            Correlate Two Sites
          </button>
        </div>

        {cmpRes && !cmpRes.error && (
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold text-cyan-300">{cmpRes.verdict}</span>
              <span className="text-lg font-mono font-bold text-emerald-300">
                {cmpRes.similarity_score}% Match
              </span>
            </div>
            {cmpRes.shared_signals?.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {cmpRes.shared_signals.map((s: any, i: number) => (
                  <div key={i} className="bg-slate-900/90 border border-slate-800 rounded-lg p-2.5 text-xs">
                    <div className="font-semibold text-cyan-200">{s.signal} (+{s.weight})</div>
                    <div className="font-mono text-[11px] text-slate-400 truncate mt-0.5">{s.detail}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">No shared infrastructure or stylometric overlap found.</p>
            )}
          </div>
        )}
        {cmpRes?.error && <div className="text-xs text-rose-300 font-mono">{cmpRes.error}</div>}
      </div>

      {/* Lab 2: Instant IOC Sweeper & Crypto Validator */}
      <div className="glass-panel rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ScanSearch className="w-5 h-5 text-amber-400" />
          <h3 className="text-base font-semibold text-slate-100">
            Instant IOC Sweeper &amp; Cryptographic Checksum Validator
          </h3>
        </div>
        <textarea
          rows={3}
          value={iocText}
          onChange={(e) => setIocText(e.target.value)}
          placeholder="Paste raw threat log, ransom note, forum dump, or config..."
          className="w-full bg-slate-950/90 border border-slate-700 rounded-xl p-3 text-xs font-mono text-slate-200 focus:outline-none focus:border-amber-400"
        />
        <button
          onClick={runIocSweep}
          disabled={iocLoading}
          className="px-5 py-2.5 rounded-full lime-pill font-mono font-bold text-xs tracking-[0.14em] uppercase inline-flex items-center gap-2 transition cursor-pointer"
        >
          {iocLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanSearch className="w-4 h-4" />}
          Sweep &amp; Validate All IOCs
        </button>

        {iocRes && !iocRes.error && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-2 text-xs">
              <div className="font-semibold text-amber-300">
                Extracted Indicators ({iocRes.total_indicators})
              </div>
              {Object.entries(iocRes.iocs || {}).map(([k, v]: [string, any]) =>
                Array.isArray(v) && v.length > 0 ? (
                  <div key={k} className="font-mono text-[11px]">
                    <span className="text-slate-400">{k}:</span>{' '}
                    <span className="text-cyan-200">{v.join(', ')}</span>
                  </div>
                ) : null
              )}
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-2 text-xs">
              <div className="font-semibold text-emerald-300">Crypto Checksum Verification</div>
              {(iocRes.validated_crypto || []).map((c: any) => (
                <div key={c.address} className="flex items-center justify-between gap-2 bg-slate-900 rounded-lg p-2">
                  <span className="font-mono text-[11px] text-amber-200 truncate">{c.address}</span>
                  <span className={`text-[10px] font-mono shrink-0 ${c.checksum_valid ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {c.chain} · {c.checksum_valid ? 'VALID' : 'INVALID'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Labs 3 & 4: Pairwise Stylometry & File EXIF / Entropy / Stego */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <GitCompare className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-semibold text-slate-100">
              Pairwise Authorship Verification Lab
            </h3>
          </div>
          <textarea
            rows={3}
            value={textA}
            onChange={(e) => setTextA(e.target.value)}
            className="w-full bg-slate-950/90 border border-slate-700 rounded-xl p-3 text-xs text-slate-100"
          />
          <textarea
            rows={3}
            value={textB}
            onChange={(e) => setTextB(e.target.value)}
            className="w-full bg-slate-950/90 border border-slate-700 rounded-xl p-3 text-xs text-slate-100"
          />
          <button
            onClick={runPairwise}
            disabled={styloLoading}
            className="w-full py-2.5 rounded-full vermilion-btn font-mono font-bold text-xs tracking-[0.14em] uppercase inline-flex items-center justify-center gap-2 transition cursor-pointer"
          >
            {styloLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitCompare className="w-4 h-4" />}
            Compare Authorship
          </button>

          {styloRes && !styloRes.error && (
            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-emerald-300">{styloRes.verdict}</span>
                <span className="font-mono text-base font-bold text-cyan-300">
                  {styloRes.overall_similarity_score}%
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 font-mono text-[11px] text-slate-300">
                <div>Char Cos: {styloRes.char_ngram_cosine}%</div>
                <div>Word Cos: {styloRes.word_ngram_cosine}%</div>
                <div>Fn Delta: {styloRes.burrows_delta}</div>
              </div>
            </div>
          )}
        </div>

        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <FileUp className="w-5 h-5 text-purple-400" />
            <h3 className="text-base font-semibold text-slate-100">
              File, EXIF GPS, Entropy &amp; LSB Steganography Lab
            </h3>
          </div>
          <p className="text-xs text-slate-400">
            Analyze `.jpg`, `.png`, `.eml`, `.asc`, `.html`, or binary artifacts for EXIF GPS, camera/software leaks, Shannon entropy (`0–8.0`), and RGB LSB steganography.
          </p>
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-700 hover:border-purple-400/60 rounded-2xl p-5 cursor-pointer bg-slate-950/60 transition">
            {fileLoading ? (
              <Loader2 className="w-7 h-7 text-purple-400 animate-spin" />
            ) : (
              <ShieldAlert className="w-7 h-7 text-purple-400 mb-2" />
            )}
            <span className="text-xs font-medium text-slate-200">
              Select file for deep forensic &amp; stego inspection
            </span>
            <input type="file" onChange={handleFileUpload} className="hidden" />
          </label>

          {fileRes?.file_report && (
            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-semibold text-slate-100">{fileRes.file_report.filename}</span>
                <span className="font-mono text-purple-300">
                  Entropy: {fileRes.file_report.shannon_entropy} / 8.0
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500"
                  style={{ width: `${(fileRes.file_report.shannon_entropy / 8) * 100}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                SHA256: {fileRes.file_report.sha256}
              </div>
              {fileRes.file_report.steganography && (
                <div className="bg-slate-900 rounded-lg p-2 border border-slate-800">
                  <div className="font-semibold text-cyan-300">LSB Steganography Check</div>
                  <div className="text-[11px] text-slate-300">
                    {fileRes.file_report.steganography.assessment} (LSB 1s ratio:{' '}
                    {fileRes.file_report.steganography.lsb_ones_ratio})
                  </div>
                </div>
              )}
              {fileRes.file_report.opsec_leaks?.length > 0 && (
                <div className="space-y-1">
                  {fileRes.file_report.opsec_leaks.map((l: string, idx: number) => (
                    <div key={idx} className="text-[11px] text-amber-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> {l}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
