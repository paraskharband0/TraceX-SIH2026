import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Clock,
  Coins,
  Cpu,
  Database,
  Eye,
  FlaskConical,
  Globe,
  History,
  KeyRound,
  Loader2,
  Network,
  Radar,
  RotateCcw,
  Shield,
  Sparkles,
  Target,
  Trash2,
  Users,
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
import { VisionStudio } from './components/VisionStudio';
import type {
  GraphData,
  HealthResponse,
  InvestigationRecord,
  PresetCase,
  ThreatActor,
} from './types';

type MainTab = 'command' | 'graph' | 'vision' | 'labs' | 'corpus';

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

  // Live client-side IOC pre-scanner & engine readiness matrix
  const liveSignals = useMemo(() => {
    const combined = `${targetUrl}\n${rawText}\n${cryptoCsv}\n${emailHeaders}\n${pgpBlock}`;
    const urls = combined.match(/https?:\/\/[^\s"'<>]+/gi) || [];
    const onions = combined.match(/[a-z2-7]{16,56}\.onion/gi) || [];
    const wallets = combined.match(/\b(?:bc1[a-z0-9]{20,62}|[13][a-km-zA-HJ-NP-Z1-9]{25,34}|0x[a-fA-F0-9]{40}|4[0-9AB][1-9A-HJ-NP-Za-km-z]{93}|T[A-Za-z1-9]{33})\b/g) || [];
    const emails = combined.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [];
    const ips = combined.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g) || [];
    const tsList = timestampsCsv
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const words = rawText.trim().split(/\s+/).filter(Boolean).length;
    const hasPgp = pgpBlock.includes('BEGIN PGP');
    const hasEmail = emailHeaders.trim().length > 10;

    const engines = [
      {
        id: 'web',
        name: 'Web / TLS / RDAP',
        weight: '0.28',
        armed: Boolean(targetUrl.trim()),
        detail: targetUrl.trim() ? (targetUrl.includes('.onion') ? 'Tor Onion Probe' : 'Live Clearnet') : 'Awaiting URL',
        icon: Globe,
      },
      {
        id: 'stylo',
        name: 'ML Stylometry',
        weight: '0.25',
        armed: words >= 5 || Boolean(targetUrl.trim()),
        detail: words > 0 ? `${words} words queued` : 'Min 5 words',
        icon: Cpu,
      },
      {
        id: 'crypto',
        name: 'Crypto & Mempool',
        weight: '0.22',
        armed: wallets.length > 0,
        detail: wallets.length > 0 ? `${wallets.length} wallet(s)` : 'BTC / ETH / XMR',
        icon: Coins,
      },
      {
        id: 'pgp',
        name: 'PGP & Email Forensics',
        weight: '0.20',
        armed: hasPgp || hasEmail,
        detail: hasPgp ? 'RFC-4880 Key' : hasEmail ? 'Email Hops' : 'Optional block',
        icon: KeyRound,
      },
      {
        id: 'alias',
        name: 'Alias & OSINT',
        weight: '0.18',
        armed: Boolean(alias.trim()) || emails.length > 0,
        detail: alias.trim() ? alias.trim() : emails.length > 0 ? `${emails.length} email(s)` : 'Handle lookup',
        icon: Users,
      },
      {
        id: 'temporal',
        name: 'Circadian Timezone',
        weight: '0.12',
        armed: tsList.length > 0 || hasEmail,
        detail: tsList.length > 0 ? `${tsList.length} timestamp(s)` : 'UTC pattern',
        icon: Clock,
      },
    ];

    const armedCount = engines.filter((e) => e.armed).length;
    return {
      urls: urls.length,
      onions: onions.length,
      wallets: wallets.length,
      emails: emails.length,
      ips: ips.length,
      timestamps: tsList.length,
      words,
      engines,
      armedCount,
      readinessPct: Math.round((armedCount / 6) * 100),
    };
  }, [targetUrl, rawText, cryptoCsv, timestampsCsv, pgpBlock, emailHeaders, alias]);

  const clearForm = () => {
    setTitle('TraceX Attribution Case #01');
    setTargetUrl('');
    setRawText('');
    setAlias('');
    setCryptoCsv('');
    setTimestampsCsv('');
    setPgpBlock('');
    setEmailHeaders('');
  };

  const navItems = [
    { id: 'command', label: 'Attribution', icon: Cpu },
    { id: 'graph', label: 'Knowledge Graph', icon: Network },
    { id: 'vision', label: 'Computer Vision', icon: Eye },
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
            engineCount={health?.engines.length ?? 8}
            nodeCount={health?.graph_stats.total_nodes ?? 0}
            edgeCount={health?.graph_stats.total_edges ?? 0}
            actorCount={health?.corpus_actors ?? 0}
            caseCount={health?.saved_investigations ?? 0}
            avgScore={avgScore}
            onQuickInvestigate={handleQuickInvestigate}
            onOpenLabs={() => setActiveTab('vision')}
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
                  : activeTab === 'vision'
                  ? 'Computer Vision Forensics Studio'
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
            {/* 6-Engine Live Readiness Telemetry Matrix */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {liveSignals.engines.map((eng) => {
                const Icon = eng.icon;
                return (
                  <div
                    key={eng.id}
                    className={`rounded-xl px-3.5 py-2.5 border transition ${
                      eng.armed
                        ? 'bg-[#171a21] border-sky-400/35'
                        : 'bg-[#141519] border-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/80">
                        <Icon className={`w-3.5 h-3.5 ${eng.armed ? 'text-sky-300' : 'text-white/40'}`} />
                        {eng.name}
                      </span>
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          eng.armed ? 'bg-emerald-400' : 'bg-white/20'
                        }`}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono">
                      <span className={eng.armed ? 'text-sky-200 truncate max-w-[110px]' : 'text-white/40'}>
                        {eng.detail}
                      </span>
                      <span className="text-white/35">w={eng.weight}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Scenario Presets */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {presets.map((p, idx) => (
                <button
                  key={p.id}
                  onClick={() => loadPreset(p)}
                  className="text-left rounded-2xl bg-[#15161a] hover:bg-[#1b1c22] border border-white/[0.08] hover:border-sky-400/35 p-4 transition group cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-mono text-[11px] text-sky-300/80">
                      0{idx + 1} · Scenario Vector
                    </span>
                    <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full border border-white/12 text-white/70 group-hover:bg-[#f4f2ed] group-hover:text-[#111113] group-hover:border-transparent transition inline-flex items-center gap-1">
                      <Sparkles className="w-2.5 h-2.5" /> Load Case
                    </span>
                  </div>
                  <div className="text-sm font-medium text-[#f4f2ed]">{p.name}</div>
                  <p className="text-xs text-white/50 mt-1 line-clamp-2 leading-relaxed">
                    {p.description}
                  </p>
                </button>
              ))}
            </div>

            {/* 8 / 4 Asymmetric Advanced Ingestion Workbench */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Left 8 Columns: Structured 4-Layer Ingestion Console */}
              <form
                onSubmit={handleRunInvestigation}
                className="xl:col-span-8 glass-panel-glow rounded-[22px] p-5 sm:p-6 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/10 flex items-center justify-center">
                      <Radar className="w-4 h-4 text-sky-300" />
                    </div>
                    <div>
                      <h2 className="font-display text-sm sm:text-base font-medium text-[#f4f2ed]">
                        Multi-Modal Forensic Ingestion Matrix
                      </h2>
                      <div className="text-[11px] text-white/45">
                        Cross-correlates network infrastructure, NLP stylometry, ledger heuristics &amp; identity leaks
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={clearForm}
                    className="inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-lg border border-white/10 text-white/55 hover:text-white hover:border-white/25 transition cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>
                </div>

                {/* Live Client-Side Pre-Scan Telemetry Counters */}
                <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-[#0b0c10] border border-white/[0.07] text-[11px] font-mono">
                  <span className="text-white/40 mr-1">IOC Pre-Scan:</span>
                  {[
                    { k: 'URLs', v: liveSignals.urls, active: liveSignals.urls > 0 },
                    { k: '.onion', v: liveSignals.onions, active: liveSignals.onions > 0 },
                    { k: 'Wallets', v: liveSignals.wallets, active: liveSignals.wallets > 0 },
                    { k: 'Emails', v: liveSignals.emails, active: liveSignals.emails > 0 },
                    { k: 'IPv4', v: liveSignals.ips, active: liveSignals.ips > 0 },
                    { k: 'UTC', v: liveSignals.timestamps, active: liveSignals.timestamps > 0 },
                    { k: 'Words', v: liveSignals.words, active: liveSignals.words >= 5 },
                  ].map((item) => (
                    <span
                      key={item.k}
                      className={`px-2 py-0.5 rounded-md border ${
                        item.active
                          ? 'bg-sky-400/12 border-sky-400/35 text-sky-200'
                          : 'bg-white/[0.02] border-white/[0.06] text-white/35'
                      }`}
                    >
                      {item.k}: {item.v}
                    </span>
                  ))}
                </div>

                {/* Quadrant 1: Target & Identity */}
                <div className="rounded-xl bg-[#0e1015] border border-white/[0.07] p-4 space-y-3">
                  <div className="flex items-center justify-between text-[11px] font-mono text-white/50">
                    <span>LAYER 01 · TARGET &amp; IDENTITY IDENTIFIERS</span>
                    <span className="text-sky-300/80">WEB · DNS · TLS · ALIAS</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block text-xs font-medium text-white/70 mb-1">
                        Case title <span className="text-sky-300">*</span>
                      </label>
                      <input
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="w-full bg-[#14161d] border border-white/12 rounded-lg px-3 py-2 text-xs sm:text-sm text-[#f4f2ed] focus:outline-none focus:border-sky-400/60 transition"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-white/70 mb-1">
                        Target URL / .onion mirror
                      </label>
                      <input
                        value={targetUrl}
                        onChange={(e) => setTargetUrl(e.target.value)}
                        placeholder="https://example.com or .onion"
                        className="w-full bg-[#14161d] border border-white/12 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono text-sky-200 placeholder:text-white/25 focus:outline-none focus:border-sky-400/60 transition"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-white/70 mb-1">
                        Suspected handle / alias
                      </label>
                      <input
                        value={alias}
                        onChange={(e) => setAlias(e.target.value)}
                        placeholder="e.g. kr0n0s_ops"
                        className="w-full bg-[#14161d] border border-white/12 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono text-[#f4f2ed] placeholder:text-white/25 focus:outline-none focus:border-sky-400/60 transition"
                      />
                    </div>
                  </div>
                </div>

                {/* Quadrant 2 & 3: Extortion Text + Crypto/Temporal */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                  <div className="lg:col-span-7 rounded-xl bg-[#0e1015] border border-white/[0.07] p-4 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono text-white/50">
                      <span>LAYER 02 · LINGUISTIC &amp; HTML PAYLOAD</span>
                      <span className="text-emerald-300/80">TF-IDF · BURROWS</span>
                    </div>
                    <textarea
                      rows={5}
                      value={rawText}
                      onChange={(e) => setRawText(e.target.value)}
                      placeholder="Paste ransom note, threat forum post, or raw HTML source..."
                      className="w-full bg-[#14161d] border border-white/12 rounded-lg p-3 text-xs sm:text-sm text-[#f4f2ed] placeholder:text-white/25 focus:outline-none focus:border-sky-400/60 transition"
                    />
                  </div>

                  <div className="lg:col-span-5 rounded-xl bg-[#0e1015] border border-white/[0.07] p-4 space-y-3">
                    <div className="flex items-center justify-between text-[11px] font-mono text-white/50">
                      <span>LAYER 03 · LEDGER &amp; UTC</span>
                      <span className="text-teal-300/80">KECCAK · MEMPOOL</span>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-white/65 mb-1">
                        Crypto wallets (BTC, ETH, XMR, TRX)
                      </label>
                      <textarea
                        rows={2}
                        value={cryptoCsv}
                        onChange={(e) => setCryptoCsv(e.target.value)}
                        placeholder="bc1q..., 0x..., 3J98..."
                        className="w-full bg-[#14161d] border border-white/12 rounded-lg p-2.5 text-xs font-mono text-teal-200 placeholder:text-white/25 focus:outline-none focus:border-sky-400/60 transition"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-white/65 mb-1">
                        UTC Activity timestamps
                      </label>
                      <textarea
                        rows={2}
                        value={timestampsCsv}
                        onChange={(e) => setTimestampsCsv(e.target.value)}
                        placeholder="2026-12-10T08:14:00Z"
                        className="w-full bg-[#14161d] border border-white/12 rounded-lg p-2.5 text-xs font-mono text-sky-200 placeholder:text-white/25 focus:outline-none focus:border-sky-400/60 transition"
                      />
                    </div>
                  </div>
                </div>

                {/* Quadrant 4: Cryptographic & Email Headers */}
                <div className="rounded-xl bg-[#0e1015] border border-white/[0.07] p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-mono text-white/50">
                    <span>LAYER 04 · PGP PUBLIC KEY &amp; EMAIL ROUTING HEADERS</span>
                    <span className="text-indigo-300/80">RFC-4880 · X-ORIGINATING-IP</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <textarea
                      rows={3}
                      value={pgpBlock}
                      onChange={(e) => setPgpBlock(e.target.value)}
                      placeholder="-----BEGIN PGP PUBLIC KEY BLOCK-----..."
                      className="w-full bg-[#14161d] border border-white/12 rounded-lg p-2.5 text-xs font-mono text-[#f4f2ed] placeholder:text-white/25 focus:outline-none focus:border-sky-400/60"
                    />
                    <textarea
                      rows={3}
                      value={emailHeaders}
                      onChange={(e) => setEmailHeaders(e.target.value)}
                      placeholder="From: ...&#10;Date: ...&#10;X-Originating-IP: ..."
                      className="w-full bg-[#14161d] border border-white/12 rounded-lg p-2.5 text-xs font-mono text-[#f4f2ed] placeholder:text-white/25 focus:outline-none focus:border-sky-400/60"
                    />
                  </div>
                </div>

                {running && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-1">
                    {PIPELINE_STAGES.map((st, idx) => (
                      <div
                        key={st}
                        className={`text-xs px-3 py-2 rounded-lg border transition ${
                          idx === activeStage
                            ? 'bg-sky-400/15 border-sky-400/45 text-sky-100 font-medium'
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

                <div className="flex flex-wrap items-center justify-between gap-4 pt-1 border-t border-white/[0.07]">
                  <div className="flex flex-wrap gap-5 text-xs font-normal text-white/65">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useTor}
                        onChange={(e) => setUseTor(e.target.checked)}
                        className="accent-sky-300"
                      />
                      Route via Tor SOCKS5
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={liveChain}
                        onChange={(e) => setLiveChain(e.target.checked)}
                        className="accent-sky-300"
                      />
                      Mempool BTC lookup
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={liveOsint}
                        onChange={(e) => setLiveOsint(e.target.checked)}
                        className="accent-sky-300"
                      />
                      GitHub / Keybase OSINT
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={running}
                    className="mono-pill-btn px-5 py-2.5 inline-flex items-center gap-2 text-xs sm:text-sm cursor-pointer disabled:opacity-60"
                  >
                    {running ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Running Attribution...</span>
                      </>
                    ) : (
                      <>
                        <Zap className="w-4 h-4" />
                        <span>Execute Attribution</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Right 4 Columns: Live Briefing, Coverage & Device History Sidebar */}
              <aside className="xl:col-span-4 space-y-4">
                {/* Coverage Telemetry Card */}
                <div className="glass-panel rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#f4f2ed]">
                      Fusion Vector Coverage
                    </span>
                    <span className="font-mono text-xs text-sky-300">
                      {liveSignals.armedCount}/6 Armed ({liveSignals.readinessPct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
                      style={{ width: `${Math.max(8, liveSignals.readinessPct)}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-white/50 leading-relaxed">
                    Populate multiple modalities (URL + ransom text + wallet or UTC logs) so the Noisy-OR attribution engine cross-verifies hard and behavioral leaks together.
                  </div>
                </div>

                {/* Seeded Threat Actor Reference Snapshot */}
                <div className="glass-panel rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#f4f2ed] flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-sky-300" />
                      Reference Corpus Profiles ({actors.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('corpus')}
                      className="text-[11px] font-mono text-sky-300 hover:underline cursor-pointer"
                    >
                      View all →
                    </button>
                  </div>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {actors.slice(0, 5).map((a) => (
                      <div
                        key={a.id}
                        className="rounded-xl bg-[#0e1015] border border-white/[0.07] px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-medium text-[#f4f2ed] truncate">
                            {a.primary_alias}
                          </div>
                          <div className="text-[10px] text-white/45 truncate">
                            {a.category} · {a.origin_region}
                          </div>
                        </div>
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white/[0.05] text-white/65 shrink-0">
                          {a.crypto_wallets.length}W · {a.infra_iocs.length}IOC
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Private Device Case History Feed */}
                <div className="glass-panel rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#f4f2ed] flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 text-emerald-300" />
                      Device History ({investigations.length})
                    </span>
                    {investigations.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('corpus')}
                        className="inline-flex items-center gap-1 text-[11px] text-white/50 hover:text-white cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" /> Manage
                      </button>
                    )}
                  </div>
                  {investigations.length === 0 ? (
                    <p className="text-xs text-white/40 py-2">
                      No investigations saved on this device yet. Load a scenario or run Quick Trace above.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                      {investigations.slice(0, 8).map((inv) => (
                        <div
                          key={inv.id}
                          className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 transition ${
                            currentResult?.id === inv.id
                              ? 'bg-sky-400/10 border-sky-400/40'
                              : 'bg-[#0e1015] border-white/[0.07] hover:border-white/20'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setCurrentResult(inv)}
                            className="text-left min-w-0 flex-1 cursor-pointer"
                          >
                            <div className="font-mono text-[11px] text-[#f4f2ed] truncate">
                              {inv.target_value}
                            </div>
                            <div className="text-[10px] text-white/45 truncate">
                              {inv.title}
                            </div>
                          </button>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-mono text-[11px] text-sky-300">
                              {inv.attribution_score.toFixed(1)}%
                            </span>
                            <button
                              type="button"
                              onClick={(e) => handleDeleteRecent(e, inv.id)}
                              title={`Delete ${inv.title}`}
                              aria-label={`Delete recent search ${inv.title}`}
                              className="p-1 rounded hover:bg-rose-500/20 text-white/40 hover:text-rose-300 transition cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </aside>
            </div>

            {currentResult && <ResultsPanel investigation={currentResult} />}
          </>
        )}

        {activeTab === 'graph' && <KnowledgeGraph graph={graph} onRefresh={refreshAll} />}

        {activeTab === 'vision' && <VisionStudio />}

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
            TraceX · Private Device Session (<span className="font-mono text-white/65">{getWorkspaceId().slice(0, 10)}</span>)
          </span>
          <span className="font-mono text-[11px]">
            {health?.engines.length ?? 8}/8 Engines · {health?.graph_stats.total_nodes ?? 0} Entities
          </span>
        </div>
      </footer>
    </div>
  );
}

export default App;
