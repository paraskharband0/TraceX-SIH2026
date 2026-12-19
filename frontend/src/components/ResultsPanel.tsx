import React, { useState } from 'react';
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Download,
  FileText,
  Globe,
  KeyRound,
  Lock,
  Network,
  Server,
  ShieldCheck,
  UserSearch,
} from 'lucide-react';
import type { InvestigationRecord } from '../types';
import { getWorkspaceId } from '../api';

const TIER_STYLES: Record<string, string> = {
  'CRITICAL ATTRIBUTION': 'bg-[#ff4800]/20 text-[#ff6224] border-[#ff4800]/50',
  HIGH: 'bg-[#ffb347]/20 text-[#ffb347] border-[#ffb347]/45',
  MEDIUM: 'bg-[#7fe3ff]/15 text-[#7fe3ff] border-[#7fe3ff]/40',
  LOW: 'bg-white/[0.05] text-white/70 border-white/15',
};

const GRADE_COLORS: Record<string, string> = {
  'A+': 'text-[#b6ff3d] border-[#b6ff3d]/45 bg-[#b6ff3d]/10',
  A: 'text-[#b6ff3d] border-[#b6ff3d]/45 bg-[#b6ff3d]/10',
  B: 'text-[#7fe3ff] border-[#7fe3ff]/40 bg-[#7fe3ff]/10',
  C: 'text-[#ffb347] border-[#ffb347]/40 bg-[#ffb347]/15',
  D: 'text-[#ff6224] border-[#ff4800]/45 bg-[#ff4800]/15',
  F: 'text-rose-300 border-rose-500/45 bg-rose-500/15',
};

const ModalityRadarChart: React.FC<{ scores: Record<string, number> }> = ({ scores }) => {
  const axes = [
    { key: 'stylometry', label: 'Stylometry' },
    { key: 'infrastructure_opsec', label: 'Infra OPSEC' },
    { key: 'crypto_forensics', label: 'Crypto' },
    { key: 'pgp_identity', label: 'PGP Key' },
    { key: 'alias_correlation', label: 'Alias' },
    { key: 'temporal_circadian', label: 'Temporal' },
  ];
  const cx = 105;
  const cy = 92;
  const maxR = 64;

  const pointAt = (idx: number, valPct: number) => {
    const angle = (Math.PI * 2 * idx) / axes.length - Math.PI / 2;
    const r = (Math.max(6, valPct) / 100) * maxR;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
  };

  const polyPoints = axes.map((a, i) => pointAt(i, scores[a.key] || 0).join(',')).join(' ');

  return (
    <svg viewBox="0 0 210 185" className="w-52 h-44 shrink-0">
      {[25, 50, 75, 100].map((ring) => (
        <polygon
          key={ring}
          points={axes.map((_, i) => pointAt(i, ring).join(',')).join(' ')}
          fill="none"
          stroke="rgba(148,163,184,0.18)"
          strokeWidth="1"
        />
      ))}
      {axes.map((a, i) => {
        const [x2, y2] = pointAt(i, 100);
        const [lx, ly] = pointAt(i, 122);
        return (
          <g key={a.key}>
            <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="rgba(148,163,184,0.18)" strokeWidth="1" />
            <text
              x={lx}
              y={ly + 3}
              textAnchor="middle"
              fill="#94a3b8"
              fontSize="8.5"
              className="font-mono"
            >
              {a.label}
            </text>
          </g>
        );
      })}
      <polygon
        points={polyPoints}
        fill="rgba(255, 72, 0, 0.24)"
        stroke="#ffb347"
        strokeWidth="2"
      />
      {axes.map((a, i) => {
        const [px, py] = pointAt(i, scores[a.key] || 0);
        return <circle key={a.key} cx={px} cy={py} r="3.2" fill="#b6ff3d" />;
      })}
    </svg>
  );
};

