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
    { id: 'command', label: 'Attribution', icon: Cpu },
    { id: 'graph', label: 'Knowledge Graph', icon: Network },
    { id: 'labs', label: 'Forensic Labs', icon: FlaskConical },
    { id: 'corpus', label: 'Corpus & History', icon: Database },
  ];

  return (
    <div className="min-h-screen relative flex flex-col">
      {/* 3D X Entry Intro */}
      {showSplash && <ThreeEntrySplash onDone={() => setShowSplash(false)} />}

      {/* Subtle Ambient 3D Stage */}
      <StageCanvas />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0c0e13]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-4">
          {/* Left: Brand Logo & Title */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center p-1 overflow-hidden">
              <img
                src="/tracex-logo.png"
                alt="TraceX Team Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-bold tracking-tight text-slate-100">
                  TraceX
                </span>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-md border border-[#e07a3f]/30 text-[#f2a679] bg-[#e07a3f]/10">
                  SIH 2026
                </span>
              </div>
              <div className="text-xs text-slate-400">
                Dark Web Threat Actor De-anonymization
              </div>
            </div>
          </div>

          {/* Center: Clean Human Navigation Tabs */}
          <nav className="flex flex-wrap items-center gap-1 sm:gap-5 order-3 lg:order-2 w-full lg:w-auto justify-center border-t lg:border-t-0 border-white/[0.07] pt-2 lg:pt-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as MainTab)}
                  className={`relative py-2 px-1 text-[13px] font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
                    active ? 'text-slate-100' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#e07a3f]' : 'text-slate-500'}`} />
                  <span>{item.label}</span>
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[1px] h-[2px] rounded-full bg-[#e07a3f]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: 3D Intro + Tor + Engine Status */}
          <div className="flex items-center gap-2 order-2 lg:order-3">
            <button
              type="button"
              onClick={() => setShowSplash(true)}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-white/10 text-slate-300 bg-white/[0.03] hover:bg-white/[0.07] transition cursor-pointer"
              title="Replay 3D Intro"
            >
              3D Intro
            </button>
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border ${
                health?.tor_socks5_active
                  ? 'border-sky-500/30 text-sky-300 bg-sky-500/10'
                  : 'border-white/10 text-slate-400 bg-white/[0.02]'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              Tor {health?.tor_socks5_active ? 'Connected' : 'Standby'}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              {health ? `${health.engines.length}/7 Engines` : 'Starting...'}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 pt-7 pb-14 space-y-6">
        {/* Workbench Overview Header */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-5 border-b border-white/[0.08]">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[#e07a3f]">
              Forensic Attribution Workbench · SIH26151
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-100">
              Threat Actor Attribution &amp; Correlation
            </h1>
            <p className="text-sm text-slate-400 max-w-2xl">
              Correlate clearnet &amp; .onion websites, writing stylometry, timezone habits, crypto wallets, PGP keys, and entity graphs.
            </p>
          </div>

          {/* 4 Clean Summary Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
            {[
              { label: 'Tracked Actors', val: `${health?.corpus_actors ?? 0}`, icon: Target, accent: 'text-[#e07a3f]' },
              { label: 'Graph Entities', val: `${health?.graph_stats.total_nodes ?? 0} nodes · ${health?.graph_stats.total_edges ?? 0} edges`, icon: Network, accent: 'text-sky-400' },
              { label: 'Saved Cases', val: `${health?.saved_investigations ?? 0}`, icon: Activity, accent: 'text-emerald-400' },
              { label: 'Avg Confidence', val: avgScore === '—' ? '—' : `${avgScore}%`, icon: Shield, accent: 'text-amber-400' },
            ].map((k) => {
              const Icon = k.icon;
              return (
                <div
                  key={k.label}
                  className="glass-panel rounded-xl px-3.5 py-2.5 min-w-[130px] hover:border-white/15 transition"
                >
                  <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
                    <span>{k.label}</span>
                    <Icon className={`w-3.5 h-3.5 ${k.accent}`} />
                  </div>
                  <div className="font-mono text-sm font-semibold text-slate-100 mt-1 tabular-nums">
                    {k.val}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {error && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-200 rounded-xl p-3 text-xs">
            <span className="font-semibold">Error:</span> {error}
          </div>
        )}

        {activeTab === 'command' && (
          <>
            {/* Scenario Presets */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {presets.map((p, idx) => (
                <button
                  key={p.id}
                  onClick={() => loadPreset(p)}
                  className="text-left rounded-xl bg-[#13161d] hover:bg-[#171b24] border border-white/[0.08] hover:border-[#e07a3f]/40 p-4 transition group cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[11px] font-medium text-[#e07a3f]">
                      Preset {idx + 1}
                    </span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-md border border-white/10 text-slate-400 group-hover:border-[#e07a3f]/40 group-hover:text-[#f2a679] transition inline-flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> Load
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-100 group-hover:text-white transition">
                    {p.name}
                  </div>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                    {p.description}
                  </p>
                </button>
              ))}
            </div>

            {/* Artifact Ingestion Form */}
            <form onSubmit={handleRunInvestigation} className="glass-panel-glow rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[#e07a3f]" />
                  <h2 className="font-display text-base font-semibold text-slate-100">
                    New Investigation
                  </h2>
                </div>
                <span className="text-xs text-slate-400">
                  Accepts live URLs, text samples, aliases, wallets, PGP blocks &amp; timestamps
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Case title <span className="text-[#e07a3f]">*</span>
                  </label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full bg-[#0d1016] border border-white/12 rounded-lg px-3.5 py-2 text-sm text-slate-100 focus:outline-none focus:border-[#e07a3f] transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Target website or .onion URL
                  </label>
                  <input
                    value={targetUrl}
                    onChange={(e) => setTargetUrl(e.target.value)}
                    placeholder="https://example.com or http://...onion"
                    className="w-full bg-[#0d1016] border border-white/12 rounded-lg px-3.5 py-2 text-sm font-mono text-sky-300 placeholder:text-slate-500 focus:outline-none focus:border-[#e07a3f] transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Suspected handle or alias
                  </label>
                  <input
                    value={alias}
                    onChange={(e) => setAlias(e.target.value)}
                    placeholder="e.g. kr0n0s_ops or z3r0kestrel_dev"
                    className="w-full bg-[#0d1016] border border-white/12 rounded-lg px-3.5 py-2 text-sm font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#e07a3f] transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Threat actor text, ransom note, or raw HTML
                  </label>
                  <textarea
                    rows={4}
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    placeholder="Paste ransom note, darknet forum message, or raw HTML source..."
                    className="w-full bg-[#0d1016] border border-white/12 rounded-lg p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#e07a3f] transition"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Crypto wallets (BTC, ETH, XMR)
                    </label>
                    <textarea
                      rows={4}
                      value={cryptoCsv}
                      onChange={(e) => setCryptoCsv(e.target.value)}
                      placeholder="bc1q..., 0x..., 3J98..."
                      className="w-full bg-[#0d1016] border border-white/12 rounded-lg p-3 text-xs font-mono text-amber-300 placeholder:text-slate-500 focus:outline-none focus:border-[#e07a3f] transition"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Activity timestamps (UTC)
                    </label>
                    <textarea
                      rows={4}
                      value={timestampsCsv}
                      onChange={(e) => setTimestampsCsv(e.target.value)}
                      placeholder="2026-12-10T08:14:00Z"
                      className="w-full bg-[#0d1016] border border-white/12 rounded-lg p-3 text-xs font-mono text-sky-300 placeholder:text-slate-500 focus:outline-none focus:border-[#e07a3f] transition"
                    />
                  </div>
                </div>
              </div>

              <details className="bg-[#0d1016]/70 border border-white/[0.08] rounded-xl p-3.5">
                <summary className="text-xs font-medium text-slate-300 cursor-pointer select-none">
                  Advanced inputs (PGP public key block &amp; raw email headers)
                </summary>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                  <textarea
                    rows={3}
                    value={pgpBlock}
                    onChange={(e) => setPgpBlock(e.target.value)}
                    placeholder="-----BEGIN PGP PUBLIC KEY BLOCK-----..."
                    className="w-full bg-[#090b10] border border-white/12 rounded-lg p-2.5 text-xs font-mono text-slate-200 placeholder:text-slate-600"
                  />
                  <textarea
                    rows={3}
                    value={emailHeaders}
                    onChange={(e) => setEmailHeaders(e.target.value)}
                    placeholder="From: ...&#10;Date: ...&#10;X-Originating-IP: ..."
                    className="w-full bg-[#090b10] border border-white/12 rounded-lg p-2.5 text-xs font-mono text-slate-200 placeholder:text-slate-600"
                  />
                </div>
              </details>

              {running && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-1">
                  {PIPELINE_STAGES.map((st, idx) => (
                    <div
                      key={st}
                      className={`text-xs px-3 py-2 rounded-lg border transition ${
                        idx === activeStage
                          ? 'bg-[#e07a3f]/15 border-[#e07a3f]/50 text-[#f6b88f] font-medium'
                          : idx < activeStage
                          ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                          : 'bg-white/[0.02] border-white/[0.08] text-slate-500'
                      }`}
                    >
                      {idx + 1}. {st}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div className="flex flex-wrap gap-5 text-xs font-medium text-slate-300">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useTor}
                      onChange={(e) => setUseTor(e.target.checked)}
                      className="accent-[#d46b2c]"
                    />
                    Route via Tor SOCKS5
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={liveChain}
                      onChange={(e) => setLiveChain(e.target.checked)}
                      className="accent-[#d46b2c]"
                    />
                    Mempool BTC lookup
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={liveOsint}
                      onChange={(e) => setLiveOsint(e.target.checked)}
                      className="accent-[#d46b2c]"
                    />
                    GitHub / Keybase OSINT
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={running}
                  className="copper-btn px-5 py-2.5 rounded-lg inline-flex items-center gap-2 text-sm font-medium transition cursor-pointer disabled:opacity-60"
                >
                  {running ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Running Attribution...</span>
                    </>
                  ) : (
                    <>
                      <span>Run Attribution</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Recent Searches Quick Strip with Individual Delete */}
            {investigations.length > 0 && (
              <div className="glass-panel rounded-xl px-4 py-2.5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 mr-1">
                  <History className="w-3.5 h-3.5 text-[#e07a3f]" />
                  Recent searches:
                </span>
                {investigations.slice(0, 6).map((inv) => (
                  <div
                    key={inv.id}
                    className={`inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-lg border text-xs font-mono transition ${
                      currentResult?.id === inv.id
                        ? 'bg-[#e07a3f]/15 border-[#e07a3f]/45 text-[#f6b88f]'
                        : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setCurrentResult(inv)}
                      className="truncate max-w-[175px] hover:text-white cursor-pointer"
                      title={inv.title}
                    >
                      {inv.target_value}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteRecent(e, inv.id)}
                      title={`Delete ${inv.title}`}
                      aria-label={`Delete recent search ${inv.title}`}
                      className="p-0.5 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setActiveTab('corpus')}
                  className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Manage all ({investigations.length})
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

      {/* Footer */}
      <footer className="relative z-20 border-t border-white/[0.08] bg-[#0c0e13]/95">
        <div
          className="h-[2px] bg-[#d46b2c]/75 transition-all duration-150"
          style={{ width: `${Math.max(8, scrollPct)}%` }}
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            TraceX · Private Device Session (<span className="font-mono text-slate-300">{getWorkspaceId().slice(0, 10)}</span>)
          </span>
          <span>
            {health?.engines.length ?? 7} active engines · {health?.graph_stats.total_nodes ?? 0} graph entities
          </span>
        </div>
      </footer>
    </div>
  );
}

export default App;
