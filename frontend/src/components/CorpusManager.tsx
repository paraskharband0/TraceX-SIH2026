import React, { useMemo, useState } from 'react';
import { Database, History, Plus, Search, Trash2, UserCheck } from 'lucide-react';
import { api } from '../api';
import type { InvestigationRecord, ThreatActor } from '../types';

export const CorpusManager: React.FC<{
  actors: ThreatActor[];
  investigations: InvestigationRecord[];
  activeInvestigationId?: string | null;
  onRefresh: () => void;
  onSelectInvestigation: (inv: InvestigationRecord) => void;
  onDeletedInvestigation?: (deletedId: string | 'ALL') => void;
}> = ({
  actors,
  investigations,
  onRefresh,
  onSelectInvestigation,
  onDeletedInvestigation,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [alias, setAlias] = useState('');
  const [aliasesCsv, setAliasesCsv] = useState('');
  const [category, setCategory] = useState('Ransomware / Extortion');
  const [region, setRegion] = useState('Unknown (UTC+0)');
  const [walletsCsv, setWalletsCsv] = useState('');
  const [sampleText, setSampleText] = useState('');
  const [saving, setSaving] = useState(false);

  // Search history filtering & delete state
  const [historyQuery, setHistoryQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);

  const filteredInvestigations = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return investigations;
    return investigations.filter(
      (inv) =>
        inv.title.toLowerCase().includes(q) ||
        inv.target_value.toLowerCase().includes(q) ||
        (inv.top_candidate_alias || '').toLowerCase().includes(q)
    );
  }, [investigations, historyQuery]);

  const handleAddActor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alias.trim()) return;
    setSaving(true);
    try {
      await api.createActor({
        primary_alias: alias.trim(),
        aliases: aliasesCsv.split(',').map((s) => s.trim()).filter(Boolean),
        category,
        origin_region: region,
        crypto_wallets: walletsCsv.split(',').map((s) => s.trim()).filter(Boolean),
        writing_samples: sampleText.trim() ? [sampleText.trim()] : [],
      });
      setAlias('');
      setAliasesCsv('');
      setWalletsCsv('');
      setSampleText('');
      setShowAdd(false);
      onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOne = async (e: React.MouseEvent, invId: string) => {
    e.stopPropagation();
    setDeletingId(invId);
    try {
      await api.deleteInvestigation(invId);
      onDeletedInvestigation?.(invId);
      await onRefresh();
    } finally {
      setDeletingId(null);
    }
  };

  const handleClearAll = async () => {
    if (!confirmClearAll) {
      setConfirmClearAll(true);
      setTimeout(() => setConfirmClearAll(false), 4500);
      return;
    }
    setClearingAll(true);
    try {
      await api.clearInvestigations();
      onDeletedInvestigation?.('ALL');
      setConfirmClearAll(false);
      await onRefresh();
    } finally {
      setClearingAll(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Threat Actor Corpus */}
      <div className="lg:col-span-7 glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-cyan-400" />
            <h3 className="text-base font-semibold text-slate-100">
              Threat Actor Intelligence Corpus ({actors.length})
            </h3>
          </div>
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-xs font-medium text-cyan-200 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Enroll Actor Profile
          </button>
        </div>

        {showAdd && (
          <form onSubmit={handleAddActor} className="bg-slate-950/90 border border-cyan-500/30 rounded-xl p-4 space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                placeholder="Primary Alias (e.g. ViperOps)"
                className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
              />
              <input
                value={aliasesCsv}
                onChange={(e) => setAliasesCsv(e.target.value)}
                placeholder="Known Aliases (comma-separated)"
                className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
              />
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Threat Category"
                className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
              />
              <input
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                placeholder="Origin / Timezone Hint"
                className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
              />
            </div>
            <input
              value={walletsCsv}
              onChange={(e) => setWalletsCsv(e.target.value)}
              placeholder="Crypto Wallets (comma-separated)"
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono"
            />
            <textarea
              rows={3}
              value={sampleText}
              onChange={(e) => setSampleText(e.target.value)}
              placeholder="Writing sample for ML Stylometry training..."
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
            />
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold"
            >
              {saving ? 'Saving...' : 'Save to Corpus & Retrain ML'}
            </button>
          </form>
        )}

        <div className="space-y-3 max-h-[560px] overflow-y-auto pr-1">
          {actors.map((a) => (
            <div key={a.id} className="bg-slate-900/75 border border-slate-800 rounded-xl p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-rose-400" />
                  <span className="font-mono font-bold text-slate-100">{a.primary_alias}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
                    {a.severity}
                  </span>
                </div>
                <span className="text-[11px] text-amber-300">{a.origin_region}</span>
              </div>
              <div className="text-xs text-slate-300">{a.category}</div>
              <div className="text-[11px] text-slate-400 font-mono">
                Aliases: {a.aliases.join(', ') || 'None'} · Samples: {a.writing_samples.length} · Wallets:{' '}
                {a.crypto_wallets.length}
              </div>
              {a.notes && <div className="text-[11px] text-slate-400 italic">{a.notes}</div>}
            </div>
          ))}
        </div>
      </div>

      {/* Saved Search & Case History with Delete / Clear */}
      <div className="lg:col-span-5 glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-cyan-400" />
            <h3 className="text-base font-semibold text-slate-100">
              Search &amp; Case History ({investigations.length})
            </h3>
          </div>
          {investigations.length > 0 && (
            <button
              onClick={handleClearAll}
              disabled={clearingAll}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                confirmClearAll
                  ? 'bg-rose-500 text-white border-rose-400'
                  : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border-rose-500/30'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              {clearingAll ? 'Clearing...' : confirmClearAll ? 'Confirm Clear All?' : 'Clear All'}
            </button>
          )}
        </div>

        {investigations.length > 0 && (
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={historyQuery}
              onChange={(e) => setHistoryQuery(e.target.value)}
              placeholder="Filter search history by target, title, or actor..."
              className="w-full bg-slate-950/90 border border-slate-700 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
            />
          </div>
        )}

        {filteredInvestigations.length === 0 ? (
          <p className="text-xs text-slate-400">
            {investigations.length === 0
              ? 'No saved search history yet. Run an investigation from the Attribution Hub to populate history.'
              : 'No history items match your filter.'}
          </p>
        ) : (
          <div className="space-y-2.5 max-h-[510px] overflow-y-auto pr-1">
            {filteredInvestigations.map((inv) => (
              <div
                key={inv.id}
                onClick={() => onSelectInvestigation(inv)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onSelectInvestigation(inv);
                }}
                className="w-full text-left bg-slate-900/75 hover:bg-slate-800/80 border border-slate-800 rounded-xl p-3.5 transition space-y-1 cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-100 truncate">{inv.title}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-mono font-bold text-cyan-300">
                      {inv.attribution_score.toFixed(1)}%
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteOne(e, inv.id)}
                      disabled={deletingId === inv.id}
                      title={`Delete ${inv.title}`}
                      aria-label={`Delete ${inv.title}`}
                      className="p-1 rounded-lg bg-slate-950/80 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 border border-slate-800 hover:border-rose-500/40 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="text-[11px] font-mono text-slate-400 truncate">{inv.target_value}</div>
                <div className="text-[11px] text-slate-300">{inv.summary}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