export const ResultsPanel: React.FC<{ investigation: InvestigationRecord }> = ({ investigation }) => {
  const [tab, setTab] = useState<'overview' | 'web' | 'stylo' | 'temporal' | 'crypto' | 'identity'>('overview');
  const [copied, setCopied] = useState<string | null>(null);
  const { results } = investigation;
  const fusion = results.fusion;
  const top = fusion.top_candidate;
  const score = fusion.attribution_score;

  const gaugeRadius = 46;
  const circumference = 2 * Math.PI * gaugeRadius;
  const dashOffset = circumference - (Math.min(100, score) / 100) * circumference;

  const copyText = (val: string) => {
    navigator.clipboard?.writeText(val);
    setCopied(val);
    setTimeout(() => setCopied(null), 1500);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(investigation, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${investigation.id}_tracex_report.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const web = results.web_osint;

  return (
    <div className="space-y-5">
      {/* Hero Attribution Verdict Card */}
      <div className="glass-panel-glow rounded-2xl p-5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            {/* Radial Confidence Gauge */}
            <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
              <svg className="w-28 h-28 -rotate-90" viewBox="0 0 110 110">
                <circle cx="55" cy="55" r={gaugeRadius} fill="none" stroke="#1e293b" strokeWidth="9" />
                <circle
                  cx="55"
                  cy="55"
                  r={gaugeRadius}
                  fill="none"
                  stroke={score >= 75 ? '#ff4800' : score >= 50 ? '#ffb347' : '#7fe3ff'}
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-bold font-mono text-slate-100">{score.toFixed(1)}%</span>
                <span className="text-[10px] uppercase tracking-wider text-slate-400">Confidence</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-[11px] font-mono px-2.5 py-0.5 rounded-full border ${
                    TIER_STYLES[fusion.confidence_tier] || TIER_STYLES.LOW
                  }`}
                >
                  {fusion.confidence_tier}
                </span>
                <span className="text-xs font-mono text-slate-400">Case {investigation.id}</span>
              </div>
              <h2 className="text-xl font-bold text-slate-100">
                Primary Lead:{' '}
                <span className="text-cyan-300 font-mono">
                  {top?.primary_alias || 'Unattributed'}
                </span>
              </h2>
              {top && (
                <p className="text-xs text-slate-300">
                  {top.category} · <span className="text-amber-300">{top.origin_region}</span>
                </p>
              )}
              <p className="text-xs text-slate-400">
                Active Engines: {fusion.active_engines.join(', ') || 'None'} · Graph enriched (+
                {results.graph_update?.nodes_added || 0} nodes, +{results.graph_update?.edges_added || 0} edges)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {top && <ModalityRadarChart scores={top.modality_scores} />}
            <div className="flex flex-col gap-2 shrink-0">
              <a
                href={`/api/investigations/${investigation.id}/export?workspace_id=${encodeURIComponent(getWorkspaceId())}`}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-xs font-medium text-cyan-200 transition"
              >
                <Download className="w-4 h-4" />
                Download Dossier (.md)
              </a>
              <button
                onClick={handleDownloadJson}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 transition"
              >
                <FileText className="w-4 h-4" />
                Export Full JSON
              </button>
            </div>
          </div>
        </div>

        {/* Modality Breakdown Bars */}
        {top && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-5 pt-4 border-t border-slate-800/80">
            {[
              { key: 'stylometry', label: 'ML Stylometry' },
              { key: 'infrastructure_opsec', label: 'Infra OPSEC' },
              { key: 'crypto_forensics', label: 'Crypto Chain' },
              { key: 'pgp_identity', label: 'PGP Identity' },
              { key: 'alias_correlation', label: 'Alias Match' },
              { key: 'temporal_circadian', label: 'Temporal TZ' },
            ].map((m) => {
              const val = (top.modality_scores as any)[m.key] || 0;
              return (
                <div key={m.key} className="bg-slate-900/75 rounded-xl p-2.5 border border-slate-800/80">
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="text-slate-400">{m.label}</span>
                    <span className="font-mono text-slate-200">{val.toFixed(0)}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#ff4800] via-[#ffb347] to-[#b6ff3d] transition-all"
                      style={{ width: `${Math.min(100, val)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'overview', label: 'Evidence & Candidates', icon: ShieldCheck },
          { id: 'web', label: 'Web / TLS / RDAP / CT Logs', icon: Globe },
          { id: 'stylo', label: 'ML Stylometry', icon: BrainCircuit },
          { id: 'temporal', label: 'Temporal & Timezone', icon: Clock },
          { id: 'crypto', label: 'Crypto Forensics', icon: Coins },
          { id: 'identity', label: 'PGP / Email / Alias OSINT', icon: KeyRound },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as any)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-mono text-[11px] tracking-[0.12em] uppercase transition border ${
                active
                  ? 'bg-[#ff4800]/15 text-[#ffb347] border-[#ff4800]/55 shadow-[0_0_20px_-6px_rgba(255,72,0,0.5)]'
                  : 'bg-white/[0.03] text-white/55 border-white/12 hover:text-white/90 hover:border-white/25'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Overview */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="glass-panel rounded-2xl p-4">
            <h3 className="text-sm font-semibold text-slate-100 mb-3">
              Explainable Forensic Evidence Chain
            </h3>
            {top && top.evidence_chain.length > 0 ? (
              <div className="space-y-2.5">
                {top.evidence_chain.map((ev, idx) => (
                  <div
                    key={idx}
                    className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 flex items-start justify-between gap-3"
                  >
                    <div>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300">
                        {ev.engine}
                      </span>
                      <p className="text-xs text-slate-200 mt-1.5">{ev.detail}</p>
                    </div>
                    <span className="text-xs font-mono font-semibold text-emerald-300 shrink-0">
                      +{ev.score.toFixed(0)}%
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                No strong cross-corpus actor attribution matched above threshold. Inspect the Web / TLS / RDAP / CT Logs tab for live target OSINT intelligence.
              </p>
            )}
          </div>

          <div className="glass-panel rounded-2xl p-4">
            <h3 className="text-sm font-semibold text-slate-100 mb-3">
              All Ranked Attribution Candidates
            </h3>
            <div className="space-y-2.5">
              {fusion.ranked_candidates.map((cand, idx) => (
                <div
                  key={cand.actor_id}
                  className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 flex items-center justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-slate-500">#{idx + 1}</span>
                      <span className="text-sm font-semibold text-slate-100">{cand.primary_alias}</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {cand.category} · {cand.origin_region}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-mono font-bold text-cyan-300">
                      {cand.final_confidence.toFixed(1)}%
                    </div>
                    <div className="text-[10px] text-slate-500">{cand.evidence_chain.length} signals</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Rich Web / TLS / DNS / RDAP / CT Logs */}
      {tab === 'web' && (
        <div className="space-y-4">
          {!web ? (
            <div className="glass-panel rounded-2xl p-5 text-xs text-slate-400">
              No URL or HTML artifact was provided in this investigation.
            </div>
          ) : (
            <>
              {/* Top Metric Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="glass-panel rounded-xl p-3.5">
                  <div className="text-[11px] text-slate-400">HTTP Status</div>
                  <div className="text-sm font-mono text-slate-100 mt-1">
                    {web.http?.reachable
                      ? `${web.http.status_code} (${web.http.elapsed_ms ?? '-'} ms)`
                      : 'Unreachable'}
                  </div>
                </div>
                <div className="glass-panel rounded-xl p-3.5">
                  <div className="text-[11px] text-slate-400">OPSEC Exposure</div>
                  <div className="text-sm font-mono text-amber-300 mt-1">
                    {web.opsec_exposure_score ?? 0} / 100
                  </div>
                </div>
                <div className="glass-panel rounded-xl p-3.5">
                  <div className="text-[11px] text-slate-400">Security Posture</div>
                  <div className="mt-1">
                    <span
                      className={`text-xs font-mono font-bold px-2 py-0.5 rounded border ${
                        GRADE_COLORS[web.security_posture?.grade] || 'text-slate-300 border-slate-700'
                      }`}
                    >
                      Grade {web.security_posture?.grade || 'N/A'} ({web.security_posture?.score ?? 0}%)
                    </span>
                  </div>
                </div>
                <div className="glass-panel rounded-xl p-3.5">
                  <div className="text-[11px] text-slate-400">Shodan Favicon MMH3</div>
                  <div className="text-sm font-mono text-purple-300 mt-1 flex items-center gap-1.5">
                    {web.favicon?.available ? web.favicon.shodan_mmh3_hash : 'None'}
                    {web.favicon?.available && (
                      <button
                        onClick={() => copyText(web.favicon.shodan_query)}
                        className="text-slate-400 hover:text-cyan-300"
                        title="Copy Shodan Query"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="glass-panel rounded-xl p-3.5">
                  <div className="text-[11px] text-slate-400">DOM Structural Hash</div>
                  <div className="text-sm font-mono text-cyan-300 mt-1">
                    {web.html_analysis?.dom_fingerprint || 'N/A'}
                  </div>
                </div>
              </div>

              {copied && (
                <div className="text-xs font-mono text-emerald-300">Copied to clipboard: {copied}</div>
              )}

              {/* Tech Stack & Security Header Checklist */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="glass-panel rounded-2xl p-4 space-y-3">
                  <h4 className="text-xs font-semibold text-cyan-300 flex items-center gap-2">
                    <Server className="w-4 h-4" /> Fingerprinted Technology Stack
                  </h4>
                  {web.tech_stack?.length ? (
                    <div className="flex flex-wrap gap-2">
                      {web.tech_stack.map((t: any) => (
                        <span
                          key={t.name}
                          className="text-xs px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-200"
                        >
                          <span className="font-semibold text-cyan-300">{t.name}</span>{' '}
                          <span className="text-[10px] text-slate-400">({t.category})</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">No distinct stack signatures identified.</p>
                  )}
                  <div className="pt-2 border-t border-slate-800/80">
                    <div className="text-[11px] text-slate-400 mb-2">HTTP Security Headers</div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {(web.security_posture?.headers || []).map((h: any) => (
                        <div
                          key={h.header}
                          className={`text-[11px] font-mono px-2.5 py-1.5 rounded-lg border flex items-center justify-between ${
                            h.present
                              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                              : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                          }`}
                        >
                          <span className="truncate">{h.header}</span>
                          <span>{h.present ? 'OK' : 'MISS'}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* OPSEC Findings */}
                <div className="glass-panel rounded-2xl p-4 space-y-2.5">
                  <h4 className="text-xs font-semibold text-amber-300 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" /> OPSEC Leak Findings ({web.opsec_findings?.length || 0})
                  </h4>
                  {web.opsec_findings?.length ? (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {web.opsec_findings.map((f: any, i: number) => (
                        <div key={i} className="text-xs bg-slate-900/80 rounded-xl p-2.5 border border-slate-800">
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 mr-2">
                            {f.severity}
                          </span>
                          <span className="font-semibold text-slate-100">{f.category}:</span>{' '}
                          <span className="text-slate-300">{f.detail}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">No critical OPSEC header/source leaks detected.</p>
                  )}
                </div>
              </div>

              {/* TLS, RDAP/ASN, DNS Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="glass-panel rounded-2xl p-4 space-y-2 text-xs">
                  <h4 className="font-semibold text-cyan-300 flex items-center gap-2">
                    <Lock className="w-4 h-4" /> X.509 TLS Certificate
                  </h4>
                  {web.tls?.available ? (
                    <div className="space-y-1.5 text-slate-300">
                      <div>
                        <span className="text-slate-400">Proto/Cipher:</span>{' '}
                        <span className="font-mono text-slate-100">{web.tls.tls_version} · {web.tls.cipher}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Issuer:</span>{' '}
                        {web.tls.issuer?.commonName || web.tls.issuer?.organizationName}
                      </div>
                      <div>
                        <span className="text-slate-400">Subject CN:</span>{' '}
                        <span className="font-mono">{web.tls.subject?.commonName}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Valid Until:</span>{' '}
                        <span className="font-mono">{web.tls.not_after?.slice(0, 10)}</span>
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 break-all">
                        SHA256: {web.tls.sha256_fingerprint}
                      </div>
                      <div className="flex flex-wrap gap-1 pt-1">
                        {(web.tls.san_domains || []).slice(0, 8).map((s: string) => (
                          <span key={s} className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-cyan-200">
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-slate-400">{web.tls?.error || web.tls?.reason || 'Unavailable'}</p>
                  )}
                </div>

                <div className="glass-panel rounded-2xl p-4 space-y-2 text-xs">
                  <h4 className="font-semibold text-cyan-300 flex items-center gap-2">
                    <Network className="w-4 h-4" /> RDAP Registration &amp; ASN Org
                  </h4>
                  <div className="space-y-1.5 text-slate-300">
                    {web.rdap?.available ? (
                      <>
                        <div><span className="text-slate-400">Domain:</span> <span className="font-mono">{web.rdap.domain}</span></div>
                        <div><span className="text-slate-400">Registrar:</span> {web.rdap.registrar || 'Redacted'}</div>
                        <div><span className="text-slate-400">Created:</span> <span className="font-mono">{web.rdap.registered_at?.slice(0, 10) || 'N/A'}</span></div>
                        <div><span className="text-slate-400">Abuse Email:</span> <span className="font-mono text-amber-200">{web.rdap.abuse_email || 'N/A'}</span></div>
                      </>
                    ) : (
                      <div className="text-slate-400">RDAP domain lookup unavailable or offline.</div>
                    )}
                    {web.ip_asn?.available && (
                      <div className="pt-2 mt-2 border-t border-slate-800 space-y-1">
                        <div><span className="text-slate-400">Primary IP:</span> <span className="font-mono text-cyan-200">{web.ip_asn.ip}</span></div>
                        <div><span className="text-slate-400">Network Org:</span> {web.ip_asn.org_name} ({web.ip_asn.country || 'N/A'})</div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="glass-panel rounded-2xl p-4 space-y-2 text-xs">
                  <h4 className="font-semibold text-cyan-300">DNS Records</h4>
                  {web.dns?.available ? (
                    <div className="space-y-1.5 max-h-52 overflow-y-auto font-mono text-[11px]">
                      {Object.entries(web.dns.records || {}).map(([rtype, vals]: [string, any]) =>
                        vals?.length > 0 ? (
                          <div key={rtype}>
                            <span className="text-amber-300 font-bold">{rtype}:</span>{' '}
                            <span className="text-slate-300">{vals.slice(0, 4).join(', ')}</span>
                          </div>
                        ) : null
                      )}
                    </div>
                  ) : (
                    <p className="text-slate-400">{web.dns?.reason || 'No DNS records'}</p>
                  )}
                </div>
              </div>

              {/* Certificate Transparency Subdomains */}
              {web.ct_logs?.available && (
                <div className="glass-panel rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-cyan-300">
                      Certificate Transparency (crt.sh) Discovered Subdomains ({web.ct_logs.total_unique_subdomains})
                    </h4>
                    {web.ct_logs.high_interest_subdomains?.length > 0 && (
                      <span className="text-[11px] font-mono text-amber-300">
                        {web.ct_logs.high_interest_subdomains.length} high-interest endpoints
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                    {(web.ct_logs.subdomains || []).map((sub: string) => {
                      const isHot = web.ct_logs.high_interest_subdomains?.includes(sub);
                      return (
                        <span
                          key={sub}
                          className={`text-[11px] font-mono px-2 py-0.5 rounded border ${
                            isHot
                              ? 'bg-amber-500/15 border-amber-500/35 text-amber-200'
                              : 'bg-slate-900 border-slate-800 text-slate-300'
                          }`}
                        >
                          {sub}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Tab 3: Stylometry */}
      {tab === 'stylo' && (
        <div className="glass-panel rounded-2xl p-5 space-y-4">
          {!results.stylometry?.analyzed ? (
            <p className="text-xs text-slate-400">
              {results.stylometry?.reason || 'No sufficient text corpus provided for ML stylometry.'}
            </p>
          ) : (
            <>
              <div className="text-xs font-mono text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 rounded-xl p-3">
                Model: {results.stylometry.model} · Corpus: {results.stylometry.corpus_size_samples} samples across{' '}
                {results.stylometry.corpus_actors} actors
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  ['Words', results.stylometry.query_profile.word_count],
                  ['Type-Token Ratio', results.stylometry.query_profile.type_token_ratio],
                  ['Avg Word Len', results.stylometry.query_profile.avg_word_length],
                  ['Avg Sentence Len', results.stylometry.query_profile.avg_sentence_length],
                ].map(([k, v]) => (
                  <div key={String(k)} className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
                    <div className="text-[11px] text-slate-400">{k}</div>
                    <div className="text-sm font-mono text-slate-100 mt-0.5">{String(v)}</div>
                  </div>
                ))}
              </div>
              {results.stylometry.query_profile.dialect_hints?.length > 0 && (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 text-xs text-amber-200">
                  <strong>Dialect &amp; Orthography Clues:</strong>{' '}
                  {results.stylometry.query_profile.dialect_hints.join(' · ')}
                </div>
              )}
              <div className="space-y-2">
                {results.stylometry.candidates.map((c: any) => (
                  <div
                    key={c.actor_id}
                    className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-100">{c.primary_alias}</div>
                      <div className="text-[11px] text-slate-400">
                        Shared vocabulary: {c.shared_distinctive_terms?.join(', ') || 'None'}
                      </div>
                    </div>
                    <div className="flex gap-4 text-xs font-mono">
                      <span>ML Prob: {c.ml_probability}%</span>
                      <span>Cosine: {c.tfidf_cosine_similarity}%</span>
                      <span>Delta: {c.burrows_delta_distance}</span>
                      <span className="text-cyan-300 font-bold">{c.stylometry_score}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Tab 4: Temporal */}
      {tab === 'temporal' && (
        <div className="glass-panel rounded-2xl p-5 space-y-4">
          {!results.temporal?.analyzed ? (
            <p className="text-xs text-slate-400">No timestamps supplied or extracted for circadian timezone inference.</p>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
                  <div className="text-[11px] text-slate-400">Top Probable Timezone</div>
                  <div className="text-sm font-semibold text-cyan-300 mt-0.5">
                    {results.temporal.top_timezones?.[0]?.label || 'Unknown'} (
                    {results.temporal.top_timezones?.[0]?.confidence}%)
                  </div>
                </div>
                <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
                  <div className="text-[11px] text-slate-400">Inferred Sleep Trough (UTC)</div>
                  <div className="text-sm font-mono text-slate-100 mt-0.5">
                    {results.temporal.inferred_sleep_window_utc}
                  </div>
                </div>
                <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
                  <div className="text-[11px] text-slate-400">Operator Cadence</div>
                  <div className="text-sm font-mono text-emerald-300 mt-0.5">
                    {results.temporal.operator_behavior}
                  </div>
                </div>
              </div>

              <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4">
                <div className="text-xs text-slate-300 mb-3">24-Hour UTC Activity Distribution</div>
                <div className="flex items-end gap-1.5 h-32">
                  {(results.temporal.hourly_utc_histogram as number[]).map((count, hr) => {
                    const max = Math.max(1, ...(results.temporal.hourly_utc_histogram as number[]));
                    const pct = (count / max) * 100;
                    return (
                      <div key={hr} className="flex-1 flex flex-col items-center justify-end h-full">
                        <div
                          className={`w-full rounded-t transition-all ${
                            count > 0 ? 'bg-gradient-to-t from-cyan-500 to-emerald-400' : 'bg-slate-800/70'
                          }`}
                          style={{ height: `${Math.max(6, pct)}%` }}
                          title={`${hr}:00 UTC -> ${count} events`}
                        />
                        <span className="text-[9px] font-mono text-slate-500 mt-1">{hr}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {(results.temporal.top_timezones || []).map((tz: any) => (
                  <div key={tz.label} className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 text-xs">
                    <div className="text-slate-200 font-medium">{tz.label}</div>
                    <div className="text-cyan-300 font-mono font-bold mt-1">{tz.confidence}% fit</div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Tab 5: Crypto */}
      {tab === 'crypto' && (
        <div className="glass-panel rounded-2xl p-5 space-y-3">
          {!results.crypto?.analyzed ? (
            <p className="text-xs text-slate-400">No cryptocurrency addresses detected or submitted.</p>
          ) : (
            results.crypto.addresses.map((c: any) => (
              <div key={c.address} className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono text-xs sm:text-sm text-amber-300 break-all">{c.address}</div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-200">{c.chain}</span>
                    {c.checksum_valid ? (
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5" /> {c.checksum_method}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-rose-300">
                        <AlertTriangle className="w-3.5 h-3.5" /> Invalid Checksum
                      </span>
                    )}
                  </div>
                </div>
                {c.live_telemetry && !c.live_telemetry.error && (
                  <div className="text-xs font-mono text-cyan-200 bg-slate-950/80 rounded-lg p-2.5">
                    On-Chain ({c.live_telemetry.source}): {c.live_telemetry.tx_count} txs · Received:{' '}
                    {c.live_telemetry.total_received_btc} BTC · Balance: {c.live_telemetry.current_balance_btc} BTC
                  </div>
                )}
                {c.cospend_linked_addresses?.length > 0 && (
                  <div className="text-xs text-slate-300">
                    <strong>Co-Spend Linked Cluster Addresses:</strong>{' '}
                    <span className="font-mono text-amber-200">{c.cospend_linked_addresses.join(', ')}</span>
                  </div>
                )}
                {c.corpus_matches?.length > 0 && (
                  <div className="text-xs text-rose-300 font-semibold">
                    Corpus Hit: Matches {c.corpus_matches.map((m: any) => m.primary_alias).join(', ')}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 6: Structured PGP / Email / Alias OSINT Cards */}
      {tab === 'identity' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="glass-panel rounded-2xl p-4 space-y-3 text-xs">
            <h4 className="font-semibold text-cyan-300 flex items-center gap-2">
              <KeyRound className="w-4 h-4" /> PGP RFC-4880 &amp; Email Header Forensics
            </h4>
            {results.pgp?.analyzed ? (
              <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 space-y-1.5">
                <div><span className="text-slate-400">Type:</span> <span className="font-mono">{results.pgp.type}</span></div>
                <div><span className="text-slate-400">Algorithm:</span> {results.pgp.algorithm || 'N/A'}</div>
                <div><span className="text-slate-400">Created (UTC):</span> <span className="font-mono">{results.pgp.creation_time_utc || 'N/A'}</span></div>
                <div><span className="text-slate-400">Fingerprint:</span> <span className="font-mono text-emerald-300 break-all">{results.pgp.fingerprint_v4 || 'None'}</span></div>
                <div><span className="text-slate-400">UIDs:</span> {results.pgp.user_ids?.join(', ') || 'None'}</div>
              </div>
            ) : (
              <p className="text-slate-400">No PGP key block submitted.</p>
            )}

            {results.email?.analyzed && (
              <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 space-y-1.5">
                <div className="font-semibold text-amber-300">Email Header Leaks</div>
                <div><span className="text-slate-400">Timezone Leak:</span> <span className="font-mono">{results.email.timezone_offset_leak || 'None'}</span></div>
                <div><span className="text-slate-400">X-Originating-IP:</span> <span className="font-mono">{results.email.x_originating_ip || 'None'}</span></div>
                <div><span className="text-slate-400">Mailer:</span> {results.email.mailer || 'None'}</div>
                <div><span className="text-slate-400">Hop IPs:</span> <span className="font-mono">{results.email.received_hop_ips?.join(', ') || 'None'}</span></div>
              </div>
            )}
          </div>

          <div className="glass-panel rounded-2xl p-4 space-y-3 text-xs">
            <h4 className="font-semibold text-cyan-300 flex items-center gap-2">
              <UserSearch className="w-4 h-4" /> Alias Mutations &amp; Cross-Platform OSINT
            </h4>
            {results.alias?.analyzed ? (
              <div className="space-y-3">
                <div>
                  <div className="text-slate-400 mb-1">Generated Handle Mutations ({results.alias.query_alias})</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(results.alias.mutations || []).map((m: string) => (
                      <span key={m} className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-200">
                        {m}
                      </span>
                    ))}
                  </div>
                </div>
                {results.alias.osint_checks?.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-slate-400">Live Public Platform Presence</div>
                    {results.alias.osint_checks.map((o: any, i: number) => (
                      <div key={i} className="bg-slate-900/80 border border-slate-800 rounded-lg p-2 flex items-center justify-between">
                        <span className="font-semibold text-slate-200">{o.platform} ({o.handle})</span>
                        <span className={o.exists ? 'text-emerald-300 font-mono' : 'text-slate-500 font-mono'}>
                          {o.exists ? 'PROFILE FOUND' : 'Not Found'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-slate-400">No alias supplied or extracted.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
