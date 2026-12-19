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
import { CyberSentinelHero3D } from './components/CyberSentinelHero3D';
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

  const handleQuickInvestigate = async (rawInput: string) => {
    setError(null);
    setRunning(true);
    const trimmed = rawInput.trim();
    const isUrl = /^https?:\/\//i.test(trimmed) || /\.[a-z]{2,}(\/|$)/i.test(trimmed);
    const isCrypto = /^(bc1[a-z0-9]{20,}|[13][a-km-zA-HJ-NP-Z1-9]{25,34}|0x[a-fA-F0-9]{40}|4[0-9AB][1-9A-HJ-NP-Za-km-z]{93}|T[A-Za-z1-9]{33})$/i.test(trimmed);
    const normalizedUrl = isUrl && !/^https?:\/\//i.test(trimmed) ? `https://${trimmed}` : null;

    setTitle(`Quick Trace: ${trimmed.slice(0, 42)}`);
    setTargetUrl(isUrl ? (normalizedUrl || trimmed) : '');
    setCryptoCsv(isCrypto ? trimmed : '');
    setAlias(!isUrl && !isCrypto ? trimmed : '');

    try {
      const res = await api.investigate({
        title: `Quick Trace: ${trimmed.slice(0, 42)}`,
        target_url: isUrl ? (normalizedUrl || trimmed) : null,
        raw_html_or_text: null,
        alias: !isUrl && !isCrypto ? trimmed : null,
        crypto_addresses: isCrypto ? [trimmed] : [],
        timestamps: [],
        pgp_key_or_block: null,
        email_headers_or_raw: null,
        use_tor_proxy: trimmed.includes('.onion') || useTor,
        live_blockchain_lookup: liveChain,
        live_osint_lookup: liveOsint,
      });
      setCurrentResult(res);
      await refreshAll();
    } catch (err: any) {
      setError(err.message || 'Quick trace failed');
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

      {/* Minimal Overlay Header (SUN-inspired) */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#101012]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-4">
          {/* Left: Clean Brand Lockup */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-white/[0.05] border border-white/12 flex items-center justify-center p-1 overflow-hidden">
              <img
                src="/tracex-logo.png"
                alt="TraceX Team Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-base font-semibold tracking-tight text-[#f4f2ed]">
                TraceX
              </span>
              <span className="hidden sm:inline text-[11px] font-mono px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-white/60">
                SIH 2026
              </span>
            </div>
          </div>

          {/* Center/Right Navigation Links (underlined active item) */}
          <nav className="flex flex-wrap items-center gap-1 sm:gap-6 order-3 lg:order-2 w-full lg:w-auto justify-center border-t lg:border-t-0 border-white/[0.06] pt-2 lg:pt-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as MainTab)}
                  className={`relative py-2 px-1 text-[13px] font-normal inline-flex items-center gap-1.5 transition cursor-pointer ${
                    active ? 'text-[#f4f2ed] font-medium' : 'text-white/50 hover:text-white/85'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 opacity-75" />
                  <span>{item.label}</span>
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[1px] h-[1.5px] bg-[#f4f2ed]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Pill Action + Tor Status */}
          <div className="flex items-center gap-2 order-2 lg:order-3">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-full border ${
                health?.tor_socks5_active
                  ? 'border-emerald-400/35 text-emerald-300 bg-emerald-400/10'
                  : 'border-white/10 text-white/50 bg-white/[0.02]'
              }`}
            >
              <Shield className="w-3 h-3" />
              Tor {health?.tor_socks5_active ? 'On' : 'Standby'}
            </span>
            <button
              type="button"
              onClick={() => setShowSplash(true)}
              className="mono-pill-btn text-xs px-3.5 py-1.5 cursor-pointer"
              title="Replay 3D Intro"
            >
              3D Intro
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 pt-6 pb-14 space-y-6">
        {activeTab === 'command' && (
          <CyberSentinelHero3D
            engineCount={health?.engines.length ?? 7}
            nodeCount={health?.graph_stats.total_nodes ?? 0}
            edgeCount={health?.graph_stats.total_edges ?? 0}
            actorCount={health?.corpus_actors ?? 0}
            caseCount={health?.saved_investigations ?? 0}
            avgScore={avgScore}
            onQuickInvestigate={handleQuickInvestigate}
            onOpenLabs={() => setActiveTab('labs')}
            onOpenGraph={() => setActiveTab('graph')}
            running={running}
          />
        )}

        {activeTab !== 'command' && (
          <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-white/[0.08]">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-normal tracking-tight text-[#f4f2ed]">
                {activeTab === 'graph'
                  ? 'Entity Attribution Graph'
                  : activeTab === 'labs'
                  ? 'Independent Forensic Labs'
                  : 'Threat Actor Corpus & History'}
              </h1>
              <p className="text-xs sm:text-sm text-white/50 mt-1">
                Monochrome forensic instrumentation isolated to your device workspace.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Actors', val: `${health?.corpus_actors ?? 0}` },
                { label: 'Graph', val: `${health?.graph_stats.total_nodes ?? 0}N · ${health?.graph_stats.total_edges ?? 0}E` },
                { label: 'Cases', val: `${health?.saved_investigations ?? 0}` },
              ].map((k) => (
                <div key={k.label} className="glass-panel rounded-full px-3.5 py-1.5 text-xs flex items-center gap-2">
                  <span className="text-white/45">{k.label}</span>
                  <span className="font-mono text-[#f4f2ed]">{k.val}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {error && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-200 rounded-xl p-3 text-xs">
            <span className="font-medium">Error:</span> {error}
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
                  className="text-left rounded-2xl bg-[#161618] hover:bg-[#1c1c1f] border border-white/[0.08] hover:border-white/25 p-4 transition group cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-mono text-[11px] text-white/50">
                      0{idx + 1} · Scenario
                    </span>
                    <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full border border-white/12 text-white/65 group-hover:bg-[#f4f2ed] group-hover:text-[#111113] group-hover:border-transparent transition inline-flex items-center gap-1">
                      <Sparkles className="w-2.5 h-2.5" /> Load
                    </span>
                  </div>
                  <div className="text-sm font-medium text-[#f4f2ed]">
                    {p.name}
                  </div>
                  <p className="text-xs text-white/50 mt-1 line-clamp-2 leading-relaxed">
                    {p.description}
                  </p>
                </button>
              ))}
            </div>

            {/* Artifact Ingestion Form */}
            <form onSubmit={handleRunInvestigation} className="glass-panel-glow rounded-[22px] p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-white/75" />
                  <h2 className="font-display text-base font-medium text-[#f4f2ed]">
                    Run New Attribution
                  </h2>
                </div>
                <span className="font-mono text-[11px] text-white/45">
                  URL · HTML · Alias · Crypto · PGP · Timestamps
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-white/70 mb-1.5">
                    Case title <span className="text-white">*</span>
                  </label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full bg-[#101012] border border-white/12 rounded-xl px-3.5 py-2 text-sm text-[#f4f2ed] focus:outline-none focus:border-white/45 transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-white/70 mb-1.5">
                    Target website or .onion URL
                  </label>
                  <input
                    value={targetUrl}
                    onChange={(e) => setTargetUrl(e.target.value)}
                    placeholder="https://example.com or http://...onion"
                    className="w-full bg-[#101012] border border-white/12 rounded-xl px-3.5 py-2 text-sm font-mono text-white/90 placeholder:text-white/25 focus:outline-none focus:border-white/45 transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-white/70 mb-1.5">
                    Suspected handle or alias
                  </label>
                  <input
                    value={alias}
                    onChange={(e) => setAlias(e.target.value)}
                    placeholder="e.g. kr0n0s_ops or z3r0kestrel_dev"
                    className="w-full bg-[#101012] border border-white/12 rounded-xl px-3.5 py-2 text-sm font-mono text-[#f4f2ed] placeholder:text-white/25 focus:outline-none focus:border-white/45 transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-white/70 mb-1.5">
                    Threat actor text, ransom note, or raw HTML
                  </label>
                  <textarea
                    rows={4}
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    placeholder="Paste ransom note, darknet forum message, or raw HTML source..."
                    className="w-full bg-[#101012] border border-white/12 rounded-xl p-3 text-sm text-[#f4f2ed] placeholder:text-white/25 focus:outline-none focus:border-white/45 transition"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-white/70 mb-1.5">
                      Crypto wallets (BTC, ETH, XMR)
                    </label>
                    <textarea
                      rows={4}
                      value={cryptoCsv}
                      onChange={(e) => setCryptoCsv(e.target.value)}
                      placeholder="bc1q..., 0x..., 3J98..."
                      className="w-full bg-[#101012] border border-white/12 rounded-xl p-3 text-xs font-mono text-white/85 placeholder:text-white/25 focus:outline-none focus:border-white/45 transition"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-white/70 mb-1.5">
                      Activity timestamps (UTC)
                    </label>
                    <textarea
                      rows={4}
                      value={timestampsCsv}
                      onChange={(e) => setTimestampsCsv(e.target.value)}
                      placeholder="2026-12-10T08:14:00Z"
                      className="w-full bg-[#101012] border border-white/12 rounded-xl p-3 text-xs font-mono text-white/85 placeholder:text-white/25 focus:outline-none focus:border-white/45 transition"
                    />
                  </div>
                </div>
              </div>

              <details className="bg-[#101012]/80 border border-white/[0.08] rounded-xl p-3.5">
                <summary className="text-xs font-medium text-white/65 cursor-pointer select-none">
                  Advanced inputs (PGP public key block &amp; raw email headers)
                </summary>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                  <textarea
                    rows={3}
                    value={pgpBlock}
                    onChange={(e) => setPgpBlock(e.target.value)}
                    placeholder="-----BEGIN PGP PUBLIC KEY BLOCK-----..."
                    className="w-full bg-[#0b0b0d] border border-white/12 rounded-lg p-2.5 text-xs font-mono text-white/85 placeholder:text-white/25"
                  />
                  <textarea
                    rows={3}
                    value={emailHeaders}
                    onChange={(e) => setEmailHeaders(e.target.value)}
                    placeholder="From: ...&#10;Date: ...&#10;X-Originating-IP: ..."
                    className="w-full bg-[#0b0b0d] border border-white/12 rounded-lg p-2.5 text-xs font-mono text-white/85 placeholder:text-white/25"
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
                          ? 'bg-white/10 border-white/40 text-white font-medium'
                          : idx < activeStage
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                          : 'bg-white/[0.02] border-white/[0.08] text-white/35'
                      }`}
                    >
                      0{idx + 1} · {st}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div className="flex flex-wrap gap-5 text-xs font-normal text-white/65">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useTor}
                      onChange={(e) => setUseTor(e.target.checked)}
                      className="accent-zinc-200"
                    />
                    Route via Tor SOCKS5
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={liveChain}
                      onChange={(e) => setLiveChain(e.target.checked)}
                      className="accent-zinc-200"
                    />
                    Mempool BTC lookup
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={liveOsint}
                      onChange={(e) => setLiveOsint(e.target.checked)}
                      className="accent-zinc-200"
                    />
                    GitHub / Keybase OSINT
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={running}
                  className="mono-pill-btn px-5 py-2 inline-flex items-center gap-2 text-xs sm:text-sm cursor-pointer disabled:opacity-60"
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
              <div className="glass-panel rounded-2xl px-4 py-2.5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs text-white/50 mr-1">
                  <History className="w-3.5 h-3.5 text-white/60" />
                  Recent:
                </span>
                {investigations.slice(0, 6).map((inv) => (
                  <div
                    key={inv.id}
                    className={`inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-full border text-xs font-mono transition ${
                      currentResult?.id === inv.id
                        ? 'bg-[#f4f2ed]/15 border-white/40 text-white'
                        : 'bg-white/[0.03] border-white/10 text-white/65 hover:border-white/25'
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
                      className="p-0.5 rounded-full hover:bg-rose-500/20 text-white/45 hover:text-rose-300 transition cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setActiveTab('corpus')}
                  className="ml-auto inline-flex items-center gap-1.5 text-xs text-white/50 hover:text-white transition cursor-pointer"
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

      {/* Monochrome Footer */}
      <footer className="relative z-20 border-t border-white/[0.07] bg-[#101012]/95">
        <div
          className="h-[1.5px] bg-white/45 transition-all duration-150"
          style={{ width: `${Math.max(8, scrollPct)}%` }}
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-white/45">
          <span>
            TraceX® · Private Device Session (<span className="font-mono text-white/65">{getWorkspaceId().slice(0, 10)}</span>)
          </span>
          <span className="font-mono text-[11px]">
            {health?.engines.length ?? 7}/7 Engines · {health?.graph_stats.total_nodes ?? 0} Entities
          </span>
        </div>
      </footer>
    </div>
  );
}

export default App;
