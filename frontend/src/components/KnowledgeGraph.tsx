import React, { useMemo, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Network, ShieldAlert, Tag } from 'lucide-react';
import type { GraphData, GraphNode } from '../types';

const NODE_COLORS: Record<string, string> = {
  ThreatActor: '#f43f5e',
  Investigation: '#22d3ee',
  Website: '#38bdf8',
  CryptoWallet: '#f59e0b',
  FaviconHash: '#a855f7',
  AnalyticsID: '#ec4899',
  PGPKey: '#10b981',
  Alias: '#818cf8',
  Email: '#fb7185',
  IPAddress: '#2dd4bf',
};

interface PositionedNode extends GraphNode {
  x: number;
  y: number;
}

function computeForceLayout(nodes: GraphNode[], edges: GraphData['edges']): PositionedNode[] {
  const width = 920;
  const height = 560;
  const cx = width / 2;
  const cy = height / 2;

  const pos = nodes.map((n, i) => {
    const angle = (2 * Math.PI * i) / Math.max(1, nodes.length);
    const radius = n.node_type === 'ThreatActor' ? 140 : 240 + (i % 4) * 45;
    return {
      ...n,
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
    };
  });

  const idxMap = new Map<string, number>();
  pos.forEach((n, idx) => idxMap.set(n.id, idx));

  const vx = new Float64Array(pos.length);
  const vy = new Float64Array(pos.length);

  for (let iter = 0; iter < 180; iter++) {
    const cooling = 1 - iter / 190;
    for (let i = 0; i < pos.length; i++) {
      for (let j = i + 1; j < pos.length; j++) {
        const dx = pos[i].x - pos[j].x;
        const dy = pos[i].y - pos[j].y;
        const dist2 = dx * dx + dy * dy + 60;
        const dist = Math.sqrt(dist2);
        const force = (14500 / dist2) * cooling;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        vx[i] += fx;
        vy[i] += fy;
        vx[j] -= fx;
        vy[j] -= fy;
      }
    }
    for (const e of edges) {
      const si = idxMap.get(e.source);
      const ti = idxMap.get(e.target);
      if (si === undefined || ti === undefined) continue;
      const dx = pos[ti].x - pos[si].x;
      const dy = pos[ti].y - pos[si].y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const ideal = 135;
      const force = (dist - ideal) * 0.038 * cooling;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      vx[si] += fx;
      vy[si] += fy;
      vx[ti] -= fx;
      vy[ti] -= fy;
    }
    for (let i = 0; i < pos.length; i++) {
      vx[i] = (vx[i] + (cx - pos[i].x) * 0.003) * 0.80;
      vy[i] = (vy[i] + (cy - pos[i].y) * 0.004) * 0.80;
      pos[i].x = Math.max(55, Math.min(width - 55, pos[i].x + vx[i]));
      pos[i].y = Math.max(40, Math.min(height - 40, pos[i].y + vy[i]));
    }
  }

  return pos;
}

