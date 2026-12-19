import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Cpu,
  Database,
  FlaskConical,
  History,
  Loader2,
  Network,
  Shield,
  Sparkles,
  Target,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { api, getWorkspaceId } from './api';
import { CorpusManager } from './components/CorpusManager';
import { ForensicLabs } from './components/ForensicLabs';
import { KnowledgeGraph } from './components/KnowledgeGraph';
import { ResultsPanel } from './components/ResultsPanel';
import { StageCanvas } from './components/StageCanvas';
import { ThreeEntrySplash } from './components/ThreeEntrySplash';
import type {
  GraphData,
  HealthResponse,
  InvestigationRecord,
  PresetCase,
  ThreatActor,
} from './types';

type MainTab = 'command' | 'graph' | 'labs' | 'corpus';

const PIPELINE_STAGES = [
  'Web / TLS / RDAP / CT',
  'ML Stylometry',
  'Crypto & Mempool',
  'Circadian Timezone',
  'PGP & Alias OSINT',
  'Fusion & Graph',
];

export function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('command');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [presets, setPresets] = useState<PresetCase[]>([]);
  const [actors, setActors] = useState<ThreatActor[]>([]);
  const [investigations, setInvestigations] = useState<InvestigationRecord[]>([]);
  const [graph, setGraph] = useState<GraphData | null>(null);
  const [scrollPct, setScrollPct] = useState(0);
  const [showSplash, setShowSplash] = useState(true);

  // Investigation Form State
  const [title, setTitle] = useState('TraceX Attribution Case #01');
  const [targetUrl, setTargetUrl] = useState('');
  const [rawText, setRawText] = useState('');
  const [alias, setAlias] = useState('');
  const [cryptoCsv, setCryptoCsv] = useState('');
  const [timestampsCsv, setTimestampsCsv] = useState('');
  const [pgpBlock, setPgpBlock] = useState('');
  const [emailHeaders, setEmailHeaders] = useState('');
  const [useTor, setUseTor] = useState(false);
  const [liveChain, setLiveChain] = useState(true);
  const [liveOsint, setLiveOsint] = useState(true);

  const [running, setRunning] = useState(false);
  const [activeStage, setActiveStage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [currentResult, setCurrentResult] = useState<InvestigationRecord | null>(null);

  const refreshAll = async () => {
    try {
      const [h, p, a, invs, g] = await Promise.all([
        api.health(),
        api.presets(),
        api.listActors(),
        api.listInvestigations(),
        api.getGraph(),
      ]);
      setHealth(h);
      setPresets(p);
      setActors(a);
      setInvestigations(invs);
      setGraph(g);
    } catch (e: any) {
      setError(e.message);
    }
  };

  useEffect(() => {
    refreshAll();
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      setScrollPct(Math.min(100, Math.round((window.scrollY / max) * 100)));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!running) {
      setActiveStage(0);
      return;
    }
    const timer = setInterval(() => {
      setActiveStage((s) => (s + 1) % PIPELINE_STAGES.length);
    }, 650);
    return () => clearInterval(timer);
  }, [running]);

  const loadPreset = (p: PresetCase) => {
    const d = p.payload as any;
    setTitle(d.title || p.name);
    setTargetUrl(d.target_url || '');
    setRawText(d.raw_html_or_text || '');
    setAlias(d.alias || '');
    setCryptoCsv((d.crypto_addresses || []).join(', '));
    setTimestampsCsv((d.timestamps || []).join(', '));
    setPgpBlock(d.pgp_key_or_block || '');
    setEmailHeaders(d.email_headers_or_raw || '');
    setUseTor(Boolean(d.use_tor_proxy));
    setLiveChain(d.live_blockchain_lookup !== false);
    setLiveOsint(Boolean(d.live_osint_lookup));
  };

  const handleRunInvestigation = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setRunning(true);
    try {
      const payload = {
        title: title.trim() || 'Untitled TraceX Case',
        target_url: targetUrl.trim() || null,
        raw_html_or_text: rawText.trim() || null,
        alias: alias.trim() || null,
        crypto_addresses: cryptoCsv
          .split(/[\s,]+/)
          .map((s) => s.trim())
          .filter(Boolean),
        timestamps: timestampsCsv
          .split(/[\n,]+/)
          .map((s) => s.trim())
          .filter(Boolean),
        pgp_key_or_block: pgpBlock.trim() || null,
        email_headers_or_raw: emailHeaders.trim() || null,
        use_tor_proxy: useTor,
        live_blockchain_lookup: liveChain,
        live_osint_lookup: liveOsint,
      };
      const res = await api.investigate(payload);
      setCurrentResult(res);
      await refreshAll();
    } catch (err: any) {
      setError(err.message || 'Investigation failed');
    } finally {
      setRunning(false);
    }
  };

  const handleDeleteRecent = async (e: React.MouseEvent, invId: string) => {
    e.stopPropagation();
    try {
      await api.deleteInvestigation(invId);
      if (currentResult?.id === invId) setCurrentResult(null);
      await refreshAll();
    } catch (err: any) {
      setError(err.message || 'Failed to delete history item');
    }
  };

  const avgScore =
    investigations.length > 0
      ? (
          investigations.reduce((acc, inv) => acc + (inv.attribution_score || 0), 0) /
          investigations.length
        ).toFixed(1)
      : '—';

  const navItems = [
    { id: 'command', num: '01', label: 'ATTRIBUTION', icon: Cpu },
    { id: 'graph', num: '02', label: 'KNOWLEDGE GRAPH', icon: Network },
    { id: 'labs', num: '03', label: 'FORENSIC LABS', icon: FlaskConical },
    { id: 'corpus', num: '04', label: 'CORPUS & HISTORY', icon: Database },
  ];

  return (
    <div className="min-h-screen relative flex flex-col">
      {/* 3D Extruded X Entry Curtain (Techkriti-inspired) */}
      {showSplash && <ThreeEntrySplash onDone={() => setShowSplash(false)} />}

      {/* 3D Projected Wireframe & Ember Canvas Stage */}
      <StageCanvas />

      {/* 3D Verse Left Margin Vertical HUD Rule */}
      <div className="hidden 2xl:flex fixed left-4 top-28 bottom-14 z-20 flex-col items-center justify-between pointer-events-none">
        <div className="w-px h-16 bg-gradient-to-b from-transparent to-white/20" />
        <span className="font-mono text-[9px] tracking-[0.38em] text-white/35 -rotate-90 whitespace-nowrap">
          SIH 2026 // SIH26151
        </span>
        <div className="w-px h-16 bg-gradient-to-t from-transparent to-[#ff4800]/50" />
      </div>

      {/* 3D Verse Right Margin Tick-Mark Depth Ruler */}
      <div className="hidden 2xl:flex fixed right-4 top-28 bottom-14 z-20 flex-col items-center justify-between pointer-events-none">
        <span className="font-mono text-[9px] text-[#ffb347]/60">00</span>
        <div className="relative h-56 w-3 flex flex-col justify-between items-end">
          {Array.from({ length: 13 }).map((_, i) => (
            <span
              key={i}
              className={`block h-px ${i % 4 === 0 ? 'w-3 bg-white/40' : 'w-1.5 bg-white/15'}`}
            />
          ))}
          <span
            className="absolute right-0 w-4 h-0.5 bg-[#ff4800] shadow-[0_0_10px_#ff4800] transition-all duration-150"
            style={{ top: `${scrollPct}%` }}
          />
        </div>
        <span className="font-mono text-[9px] text-white/35">100</span>
      </div>

      {/* Top Glass HUD Navbar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#05060a]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-4">
          {/* Left: Extracted Team Logo + Brand */}
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-white/[0.04] border border-[#ffb347]/35 flex items-center justify-center p-1 shadow-[0_0_24px_-6px_rgba(255,179,71,0.45)] overflow-hidden">
              <img
                src="/tracex-logo.png"
                alt="TraceX Team Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <span className="font-display text-lg font-extrabold tracking-[0.14em] text-[#eef3ff]">
                  TRACEX
                </span>
                <span className="font-mono text-[10px] tracking-[0.22em] px-2 py-0.5 rounded-full border border-[#ffb347]/40 text-[#ffb347] bg-[#ffb347]/10">
                  SIH 2026
                </span>
              </div>
              <div className="font-mono text-[10px] tracking-[0.22em] text-white/45 uppercase">
                Dark Web Threat Actor De-anonymization
              </div>
            </div>
          </div>

          {/* Center: Editorial Underline Navigation */}
          <nav className="flex flex-wrap items-center gap-1 sm:gap-5 order-3 lg:order-2 w-full lg:w-auto justify-center border-t lg:border-t-0 border-white/10 pt-2 lg:pt-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as MainTab)}
                  className={`relative py-2 px-1 font-mono text-[11px] tracking-[0.16em] inline-flex items-center gap-1.5 transition ${
                    active ? 'text-[#eef3ff] font-semibold' : 'text-white/50 hover:text-white/85'
                  }`}
                >
                  <span className={active ? 'text-[#ff4800]' : 'text-white/30'}>{item.num}</span>
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[1px] h-[2px] bg-[#ff4800] shadow-[0_0_12px_#ff4800]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Replay 3D Intro + Tor + Neon Lime Status Pill */}
          <div className="flex items-center gap-2 order-2 lg:order-3">
            <button
              type="button"
              onClick={() => setShowSplash(true)}
              className="hidden sm:inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] px-2.5 py-1.5 rounded-full border border-[#ffb347]/35 text-[#ffb347] bg-[#ffb347]/10 hover:bg-[#ffb347]/20 transition cursor-pointer"
              title="Replay 3D Intro"
            >
              3D INTRO
            </button>
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.18em] px-3 py-1.5 rounded-full border ${
                health?.tor_socks5_active
                  ? 'border-[#7fe3ff]/40 text-[#7fe3ff] bg-[#7fe3ff]/10'
                  : 'border-white/15 text-white/55 bg-white/[0.03]'
              }`}
            >
              <Shield className="w-3 h-3" />
              TOR {health?.tor_socks5_active ? 'ONLINE' : 'STANDBY'}
            </span>
            <span className="lime-pill font-mono text-[10px] font-bold tracking-[0.18em] px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5">
              <Activity className="w-3 h-3" />
              {health ? `${health.engines.length}/7 LIVE` : 'BOOTING'}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 pt-6 pb-14 space-y-6">
        {/* Hero HUD Strip */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-2 border-b border-white/10">
          <div className="space-y-1.5">
            <div className="font-mono text-[10px] tracking-[0.32em] text-[#7fe3ff] uppercase">
              00 // MULTI-MODAL FORENSIC ATTRIBUTION ENGINE
            </div>
            <h1 className="font-anton text-3xl sm:text-4xl lg:text-[42px] leading-none uppercase text-[#eef3ff]">
              UNMASK ANONYMOUS{' '}
              <span className="text-[#ffb347] amber-text-glow">THREAT ACTORS.</span>
            </h1>
            <p className="text-xs sm:text-sm text-white/60 max-w-2xl font-light">
              Correlating live Clearnet/.onion OSINT, TLS &amp; RDAP telemetry, ML Stylometry,
              Circadian Timezones, Cryptocurrency Forensics, and NetworkX Knowledge Graphs.
            </p>
          </div>

          {/* 4 Numbered KPI HUD Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
            {[
              { num: '01', label: 'CORPUS', val: `${health?.corpus_actors ?? 0} ACTORS`, icon: Target, accent: 'text-[#ff4800]' },
              { num: '02', label: 'GRAPH', val: `${health?.graph_stats.total_nodes ?? 0}N·${health?.graph_stats.total_edges ?? 0}E`, icon: Network, accent: 'text-[#7fe3ff]' },
              { num: '03', label: 'DOSSIERS', val: `${health?.saved_investigations ?? 0} CASES`, icon: Activity, accent: 'text-[#b6ff3d]' },
              { num: '04', label: 'AVG SCORE', val: avgScore === '—' ? '—' : `${avgScore}%`, icon: Shield, accent: 'text-[#ffb347]' },
            ].map((k) => {
              const Icon = k.icon;
              return (
                <div
                  key={k.num}
                  className="glass-panel rounded-xl px-3.5 py-2.5 min-w-[125px] hover:border-white/25 transition"
                >
                  <div className="flex items-center justify-between font-mono text-[9px] tracking-[0.2em] text-white/40">
                    <span>{k.num} // {k.label}</span>
                    <Icon className={`w-3.5 h-3.5 ${k.accent}`} />
                  </div>
                  <div className="font-mono text-sm font-bold text-[#eef3ff] mt-1 tabular-nums">
                    {k.val}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {error && (
          <div className="bg-[#ff4800]/15 border border-[#ff4800]/45 text-[#ffb347] rounded-xl p-3 text-xs font-mono">
            ERROR // {error}
          </div>
        )}

        {activeTab === 'command' && (
          <>
            {/* Numbered Glass Preset Cards (Techkriti FAQ / 3D Verse Style) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {presets.map((p, idx) => (
                <button
                  key={p.id}
                  onClick={() => loadPreset(p)}
                  className="text-left rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/12 hover:border-[#ffb347]/45 backdrop-blur-md p-4 transition group"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-mono text-[11px] tabular-nums text-[#ffb347] tracking-[0.2em]">
                      0{idx + 1} // PRESET
                    </span>
                    <span className="font-mono text-[10px] tracking-[0.18em] px-2 py-0.5 rounded-full border border-white/15 text-white/60 group-hover:border-[#ff4800] group-hover:text-[#ff4800] transition inline-flex items-center gap-1">
                      <Sparkles className="w-2.5 h-2.5" /> LOAD
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-[#eef3ff] group-hover:text-[#ffb347] transition">
                    {p.name}
                  </div>
                  <p className="text-[11px] text-white/55 mt-1 line-clamp-2 font-light">
                    {p.description}
                  </p>
                </button>
              ))}
            </div>

            {/* Multi-Modal Investigation Form (3D Verse HUD Form Style) */}
            <form onSubmit={handleRunInvestigation} className="glass-panel-glow rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
                <div className="flex items-center gap-2.5">
                  <Zap className="w-4 h-4 text-[#ff4800]" />
                  <h2 className="font-display text-xs sm:text-sm tracking-[0.14em] uppercase text-[#eef3ff]">
                    Target &amp; Artifact Ingestion Console
                  </h2>
                </div>
                <span className="font-mono text-[10px] tracking-[0.2em] text-white/45 uppercase">
                  Clearnet · .onion · Text · Crypto · PGP · Temporal
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block font-mono text-[10px] tracking-[0.2em] uppercase text-white/60 mb-1.5">
                    01. Case Title <span className="text-[#ff4800]">*</span>
                  </label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full bg-white/[0.03] border border-white/15 rounded-lg px-3.5 py-2.5 text-xs text-[#eef3ff] focus:outline-none focus:border-[#ff4800] transition"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] tracking-[0.2em] uppercase text-white/60 mb-1.5">
                    02. Target Website / .onion URL
                  </label>
                  <input
                    value={targetUrl}
                    onChange={(e) => setTargetUrl(e.target.value)}
                    placeholder="https://example.com or http://...onion"
                    className="w-full bg-white/[0.03] border border-white/15 rounded-lg px-3.5 py-2.5 text-xs font-mono text-[#7fe3ff] placeholder:text-white/25 focus:outline-none focus:border-[#ff4800] transition"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] tracking-[0.2em] uppercase text-white/60 mb-1.5">
                    03. Suspected Handle / Alias
                  </label>
                  <input
                    value={alias}
                    onChange={(e) => setAlias(e.target.value)}
                    placeholder="e.g. kr0n0s_ops or z3r0kestrel_dev"
                    className="w-full bg-white/[0.03] border border-white/15 rounded-lg px-3.5 py-2.5 text-xs font-mono text-[#eef3ff] placeholder:text-white/25 focus:outline-none focus:border-[#ff4800] transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[10px] tracking-[0.2em] uppercase text-white/60 mb-1.5">
                    04. Threat Actor Text, Ransom Note, or Raw HTML
                  </label>
                  <textarea
                    rows={4}
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    placeholder="Paste ransom note, darknet forum message, or raw HTML source..."
                    className="w-full bg-white/[0.03] border border-white/15 rounded-lg p-3 text-xs text-[#eef3ff] placeholder:text-white/25 focus:outline-none focus:border-[#ff4800] transition"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono text-[10px] tracking-[0.2em] uppercase text-white/60 mb-1.5">
                      05. Crypto Wallets (BTC/ETH/XMR)
                    </label>
                    <textarea
                      rows={4}
                      value={cryptoCsv}
                      onChange={(e) => setCryptoCsv(e.target.value)}
                      placeholder="bc1q..., 0x..., 3J98..."
                      className="w-full bg-white/[0.03] border border-white/15 rounded-lg p-3 text-xs font-mono text-[#ffb347] placeholder:text-white/25 focus:outline-none focus:border-[#ff4800] transition"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] tracking-[0.2em] uppercase text-white/60 mb-1.5">
                      06. Activity Timestamps (UTC)
                    </label>
                    <textarea
                      rows={4}
                      value={timestampsCsv}
                      onChange={(e) => setTimestampsCsv(e.target.value)}
                      placeholder="2026-12-10T08:14:00Z"
                      className="w-full bg-white/[0.03] border border-white/15 rounded-lg p-3 text-xs font-mono text-[#7fe3ff] placeholder:text-white/25 focus:outline-none focus:border-[#ff4800] transition"
                    />
                  </div>
                </div>
              </div>

              <details className="bg-white/[0.02] border border-white/10 rounded-xl p-3.5">
                <summary className="font-mono text-[11px] tracking-[0.16em] uppercase text-white/70 cursor-pointer">
                  + Advanced Inputs (PGP Public Key Block &amp; Raw Email Headers)
                </summary>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                  <textarea
                    rows={3}
                    value={pgpBlock}
                    onChange={(e) => setPgpBlock(e.target.value)}
                    placeholder="-----BEGIN PGP PUBLIC KEY BLOCK-----..."
                    className="w-full bg-black/40 border border-white/15 rounded-lg p-2.5 text-[11px] font-mono text-white/85"
                  />
                  <textarea
                    rows={3}
                    value={emailHeaders}
                    onChange={(e) => setEmailHeaders(e.target.value)}
                    placeholder="From: ...&#10;Date: ...&#10;X-Originating-IP: ..."
                    className="w-full bg-black/40 border border-white/15 rounded-lg p-2.5 text-[11px] font-mono text-white/85"
                  />
                </div>
              </details>

              {running && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-1">
                  {PIPELINE_STAGES.map((st, idx) => (
                    <div
                      key={st}
                      className={`text-[10px] font-mono px-2.5 py-2 rounded-lg border transition ${
                        idx === activeStage
                          ? 'bg-[#ff4800]/20 border-[#ff4800]/60 text-[#ffb347]'
                          : idx < activeStage
                          ? 'bg-[#b6ff3d]/10 border-[#b6ff3d]/40 text-[#b6ff3d]'
                          : 'bg-white/[0.02] border-white/10 text-white/35'
                      }`}
                    >
                      0{idx + 1}. {st}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div className="flex flex-wrap gap-5 font-mono text-[11px] text-white/70">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useTor}
                      onChange={(e) => setUseTor(e.target.checked)}
                      className="accent-[#ff4800]"
                    />
                    TOR SOCKS5
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={liveChain}
                      onChange={(e) => setLiveChain(e.target.checked)}
                      className="accent-[#ff4800]"
                    />
                    MEMPOOL BTC
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={liveOsint}
                      onChange={(e) => setLiveOsint(e.target.checked)}
                      className="accent-[#ff4800]"
                    />
                    GITHUB / KEYBASE OSINT
                  </label>
                </div>

                {/* Techkriti Conic-Spinning Glow CTA Pill */}
                <button
                  type="submit"
                  disabled={running}
                  className="conic-cta-wrap group cursor-pointer disabled:opacity-60"
                >
                  <span className="conic-cta-ring" />
                  <span className="conic-cta-inner px-5 py-2 inline-flex items-center gap-3 font-mono text-xs font-semibold tracking-[0.18em] uppercase text-[#eef3ff] group-hover:text-[#ffb347] transition">
                    {running ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-[#ff4800]" />
                        <span>EXECUTING PIPELINE...</span>
                      </>
                    ) : (
                      <>
                        <span>EXECUTE TRACEX PIPELINE</span>
                        <span className="w-8 h-8 rounded-full bg-[#ff4800] text-[#05060a] flex items-center justify-center group-hover:translate-x-0.5 transition">
                          <ArrowRight className="w-4 h-4" />
                        </span>
                      </>
                    )}
                  </span>
                </button>
              </div>
            </form>

            {/* Recent Searches Quick Strip with Individual Delete */}
            {investigations.length > 0 && (
              <div className="glass-panel rounded-xl px-4 py-2.5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.18em] uppercase text-white/50 mr-1">
                  <History className="w-3.5 h-3.5 text-[#ffb347]" />
                  Recent Searches:
                </span>
                {investigations.slice(0, 6).map((inv) => (
                  <div
                    key={inv.id}
                    className={`inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-full border text-[11px] font-mono transition ${
                      currentResult?.id === inv.id
                        ? 'bg-[#ff4800]/15 border-[#ff4800]/55 text-[#ffb347]'
                        : 'bg-white/[0.03] border-white/12 text-white/75 hover:border-white/30'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setCurrentResult(inv)}
                      className="truncate max-w-[170px] hover:text-[#ffb347]"
                      title={inv.title}
                    >
                      {inv.target_value}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteRecent(e, inv.id)}
                      title={`Delete ${inv.title}`}
                      aria-label={`Delete recent search ${inv.title}`}
                      className="p-0.5 rounded-full hover:bg-[#ff4800]/30 text-white/45 hover:text-[#ff4800] transition"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setActiveTab('corpus')}
                  className="ml-auto inline-flex items-center gap-1 font-mono text-[10px] tracking-[0.16em] uppercase text-white/50 hover:text-[#ffb347] transition"
                >
                  <Trash2 className="w-3 h-3" />
                  Manage All ({investigations.length})
                </button>
              </div>
            )}

            {currentResult && <ResultsPanel investigation={currentResult} />}
          </>
        )}

        {activeTab === 'graph' && <KnowledgeGraph graph={graph} onRefresh={refreshAll} />}

        {activeTab === 'labs' && <ForensicLabs />}

        {activeTab === 'corpus' && (
          <CorpusManager
            actors={actors}
            investigations={investigations}
            activeInvestigationId={currentResult?.id}
            onRefresh={refreshAll}
            onSelectInvestigation={(inv) => {
              setCurrentResult(inv);
              setActiveTab('command');
            }}
            onDeletedInvestigation={(deletedId) => {
              if (deletedId === 'ALL' || currentResult?.id === deletedId) {
                setCurrentResult(null);
              }
            }}
          />
        )}
      </main>

      {/* 3D Verse Bottom Edge Telemetry Bar */}
      <footer className="relative z-20 border-t border-white/10 bg-[#05060a]/90 backdrop-blur-md">
        <div
          className="h-[2px] bg-gradient-to-r from-[#ff4800] via-[#ffb347] to-[#b6ff3d] transition-all duration-150"
          style={{ width: `${Math.max(12, scrollPct)}%` }}
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] tracking-[0.2em] text-white/45 uppercase">
          <span>
            TRACEX // ISOLATED DEVICE SESSION ({getWorkspaceId().slice(0, 10)})
          </span>
          <span className="text-[#ffb347]/80">
            LAYER {String(health?.engines.length ?? 7).padStart(2, '0')} / 07 ·{' '}
            {health?.graph_stats.total_nodes ?? 0} ENTITIES
          </span>
        </div>
      </footer>
    </div>
  );
}

export default App;
