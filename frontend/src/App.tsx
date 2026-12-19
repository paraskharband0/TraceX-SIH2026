import React, { useEffect, useState } from 'react';
import {
  Activity,
  Cpu,
  Database,
  FlaskConical,
  History,
  Loader2,
  Network,
  Play,
  Shield,
  Sparkles,
  Target,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { api } from './api';
import { CorpusManager } from './components/CorpusManager';
import { ForensicLabs } from './components/ForensicLabs';
import { KnowledgeGraph } from './components/KnowledgeGraph';
import { ResultsPanel } from './components/ResultsPanel';
import type {
  GraphData,
  HealthResponse,
  InvestigationRecord,
  PresetCase,
  ThreatActor,
} from './types';

type MainTab = 'command' | 'graph' | 'labs' | 'corpus';

const TraceXLogo: React.FC = () => (
  <div className="w-12 h-12 rounded-2xl bg-slate-950/90 border border-cyan-500/30 flex items-center justify-center shadow-lg shadow-cyan-500/20 p-1 shrink-0 overflow-hidden">
    <img
      src="/tracex-logo.png"
      alt="TraceX Team Logo"
      className="w-full h-full object-contain drop-shadow-[0_0_8px_rgba(34,211,238,0.35)]"
    />
  </div>
);

const PIPELINE_STAGES = [
  'Web / TLS / RDAP / CT Recon',
  'ML Stylometry & Burrows Delta',
  'Crypto & Mempool Forensics',
  'Circadian Timezone Inference',
  'PGP & Cross-Platform OSINT',
  'Multi-Modal Fusion & Graph',
];

export function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('command');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [presets, setPresets] = useState<PresetCase[]>([]);
  const [actors, setActors] = useState<ThreatActor[]>([]);
  const [investigations, setInvestigations] = useState<InvestigationRecord[]>([]);
  const [graph, setGraph] = useState<GraphData | null>(null);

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
    { id: 'command', label: 'Attribution Hub', desc: 'Multi-modal pipeline', icon: Cpu },
    { id: 'graph', label: 'Knowledge Graph', desc: 'Entity & pivot map', icon: Network },
    { id: 'labs', label: 'Forensic Labs', desc: 'Site diff, IOC, EXIF', icon: FlaskConical },
    { id: 'corpus', label: 'Threat Corpus', desc: 'Actors & dossiers', icon: Database },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Left Tactical Sidebar */}
      <aside className="lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800/80 bg-[#060a13]/95 backdrop-blur-xl flex flex-col justify-between">
        <div className="p-4 space-y-6">
          <div className="flex items-center gap-3">
            <TraceXLogo />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-cyan-300 via-sky-200 to-blue-400 bg-clip-text text-transparent">
                  TraceX
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  SIH 2026
                </span>
              </div>
              <div className="text-[10px] text-slate-400 font-mono">
                De-anonymization Suite
              </div>
            </div>
          </div>

          <nav className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as MainTab)}
                  className={`text-left px-3 py-2.5 rounded-xl border transition flex items-center gap-3 ${
                    active
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200 shadow-sm shadow-cyan-500/15'
                      : 'bg-transparent border-transparent text-slate-400 hover:bg-slate-900/70 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{item.label}</div>
                    <div className="text-[10px] text-slate-500 truncate hidden lg:block">
                      {item.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Engine Health Matrix */}
          <div className="hidden lg:block bg-slate-950/70 border border-slate-800/80 rounded-xl p-3 space-y-2">
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 flex items-center justify-between">
              <span>Engine Matrix</span>
              <span className="text-emerald-400">{health?.engines.length || 0}/7 LIVE</span>
            </div>
            <div className="space-y-1.5">
              {(health?.engines || []).map((eng) => (
                <div key={eng.id} className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300 truncate pr-2">{eng.name}</span>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 shadow-sm shadow-emerald-400/60" />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="hidden lg:block p-4 border-t border-slate-800/80 text-[11px] font-mono text-slate-400 space-y-1">
          <div className="flex items-center justify-between">
            <span>Tor SOCKS5 (9050)</span>
            <span className={health?.tor_socks5_active ? 'text-purple-300' : 'text-slate-500'}>
              {health?.tor_socks5_active ? 'ONLINE' : 'STANDBY'}
            </span>
          </div>
          <div className="text-[10px] text-slate-500">Defensive CTI &amp; Forensic OSINT</div>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top KPI Command Strip */}
        <header className="border-b border-slate-800/80 bg-[#060a13]/80 backdrop-blur-md px-4 sm:px-6 py-3">
          <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono text-slate-400 uppercase">Threat Corpus</div>
                <div className="text-base font-bold font-mono text-slate-100">
                  {health?.corpus_actors ?? 0} Actors
                </div>
              </div>
              <Target className="w-5 h-5 text-rose-400/80" />
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono text-slate-400 uppercase">Intel Graph</div>
                <div className="text-base font-bold font-mono text-cyan-300">
                  {health?.graph_stats.total_nodes ?? 0}N · {health?.graph_stats.total_edges ?? 0}E
                </div>
              </div>
              <Network className="w-5 h-5 text-cyan-400/80" />
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono text-slate-400 uppercase">Saved Dossiers</div>
                <div className="text-base font-bold font-mono text-slate-100">
                  {health?.saved_investigations ?? 0} Cases
                </div>
              </div>
              <Activity className="w-5 h-5 text-emerald-400/80" />
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono text-slate-400 uppercase">Avg Attribution</div>
                <div className="text-base font-bold font-mono text-amber-300">
                  {avgScore === '—' ? '—' : `${avgScore}%`}
                </div>
              </div>
              <Shield className="w-5 h-5 text-amber-400/80" />
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
          {error && (
            <div className="bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-xl p-3 text-xs font-mono">
              Error: {error}
            </div>
          )}

          {activeTab === 'command' && (
            <>
              {/* Quick Scenario Presets */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {presets.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => loadPreset(p)}
                    className="text-left glass-panel hover:border-cyan-400/50 rounded-xl p-3.5 transition group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-cyan-300 group-hover:text-cyan-200 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        {p.name}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-300">
                        LOAD
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{p.description}</p>
                  </button>
                ))}
              </div>

              {/* Multi-Modal Investigation Form */}
              <form onSubmit={handleRunInvestigation} className="glass-panel rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-cyan-400" />
                    <h2 className="text-sm font-semibold text-slate-100">
                      Multi-Modal Threat Attribution Target &amp; Artifact Ingestion
                    </h2>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">
                    Clearnet · .onion · Text · Crypto · PGP · Temporal
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-mono text-slate-400 mb-1">
                      Case Title
                    </label>
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full bg-slate-950/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-slate-400 mb-1">
                      Target Website / .onion URL (Live OSINT + RDAP + CT)
                    </label>
                    <input
                      value={targetUrl}
                      onChange={(e) => setTargetUrl(e.target.value)}
                      placeholder="https://example.com or http://...onion"
                      className="w-full bg-slate-950/90 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-slate-400 mb-1">
                      Suspected Handle / Alias
                    </label>
                    <input
                      value={alias}
                      onChange={(e) => setAlias(e.target.value)}
                      placeholder="e.g. kr0n0s_ops or z3r0kestrel_dev"
                      className="w-full bg-slate-950/90 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-mono text-slate-400 mb-1">
                      Threat Actor Text, Ransom Note, Forum Post, or Raw HTML Dump
                    </label>
                    <textarea
                      rows={4}
                      value={rawText}
                      onChange={(e) => setRawText(e.target.value)}
                      placeholder="Paste ransom note, darknet forum message, or raw HTML source..."
                      className="w-full bg-slate-950/90 border border-slate-700 rounded-xl p-3 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-mono text-slate-400 mb-1">
                        Crypto Addresses (BTC / ETH / XMR)
                      </label>
                      <textarea
                        rows={4}
                        value={cryptoCsv}
                        onChange={(e) => setCryptoCsv(e.target.value)}
                        placeholder="bc1q..., 0x..., 3J98..."
                        className="w-full bg-slate-950/90 border border-slate-700 rounded-xl p-2.5 text-xs font-mono text-amber-200 focus:outline-none focus:border-cyan-400"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono text-slate-400 mb-1">
                        Activity Timestamps (ISO UTC / HH:MM)
                      </label>
                      <textarea
                        rows={4}
                        value={timestampsCsv}
                        onChange={(e) => setTimestampsCsv(e.target.value)}
                        placeholder="2026-12-10T08:14:00Z, 2026-12-10T11:42:00Z"
                        className="w-full bg-slate-950/90 border border-slate-700 rounded-xl p-2.5 text-xs font-mono text-cyan-200 focus:outline-none focus:border-cyan-400"
                      />
                    </div>
                  </div>
                </div>

                <details className="bg-slate-950/50 border border-slate-800 rounded-xl p-3">
                  <summary className="text-xs font-medium text-slate-300 cursor-pointer">
                    Advanced Forensic Inputs (Optional PGP Key Block &amp; Raw Email Headers)
                  </summary>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                    <textarea
                      rows={3}
                      value={pgpBlock}
                      onChange={(e) => setPgpBlock(e.target.value)}
                      placeholder="-----BEGIN PGP PUBLIC KEY BLOCK-----..."
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-[11px] font-mono text-slate-200"
                    />
                    <textarea
                      rows={3}
                      value={emailHeaders}
                      onChange={(e) => setEmailHeaders(e.target.value)}
                      placeholder="From: ...&#10;Date: ...&#10;X-Originating-IP: ..."
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-[11px] font-mono text-slate-200"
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
                            ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                            : idx < activeStage
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                            : 'bg-slate-900/60 border-slate-800 text-slate-500'
                        }`}
                      >
                        {idx + 1}. {st}
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <div className="flex flex-wrap gap-4 text-xs text-slate-300">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={useTor} onChange={(e) => setUseTor(e.target.checked)} />
                      Tor SOCKS5 Proxy
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={liveChain} onChange={(e) => setLiveChain(e.target.checked)} />
                      Live Mempool.space BTC
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={liveOsint} onChange={(e) => setLiveOsint(e.target.checked)} />
                      Live GitHub/Keybase Check
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={running}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950 font-bold text-sm inline-flex items-center gap-2 shadow-lg shadow-cyan-500/25 transition disabled:opacity-60"
                  >
                    {running ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Running TraceX Pipeline...
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        Execute TraceX Pipeline
                      </>
                    )}
                  </button>
                </div>
              </form>

              {investigations.length > 0 && (
                <div className="glass-panel rounded-xl px-4 py-2.5 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-400 mr-1">
                    <History className="w-3.5 h-3.5 text-cyan-400" />
                    Recent Searches:
                  </span>
                  {investigations.slice(0, 6).map((inv) => (
                    <div
                      key={inv.id}
                      className={`inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-lg border text-[11px] font-mono transition ${
                        currentResult?.id === inv.id
                          ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                          : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setCurrentResult(inv)}
                        className="truncate max-w-[170px] hover:text-cyan-200"
                        title={inv.title}
                      >
                        {inv.target_value}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteRecent(e, inv.id)}
                        title={`Delete ${inv.title}`}
                        aria-label={`Delete recent search ${inv.title}`}
                        className="p-0.5 rounded hover:bg-rose-500/25 text-slate-400 hover:text-rose-300 transition"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => setActiveTab('corpus')}
                    className="ml-auto inline-flex items-center gap-1 text-[11px] font-mono text-slate-400 hover:text-cyan-300 transition"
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
      </div>
    </div>
  );
}

export default App;