export const KnowledgeGraph: React.FC<{ graph: GraphData | null; onRefresh: () => void }> = ({
  graph,
  onRefresh,
}) => {
  const [selected, setSelected] = useState<PositionedNode | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<string>('ALL');
  const [showAllLabels, setShowAllLabels] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{ x: number; y: number } | null>(null);

  const visibleNodes = useMemo(() => {
    if (!graph) return [];
    const filtered =
      filterType === 'ALL'
        ? graph.nodes
        : graph.nodes.filter((n) => n.node_type === filterType || n.node_type === 'ThreatActor');
    return filtered.slice(0, 85);
  }, [graph, filterType]);

  const visibleIds = useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes]);

  const visibleEdges = useMemo(() => {
    if (!graph) return [];
    return graph.edges.filter((e) => visibleIds.has(e.source) && visibleIds.has(e.target));
  }, [graph, visibleIds]);

  const positioned = useMemo(
    () => computeForceLayout(visibleNodes, visibleEdges),
    [visibleNodes, visibleEdges]
  );

  const posMap = useMemo(() => {
    const m = new Map<string, PositionedNode>();
    positioned.forEach((n) => m.set(n.id, n));
    return m;
  }, [positioned]);

  const activeNeighbors = useMemo(() => {
    const focus = hoveredId || selected?.id;
    const set = new Set<string>();
    if (!focus) return set;
    set.add(focus);
    visibleEdges.forEach((e) => {
      if (e.source === focus) set.add(e.target);
      if (e.target === focus) set.add(e.source);
    });
    return set;
  }, [hoveredId, selected, visibleEdges]);

  const nodeTypes = useMemo(() => {
    if (!graph) return [];
    return Array.from(new Set(graph.nodes.map((n) => n.node_type))).sort();
  }, [graph]);

  if (!graph) {
    return (
      <div className="glass-panel rounded-2xl p-10 text-center text-slate-400">
        Loading TraceX Intelligence Knowledge Graph...
      </div>
    );
  }

  const connectedEdges = selected
    ? visibleEdges.filter((e) => e.source === selected.id || e.target === selected.id)
    : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-8 glass-panel rounded-2xl p-4 flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <Network className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-semibold text-slate-100">
              Entity Attribution Knowledge Graph
            </h2>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
              {graph.stats.total_nodes} nodes · {graph.stats.total_edges} edges ·{' '}
              {graph.stats.connected_components} clusters
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowAllLabels((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border transition ${
                showAllLabels
                  ? 'bg-cyan-500/20 border-cyan-400/40 text-cyan-200'
                  : 'bg-slate-900/90 border-slate-700 text-slate-300'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              {showAllLabels ? 'All Labels' : 'Smart Labels'}
            </button>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="bg-slate-900/90 border border-slate-700 text-xs text-slate-200 rounded-lg px-2.5 py-1.5"
            >
              <option value="ALL">All Entity Types</option>
              {nodeTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <button
              onClick={() => setZoom((z) => Math.min(2.2, z + 0.2))}
              className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={() => setZoom((z) => Math.max(0.5, z - 0.2))}
              className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
                onRefresh();
              }}
              className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300"
              title="Reset & Refresh"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 mb-3 text-[11px] text-slate-300">
          {Object.entries(NODE_COLORS).map(([type, color]) => (
            <span key={type} className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
              {type}
            </span>
          ))}
        </div>

        <div
          className="relative rounded-xl border border-slate-800 bg-[#04070e] cyber-grid-bg overflow-hidden cursor-grab active:cursor-grabbing"
          style={{ height: 540 }}
          onMouseDown={(e) => setDragging({ x: e.clientX - pan.x, y: e.clientY - pan.y })}
          onMouseMove={(e) => {
            if (dragging) setPan({ x: e.clientX - dragging.x, y: e.clientY - dragging.y });
          }}
          onMouseUp={() => setDragging(null)}
          onMouseLeave={() => setDragging(null)}
        >
          <svg viewBox="0 0 920 560" className="w-full h-full select-none">
            <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
              {visibleEdges.map((e) => {
                const s = posMap.get(e.source);
                const t = posMap.get(e.target);
                if (!s || !t) return null;
                const focus = hoveredId || selected?.id;
                const isHighlighted = focus && (e.source === focus || e.target === focus);
                return (
                  <g key={e.id}>
                    <line
                      x1={s.x}
                      y1={s.y}
                      x2={t.x}
                      y2={t.y}
                      stroke={isHighlighted ? '#22d3ee' : 'rgba(148, 163, 184, 0.24)'}
                      strokeOpacity={focus && !isHighlighted ? 0.15 : 1}
                      strokeWidth={isHighlighted ? 2.2 : Math.max(1, e.weight * 1.4)}
                    />
                    {isHighlighted && (
                      <text
                        x={(s.x + t.x) / 2}
                        y={(s.y + t.y) / 2 - 4}
                        fill="#67e8f9"
                        fontSize="8"
                        textAnchor="middle"
                        className="font-mono"
                      >
                        {e.relation}
                      </text>
                    )}
                  </g>
                );
              })}

              {positioned.map((n) => {
                const color = NODE_COLORS[n.node_type] || '#94a3b8';
                const radius = n.node_type === 'ThreatActor' ? 14 : n.node_type === 'Investigation' ? 11.5 : 8;
                const isSel = selected?.id === n.id;
                const isFocusGroup = activeNeighbors.size === 0 || activeNeighbors.has(n.id);
                const showLabel =
                  showAllLabels ||
                  n.node_type === 'ThreatActor' ||
                  n.node_type === 'Website' ||
                  activeNeighbors.has(n.id);

                return (
                  <g
                    key={n.id}
                    transform={`translate(${n.x}, ${n.y})`}
                    opacity={isFocusGroup ? 1 : 0.28}
                    onMouseEnter={() => setHoveredId(n.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      setSelected(n);
                    }}
                    className="cursor-pointer transition-opacity"
                  >
                    {n.node_type === 'ThreatActor' && (
                      <circle r={radius + 5} fill={color} fillOpacity={0.14} />
                    )}
                    {isSel && (
                      <circle r={radius + 7} fill="none" stroke="#22d3ee" strokeWidth="2" strokeDasharray="3 2" />
                    )}
                    <circle
                      r={radius}
                      fill={color}
                      fillOpacity={0.92}
                      stroke="#05080f"
                      strokeWidth={2}
                    />
                    {showLabel && (
                      <text
                        y={radius + 12}
                        fill="#e2e8f0"
                        fontSize="9.5"
                        fontWeight={n.node_type === 'ThreatActor' ? '700' : '500'}
                        textAnchor="middle"
                        className="font-mono pointer-events-none"
                      >
                        {n.label.length > 20 ? n.label.slice(0, 18) + '..' : n.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
        </div>
      </div>

      <div className="lg:col-span-4 space-y-4">
        <div className="glass-panel rounded-2xl p-4">
          <h3 className="text-sm font-semibold text-cyan-300 mb-2 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" />
            {selected ? 'Selected Node Forensics' : 'Graph Node Inspector'}
          </h3>
          {selected ? (
            <div className="space-y-3 text-xs">
              <div>
                <div className="text-slate-400">Label / ID</div>
                <div className="font-mono text-slate-100 text-sm break-all">{selected.label}</div>
                <div className="font-mono text-[11px] text-slate-500 break-all">{selected.id}</div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-slate-900/80 rounded-lg p-2 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Type</div>
                  <div className="font-semibold text-cyan-300">{selected.node_type}</div>
                </div>
                <div className="bg-slate-900/80 rounded-lg p-2 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Degree</div>
                  <div className="font-semibold text-slate-100">{selected.degree}</div>
                </div>
                <div className="bg-slate-900/80 rounded-lg p-2 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Centrality</div>
                  <div className="font-semibold text-amber-300">{selected.centrality}%</div>
                </div>
              </div>
              <div>
                <div className="text-slate-400 mb-1">Connected Evidence ({connectedEdges.length})</div>
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {connectedEdges.map((e) => {
                    const otherId = e.source === selected.id ? e.target : e.source;
                    const other = posMap.get(otherId);
                    return (
                      <div
                        key={e.id}
                        className="bg-slate-900/70 border border-slate-800 rounded-lg p-2 flex flex-col gap-0.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] text-cyan-300">{e.relation}</span>
                          <span className="text-[10px] text-slate-400">w={e.weight}</span>
                        </div>
                        <div className="text-slate-200 font-medium truncate">
                          {other?.label || otherId}
                        </div>
                        {e.evidence && <div className="text-[10px] text-slate-400">{e.evidence}</div>}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              Hover or click any node in the graph to highlight its neighborhood, PageRank centrality, and linked OPSEC attribution trails.
            </p>
          )}
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <h3 className="text-sm font-semibold text-slate-200 mb-2">Top Centrality Pivot Hubs</h3>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {graph.nodes.slice(0, 8).map((n) => (
              <button
                key={n.id}
                onClick={() => {
                  const found = posMap.get(n.id);
                  if (found) setSelected(found);
                }}
                className="w-full text-left bg-slate-900/70 hover:bg-slate-800/80 border border-slate-800 rounded-lg px-3 py-2 flex items-center justify-between transition"
              >
                <div className="min-w-0">
                  <div className="text-xs font-mono text-slate-100 truncate">{n.label}</div>
                  <div className="text-[10px] text-slate-400">{n.node_type} · {n.degree} links</div>
                </div>
                <span className="text-xs font-mono text-cyan-300 shrink-0 ml-2">{n.centrality}%</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
