import React, { useState } from 'react';
import { Database, History, Plus, UserCheck } from 'lucide-react';
import { api } from '../api';
import type { InvestigationRecord, ThreatActor } from '../types';

export const CorpusManager: React.FC<{
  actors: ThreatActor[];
  investigations: InvestigationRecord[];
  onRefresh: () => void;
  onSelectInvestigation: (inv: InvestigationRecord) => void;
}> = ({ actors, investigations, onRefresh, onSelectInvestigation }) => {
  const [showAdd, setShowAdd] = useState(false);
  const [alias, setAlias] = useState('');
  const [aliasesCsv, setAliasesCsv] = useState('');
  const [category, setCategory] = useState('Ransomware / Extortion');
  const [region, setRegion] = useState('Unknown (UTC+0)');
  const [walletsCsv, setWalletsCsv] = useState('');
  const [sampleText, setSampleText] = useState('');
  const [saving, setSaving] = useState(false);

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

      {/* Saved Investigation History */}
      <div className="lg:col-span-5 glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-cyan-400" />
          <h3 className="text-base font-semibold text-slate-100">
            Case History ({investigations.length})
          </h3>
        </div>
        {investigations.length === 0 ? (
          <p className="text-xs text-slate-400">
            No saved cases yet. Run an investigation from the Command Center to populate forensic history.
          </p>
        ) : (
          <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
            {investigations.map((inv) => (
              <button
                key={inv.id}
                onClick={() => onSelectInvestigation(inv)}
                className="w-full text-left bg-slate-900/75 hover:bg-slate-800/80 border border-slate-800 rounded-xl p-3.5 transition space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-100 truncate">{inv.title}</span>
                  <span className="text-xs font-mono font-bold text-cyan-300 shrink-0">
                    {inv.attribution_score.toFixed(1)}%
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-400 truncate">{inv.target_value}</div>
                <div className="text-[11px] text-slate-300">{inv.summary}</div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
