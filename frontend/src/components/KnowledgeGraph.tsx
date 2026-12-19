import React, { useMemo, useState } from 'react';
import {
  Activity,
  Box,
  Compass,
  Download,
  GitBranch,
  Layers,
  Network,
  RotateCcw,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Tag,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { GraphData, GraphEdge, GraphNode } from '../types';
import { KnowledgeGraph3D } from './KnowledgeGraph3D';

// Cool monochrome-ice, cobalt, arctic mint & emerald palette (zero red/yellow)
const NODE_META: Record<string, { color: string; short: string }> = {
  ThreatActor: { color: '#f4f2ed', short: 'TA' },
  Investigation: { color: '#7dd3fc', short: 'IN' },
  Website: { color: '#38bdf8', short: 'WEB' },
  CryptoWallet: { color: '#2dd4bf', short: 'CRY' },
  FaviconHash: { color: '#818cf8', short: 'FAV' },
  AnalyticsID: { color: '#60a5fa', short: 'TRK' },
  PGPKey: { color: '#34d399', short: 'PGP' },
  Alias: { color: '#cbd5e1', short: 'ALS' },
  Email: { color: '#a5b4fc', short: 'EML' },
  IPAddress: { color: '#5eead4', short: 'IP' },
};

type LayoutMode = 'force' | 'radial' | 'lanes' | '3d';

interface PositionedNode extends GraphNode {
  x: number;
  y: number;
}

const WIDTH = 1040;
const HEIGHT = 640;

function computeLayout(
  nodes: GraphNode[],
  edges: GraphData['edges'],
  mode: LayoutMode
): PositionedNode[] {
  if (nodes.length === 0) return [];
  const cx = WIDTH / 2;
  const cy = HEIGHT / 2;

  if (mode === 'radial') {
    const inner = nodes.filter((n) => n.node_type === 'ThreatActor');
    const mid = nodes.filter((n) => n.node_type === 'Website' || n.node_type === 'Investigation');
    const outer = nodes.filter(
      (n) =>
        n.node_type !== 'ThreatActor' &&
        n.node_type !== 'Website' &&
        n.node_type !== 'Investigation'
    );

    const placeRing = (group: GraphNode[], r: number, offsetAngle = 0): PositionedNode[] =>
      group.map((n, i) => {
        const a = offsetAngle + (2 * Math.PI * i) / Math.max(1, group.length);
        return { ...n, x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
      });

    return [
      ...placeRing(inner, inner.length <= 1 ? 0 : 100, -Math.PI / 2),
      ...placeRing(mid, 200, -Math.PI / 4),
      ...placeRing(outer, 282, 0),
    ];
  }

  if (mode === 'lanes') {
    const col0 = nodes.filter((n) => n.node_type === 'ThreatActor');
    const col1 = nodes.filter((n) => n.node_type === 'Investigation' || n.node_type === 'Website');
    const col2 = nodes.filter((n) => n.node_type === 'Alias' || n.node_type === 'Email' || n.node_type === 'PGPKey');
    const col3 = nodes.filter(
      (n) =>
        n.node_type !== 'ThreatActor' &&
        n.node_type !== 'Investigation' &&
        n.node_type !== 'Website' &&
        n.node_type !== 'Alias' &&
        n.node_type !== 'Email' &&
        n.node_type !== 'PGPKey'
    );

    const placeCol = (group: GraphNode[], x: number): PositionedNode[] => {
      const step = (HEIGHT - 90) / Math.max(1, group.length);
      return group.map((n, i) => ({
        ...n,
        x,
        y: 50 + step * (i + 0.5),
      }));
    };

    return [
      ...placeCol(col0, 130),
      ...placeCol(col1, 400),
      ...placeCol(col2, 670),
      ...placeCol(col3, 915),
    ];
  }

  const pos: PositionedNode[] = nodes.map((n, i) => {
    const a = (2 * Math.PI * i) / Math.max(1, nodes.length);
    const ring = n.node_type === 'ThreatActor' ? 140 : n.node_type === 'Website' ? 215 : 280;
    return {
      ...n,
      x: cx + Math.cos(a) * ring,
      y: cy + Math.sin(a) * ring,
    };
  });

  const idxMap = new Map<string, number>();
  pos.forEach((n, idx) => idxMap.set(n.id, idx));
  const vx = new Float64Array(pos.length);
  const vy = new Float64Array(pos.length);

  for (let iter = 0; iter < 220; iter++) {
    const cooling = 1 - iter / 230;
    for (let i = 0; i < pos.length; i++) {
      for (let j = i + 1; j < pos.length; j++) {
        const dx = pos[i].x - pos[j].x;
        const dy = pos[i].y - pos[j].y;
        const dist2 = dx * dx + dy * dy + 85;
        const dist = Math.sqrt(dist2);
        const minSep = 58;
        const rep = (18200 / dist2 + (dist < minSep ? (minSep - dist) * 1.45 : 0)) * cooling;
        const fx = (dx / dist) * rep;
        const fy = (dy / dist) * rep;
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
      const ideal = 134;
      const force = (dist - ideal) * 0.042 * cooling;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      vx[si] += fx;
      vy[si] += fy;
      vx[ti] -= fx;
      vy[ti] -= fy;
    }

    for (let i = 0; i < pos.length; i++) {
      vx[i] = (vx[i] + (cx - pos[i].x) * 0.0028) * 0.78;
      vy[i] = (vy[i] + (cy - pos[i].y) * 0.0042) * 0.78;
      pos[i].x = Math.max(70, Math.min(WIDTH - 70, pos[i].x + vx[i]));
      pos[i].y = Math.max(46, Math.min(HEIGHT - 46, pos[i].y + vy[i]));
    }
  }

  return pos;
}

function findShortestPath(
  startId: string,
  endId: string,
  edges: GraphEdge[]
): { nodeIds: Set<string>; edgeIds: Set<string>; hops: number } | null {
  if (!startId || !endId || startId === endId) return null;
  const adj = new Map<string, Array<{ next: string; edgeId: string }>>();
  for (const e of edges) {
    if (!adj.has(e.source)) adj.set(e.source, []);
    if (!adj.has(e.target)) adj.set(e.target, []);
    adj.get(e.source)!.push({ next: e.target, edgeId: e.id });
    adj.get(e.target)!.push({ next: e.source, edgeId: e.id });
  }
  const queue: Array<{ node: string; nodes: string[]; edges: string[] }> = [
    { node: startId, nodes: [startId], edges: [] },
  ];
  const visited = new Set<string>([startId]);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const nb of adj.get(cur.node) || []) {
      if (visited.has(nb.next)) continue;
      const nextNodes = [...cur.nodes, nb.next];
      const nextEdges = [...cur.edges, nb.edgeId];
      if (nb.next === endId) {
        return { nodeIds: new Set(nextNodes), edgeIds: new Set(nextEdges), hops: nextEdges.length };
      }
      visited.add(nb.next);
      queue.push({ node: nb.next, nodes: nextNodes, edges: nextEdges });
    }
  }
  return null;
}

export const KnowledgeGraph: React.FC<{ graph: GraphData | null; onRefresh: () => void }> = ({
  graph,
  onRefresh,
}) => {
  const [selected, setSelected] = useState<PositionedNode | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('force');
  const [hiddenTypes, setHiddenTypes] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllLabels, setShowAllLabels] = useState(false);
  const [egoDepth, setEgoDepth] = useState<1 | 2>(1);
  const [minWeight, setMinWeight] = useState(0);
  const [relationFilter, setRelationFilter] = useState<string>('ALL');
  const [pathStartId, setPathStartId] = useState<string | null>(null);
  const [pathEndId, setPathEndId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{ x: number; y: number } | null>(null);

  const relationTypes = useMemo(() => {
    if (!graph) return [];
    const counts = new Map<string, number>();
    graph.edges.forEach((e) => counts.set(e.relation, (counts.get(e.relation) || 0) + 1));
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [graph]);

  const visibleNodes = useMemo(() => {
    if (!graph) return [];
    return graph.nodes.filter((n) => !hiddenTypes.has(n.node_type)).slice(0, 95);
  }, [graph, hiddenTypes]);

  const visibleIds = useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes]);

  const visibleEdges = useMemo(() => {
    if (!graph) return [];
    return graph.edges.filter(
      (e) =>
        visibleIds.has(e.source) &&
        visibleIds.has(e.target) &&
        e.weight >= minWeight &&
        (relationFilter === 'ALL' || e.relation === relationFilter)
    );
  }, [graph, visibleIds, minWeight, relationFilter]);

  const positioned = useMemo(
    () => computeLayout(visibleNodes, visibleEdges, layoutMode),
    [visibleNodes, visibleEdges, layoutMode]
  );

  const posMap = useMemo(() => {
    const m = new Map<string, PositionedNode>();
    positioned.forEach((n) => m.set(n.id, n));
    return m;
  }, [positioned]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return new Set<string>();
    return new Set(
      positioned
        .filter((n) => n.label.toLowerCase().includes(q) || n.id.toLowerCase().includes(q))
        .map((n) => n.id)
    );
  }, [positioned, searchQuery]);

  const activePath = useMemo(() => {
    if (!pathStartId || !pathEndId) return null;
    return findShortestPath(pathStartId, pathEndId, visibleEdges);
  }, [pathStartId, pathEndId, visibleEdges]);

  const activeNeighbors = useMemo(() => {
    const focus = hoveredId || selected?.id;
    const set = new Set<string>();
    if (!focus) return set;
    set.add(focus);
    visibleEdges.forEach((e) => {
      if (e.source === focus) set.add(e.target);
      if (e.target === focus) set.add(e.source);
    });
    if (egoDepth === 2) {
      const hop1 = Array.from(set);
      hop1.forEach((nid) => {
        visibleEdges.forEach((e) => {
          if (e.source === nid) set.add(e.target);
          if (e.target === nid) set.add(e.source);
        });
      });
    }
    return set;
  }, [hoveredId, selected, visibleEdges, egoDepth]);

  // Identify cross-cluster pivot indicators (non-actor IOCs connected to >= 2 entities)
  const bridgePivots = useMemo(() => {
    return visibleNodes
      .filter((n) => n.node_type !== 'ThreatActor' && (n.degree || 0) >= 2)
      .sort((a, b) => (b.degree || 0) - (a.degree || 0))
      .slice(0, 6);
  }, [visibleNodes]);

  const toggleType = (t: string) => {
    setHiddenTypes((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });
  };

  const exportSvg = () => {
    const el = document.getElementById('tracex-knowledge-svg');
    if (!el) return;
    const serializer = new XMLSerializer();
    const src = serializer.serializeToString(el);
    const blob = new Blob([src], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tracex_knowledge_graph.svg';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!graph) {
    return (
      <div className="glass-panel rounded-2xl p-10 text-center text-white/50">
        Loading TraceX Intelligence Knowledge Graph...
      </div>
    );
  }

  const connectedEdges = selected
    ? visibleEdges.filter((e) => e.source === selected.id || e.target === selected.id)
    : [];

  return (
    <div className="space-y-4">
      {/* Top Graph Topology Matrix Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
        {[
          { label: 'Visible Nodes', val: `${visibleNodes.length}/${graph.stats.total_nodes}`, accent: 'text-[#f4f2ed]' },
          { label: 'Active Links', val: `${visibleEdges.length}/${graph.stats.total_edges}`, accent: 'text-sky-300' },
          { label: 'Graph Clusters', val: `${graph.stats.connected_components}`, accent: 'text-emerald-300' },
          { label: 'Bridge Pivots', val: `${bridgePivots.length}`, accent: 'text-indigo-300' },
          { label: 'Ego Traversal', val: `${egoDepth}-Hop`, accent: 'text-teal-300' },
          { label: 'Viewport Zoom', val: `${Math.round(zoom * 100)}%`, accent: 'text-white/75' },
        ].map((stat) => (
          <div key={stat.label} className="glass-panel rounded-xl px-3.5 py-2.5">
            <div className="text-[11px] text-white/45">{stat.label}</div>
            <div className={`font-mono text-sm font-semibold mt-0.5 tabular-nums ${stat.accent}`}>
              {stat.val}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Main Interactive Graph Canvas */}
        <div className="xl:col-span-8 glass-panel-glow rounded-2xl p-4 flex flex-col gap-3">
          {/* Primary Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white/[0.06] border border-white/12 flex items-center justify-center">
                <Network className="w-4 h-4 text-sky-300" />
              </div>
              <div>
                <h2 className="font-display text-sm font-semibold text-[#f4f2ed] leading-tight">
                  Multi-Hop Entity Attribution Matrix
                </h2>
                <div className="text-[11px] font-mono text-white/50">
                  PageRank Centrality · Force / Polar Radial / Structural Lanes / 3D WebGL
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-white/40 absolute left-2.5 top-2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Locate entity, IP, wallet..."
                  className="bg-[#0b0c10] border border-white/12 rounded-lg pl-8 pr-2.5 py-1 text-xs text-[#f4f2ed] placeholder:text-white/30 w-44 focus:outline-none focus:border-sky-400/60"
                />
              </div>

              <div className="inline-flex rounded-lg bg-[#0b0c10] border border-white/10 p-0.5 text-[11px]">
                {(
                  [
                    { id: 'force', label: 'Force', icon: Sparkles },
                    { id: 'radial', label: 'Radial', icon: Compass },
                    { id: 'lanes', label: 'Lanes', icon: Layers },
                    { id: '3d', label: '3D WebGL', icon: Box },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  const active = layoutMode === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => setLayoutMode(m.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition cursor-pointer ${
                        active
                          ? 'bg-[#f4f2ed] text-[#111113] font-medium'
                          : 'text-white/55 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      {m.label}
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => setEgoDepth((d) => (d === 1 ? 2 : 1))}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition cursor-pointer ${
                  egoDepth === 2
                    ? 'bg-sky-400/15 border-sky-400/40 text-sky-200'
                    : 'bg-white/[0.03] border-white/12 text-white/65 hover:text-white'
                }`}
                title="Toggle 1-Hop vs 2-Hop Ego Neighborhood"
              >
                {egoDepth}-Hop Ego
              </button>

              <button
                onClick={() => setShowAllLabels((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border transition cursor-pointer ${
                  showAllLabels
                    ? 'bg-white/15 border-white/35 text-white'
                    : 'bg-white/[0.03] border-white/12 text-white/65'
                }`}
                title="Toggle Label Visibility"
              >
                <Tag className="w-3 h-3" />
                {showAllLabels ? 'All' : 'Smart'}
              </button>

              <div className="inline-flex items-center gap-1">
                <button
                  onClick={() => setZoom((z) => Math.min(2.4, z + 0.2))}
                  className="p-1.5 rounded-lg bg-[#0b0c10] border border-white/12 hover:bg-white/10 text-white/75 cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setZoom((z) => Math.max(0.55, z - 0.2))}
                  className="p-1.5 rounded-lg bg-[#0b0c10] border border-white/12 hover:bg-white/10 text-white/75 cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                    setPathStartId(null);
                    setPathEndId(null);
                    setRelationFilter('ALL');
                    setMinWeight(0);
                    onRefresh();
                  }}
                  className="p-1.5 rounded-lg bg-[#0b0c10] border border-white/12 hover:bg-white/10 text-white/75 cursor-pointer"
                  title="Reset Matrix View"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={exportSvg}
                  className="p-1.5 rounded-lg bg-[#0b0c10] border border-white/12 hover:bg-white/10 text-sky-300 cursor-pointer"
                  title="Download SVG Vector Graph"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Secondary Control Row: Weight Threshold + Relation Filter */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#0b0c10]/85 border border-white/[0.07] text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-white/40 mr-1 inline-flex items-center gap-1">
                <SlidersHorizontal className="w-3 h-3" /> Edges:
              </span>
              <button
                onClick={() => setRelationFilter('ALL')}
                className={`px-2 py-0.5 rounded-md font-mono transition cursor-pointer ${
                  relationFilter === 'ALL' ? 'bg-white/15 text-white' : 'text-white/45 hover:text-white/80'
                }`}
              >
                ALL
              </button>
              {relationTypes.map(([rel, cnt]) => (
                <button
                  key={rel}
                  onClick={() => setRelationFilter(relationFilter === rel ? 'ALL' : rel)}
                  className={`px-2 py-0.5 rounded-md font-mono transition cursor-pointer ${
                    relationFilter === rel
                      ? 'bg-sky-400/20 text-sky-200 border border-sky-400/35'
                      : 'text-white/50 hover:text-white/85'
                  }`}
                >
                  {rel} ({cnt})
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="font-mono text-white/45">Min Weight ≥ {minWeight.toFixed(1)}</span>
              <input
                type="range"
                min={0}
                max={0.9}
                step={0.1}
                value={minWeight}
                onChange={(e) => setMinWeight(parseFloat(e.target.value))}
                className="w-20 accent-sky-300 cursor-pointer"
              />
            </div>
          </div>

          {/* Interactive Entity Type Filter Chips */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-white/40 font-mono mr-1">Entities:</span>
            {Object.entries(NODE_META).map(([type, meta]) => {
              const hidden = hiddenTypes.has(type);
              return (
                <button
                  key={type}
                  onClick={() => toggleType(type)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border transition cursor-pointer ${
                    hidden
                      ? 'bg-transparent border-white/[0.06] text-white/30'
                      : 'bg-white/[0.03] border-white/12 text-white/80 hover:border-white/30'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: meta.color }} />
                  {type}
                </button>
              );
            })}
            {hiddenTypes.size > 0 && (
              <button
                onClick={() => setHiddenTypes(new Set())}
                className="text-[11px] font-mono text-sky-300 ml-1 hover:underline cursor-pointer"
              >
                Show All
              </button>
            )}
          </div>

          {/* Shortest-Path Banner */}
          {(pathStartId || activePath) && (
            <div className="bg-emerald-500/10 border border-emerald-400/30 rounded-xl px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-200 font-mono">
                <GitBranch className="w-4 h-4 text-emerald-300" />
                {activePath
                  ? `Attribution Bridge Traced (${activePath.hops} hops)`
                  : pathEndId
                  ? `No path exists under current filters`
                  : `Path Origin: ${posMap.get(pathStartId!)?.label || pathStartId} — click a destination node & choose "Find Path Here"`}
              </div>
              <button
                onClick={() => {
                  setPathStartId(null);
                  setPathEndId(null);
                }}
                className="text-[11px] text-emerald-200 hover:underline cursor-pointer"
              >
                Clear Path
              </button>
            </div>
          )}

          {/* Graph Canvas (Complex Coordinate Grid + Concentric Radar Backdrop) */}
          <div
            className="relative rounded-xl border border-white/[0.09] bg-[#08090d] overflow-hidden cursor-grab active:cursor-grabbing"
            style={{
              height: 580,
              backgroundImage:
                'radial-gradient(circle at 50% 50%, rgba(125, 211, 252, 0.05) 0%, rgba(8, 9, 13, 0.98) 72%), linear-gradient(to right, rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.025) 1px, transparent 1px)',
              backgroundSize: '100% 100%, 36px 36px, 36px 36px',
            }}
            onMouseDown={(e) => {
              if (layoutMode !== '3d') setDragging({ x: e.clientX - pan.x, y: e.clientY - pan.y });
            }}
            onMouseMove={(e) => {
              if (layoutMode !== '3d' && dragging) {
                setPan({ x: e.clientX - dragging.x, y: e.clientY - dragging.y });
              }
            }}
            onMouseUp={() => setDragging(null)}
            onMouseLeave={() => setDragging(null)}
          >
            {layoutMode === '3d' ? (
              <KnowledgeGraph3D
                nodes={visibleNodes}
                edges={visibleEdges}
                selectedId={selected?.id}
                onSelectNode={(node) => {
                  const found = posMap.get(node.id);
                  setSelected(found || { ...node, x: WIDTH / 2, y: HEIGHT / 2 });
                }}
              />
            ) : (
              <svg
                id="tracex-knowledge-svg"
                viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
                className="w-full h-full select-none"
              >
                <defs>
                  <filter id="glow-soft" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <marker
                    id="arrow-ice"
                    viewBox="0 0 10 10"
                    refX="18"
                    refY="5"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#7dd3fc" />
                  </marker>
                  <marker
                    id="arrow-emerald"
                    viewBox="0 0 10 10"
                    refX="18"
                    refY="5"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#34d399" />
                  </marker>
                </defs>

                {/* Architectural Concentric Coordinate Reticle */}
                <g opacity="0.16" pointerEvents="none">
                  {[105, 200, 288].map((rad) => (
                    <circle
                      key={rad}
                      cx={WIDTH / 2}
                      cy={HEIGHT / 2}
                      r={rad}
                      fill="none"
                      stroke="#94a3b8"
                      strokeWidth="0.7"
                      strokeDasharray="4 5"
                    />
                  ))}
                  <line x1={WIDTH / 2} y1={16} x2={WIDTH / 2} y2={HEIGHT - 16} stroke="#64748b" strokeWidth="0.6" strokeDasharray="3 6" />
                  <line x1={24} y1={HEIGHT / 2} x2={WIDTH - 24} y2={HEIGHT / 2} stroke="#64748b" strokeWidth="0.6" strokeDasharray="3 6" />
                </g>

                <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                  {/* Curved Bezier Connection Matrix */}
                  {visibleEdges.map((e, idx) => {
                    const s = posMap.get(e.source);
                    const t = posMap.get(e.target);
                    if (!s || !t) return null;

                    const focus = hoveredId || selected?.id;
                    const isNeighborEdge = Boolean(
                      focus && (activeNeighbors.has(e.source) && activeNeighbors.has(e.target) && (egoDepth === 2 || e.source === focus || e.target === focus))
                    );
                    const isPathEdge = Boolean(activePath?.edgeIds.has(e.id));

                    const mx = (s.x + t.x) / 2;
                    const my = (s.y + t.y) / 2;
                    const dx = t.x - s.x;
                    const dy = t.y - s.y;
                    const curveDir = idx % 2 === 0 ? 1 : -1;
                    const cxCtrl = mx - dy * 0.08 * curveDir;
                    const cyCtrl = my + dx * 0.08 * curveDir;

                    const dimmed = (focus || activePath) && !isNeighborEdge && !isPathEdge;
                    const stroke = isPathEdge
                      ? '#34d399'
                      : isNeighborEdge
                      ? '#7dd3fc'
                      : 'rgba(148, 163, 184, 0.24)';

                    return (
                      <g key={e.id}>
                        <path
                          d={`M ${s.x} ${s.y} Q ${cxCtrl} ${cyCtrl} ${t.x} ${t.y}`}
                          fill="none"
                          stroke={stroke}
                          strokeOpacity={dimmed ? 0.12 : isPathEdge || isNeighborEdge ? 0.95 : 0.72}
                          strokeWidth={isPathEdge ? 2.6 : isNeighborEdge ? 1.9 : Math.max(0.85, e.weight * 1.15)}
                          strokeDasharray={isPathEdge ? '6 3' : undefined}
                          markerEnd={
                            isPathEdge
                              ? 'url(#arrow-emerald)'
                              : isNeighborEdge
                              ? 'url(#arrow-ice)'
                              : undefined
                          }
                        />
                        {(isNeighborEdge || isPathEdge) && (
                          <g transform={`translate(${(s.x + 2 * cxCtrl + t.x) / 4}, ${(s.y + 2 * cyCtrl + t.y) / 4})`}>
                            <rect
                              x={-e.relation.length * 2.5 - 5}
                              y={-7}
                              width={e.relation.length * 5 + 10}
                              height={13}
                              rx={3}
                              fill="#0b0d12"
                              fillOpacity={0.92}
                              stroke={isPathEdge ? '#34d399' : '#7dd3fc'}
                              strokeOpacity={0.45}
                              strokeWidth={0.7}
                            />
                            <text
                              y={2.5}
                              fill={isPathEdge ? '#6ee7b7' : '#bae6fd'}
                              fontSize="7.4"
                              textAnchor="middle"
                              className="font-mono"
                            >
                              {e.relation}
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}

                  {/* Intricate Multi-Ring Entity Nodes */}
                  {positioned.map((n) => {
                    const meta = NODE_META[n.node_type] || { color: '#94a3b8', short: 'IOC' };
                    const baseR =
                      n.node_type === 'ThreatActor'
                        ? 17
                        : n.node_type === 'Website' || n.node_type === 'Investigation'
                        ? 12
                        : 8 + Math.min(4.5, (n.degree || 0) * 0.45);
                    const isSel = selected?.id === n.id;
                    const isMatch = searchMatches.has(n.id);
                    const isPathNode = Boolean(activePath?.nodeIds.has(n.id) || pathStartId === n.id);
                    const isFocused =
                      (activeNeighbors.size === 0 && !activePath && searchMatches.size === 0) ||
                      activeNeighbors.has(n.id) ||
                      isMatch ||
                      isPathNode;

                    const showPillLabel =
                      showAllLabels ||
                      n.node_type === 'ThreatActor' ||
                      n.node_type === 'Website' ||
                      activeNeighbors.has(n.id) ||
                      isMatch ||
                      isPathNode;

                    const labelText = n.label.length > 22 ? n.label.slice(0, 20) + '..' : n.label;
                    const pillW = Math.max(44, labelText.length * 5.6 + 14);
                    const isHub = (n.degree || 0) >= 4 || n.node_type === 'ThreatActor';

                    return (
                      <g
                        key={n.id}
                        transform={`translate(${n.x}, ${n.y})`}
                        opacity={isFocused ? 1 : 0.2}
                        onMouseEnter={() => setHoveredId(n.id)}
                        onMouseLeave={() => setHoveredId(null)}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setSelected(n);
                        }}
                        className="cursor-pointer transition-opacity duration-150"
                      >
                        {(n.node_type === 'ThreatActor' || isMatch || isPathNode) && (
                          <circle
                            r={baseR + 9}
                            fill={isPathNode ? '#34d399' : meta.color}
                            fillOpacity={0.11}
                            filter="url(#glow-soft)"
                          />
                        )}
                        {isHub && (
                          <circle
                            r={baseR + 5.5}
                            fill="none"
                            stroke={isPathNode ? '#34d399' : meta.color}
                            strokeOpacity={0.35}
                            strokeWidth={0.9}
                            strokeDasharray="2.5 2.5"
                          />
                        )}
                        {(isSel || isMatch || isPathNode) && (
                          <circle
                            r={baseR + 4.5}
                            fill="none"
                            stroke={isPathNode ? '#34d399' : '#7dd3fc'}
                            strokeWidth={1.6}
                          />
                        )}
                        <circle
                          r={baseR}
                          fill="#0c0e13"
                          stroke={meta.color}
                          strokeWidth={n.node_type === 'ThreatActor' ? 2.4 : 1.7}
                        />
                        <circle r={baseR - 3.4} fill={meta.color} fillOpacity={0.86} />
                        {n.node_type === 'ThreatActor' && (
                          <text
                            y={3}
                            fill="#0d0e11"
                            fontSize="7.5"
                            fontWeight="700"
                            textAnchor="middle"
                            className="font-mono pointer-events-none"
                          >
                            {meta.short}
                          </text>
                        )}

                        {showPillLabel && (
                          <g transform={`translate(0, ${baseR + 13})`}>
                            <rect
                              x={-pillW / 2}
                              y={-8}
                              width={pillW}
                              height={15}
                              rx={4}
                              fill="#0b0d12"
                              fillOpacity={0.92}
                              stroke={isSel ? '#7dd3fc' : meta.color}
                              strokeOpacity={isSel ? 0.85 : 0.28}
                              strokeWidth={0.8}
                            />
                            <text
                              y={2.5}
                              fill="#f4f2ed"
                              fontSize="8.6"
                              fontWeight={n.node_type === 'ThreatActor' ? '600' : '400'}
                              textAnchor="middle"
                              className="font-mono pointer-events-none"
                            >
                              {labelText}
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </g>
              </svg>
            )}

            {layoutMode !== '3d' && (
              <div className="absolute bottom-2.5 left-3 text-[10px] font-mono text-white/50 bg-[#0b0d12]/85 px-2.5 py-1 rounded-lg border border-white/10 pointer-events-none">
                Drag to pan · Click node to expand {egoDepth}-hop matrix · Switch layouts above
              </div>
            )}
          </div>
        </div>

        {/* Right Intelligence Sidebar: Node Inspector + Bridge Pivots + Centrality Hubs */}
        <div className="xl:col-span-4 space-y-4">
          <div className="glass-panel rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#f4f2ed] flex items-center gap-2">
                <Shield className="w-4 h-4 text-sky-300" />
                {selected ? 'Entity Dossier' : 'Node Inspector'}
              </h3>
              {selected && (
                <span
                  className="text-[10px] font-mono px-2 py-0.5 rounded-full border"
                  style={{
                    color: NODE_META[selected.node_type]?.color || '#cbd5e1',
                    borderColor: `${NODE_META[selected.node_type]?.color || '#64748b'}55`,
                    backgroundColor: `${NODE_META[selected.node_type]?.color || '#64748b'}18`,
                  }}
                >
                  {selected.node_type}
                </span>
              )}
            </div>

            {selected ? (
              <div className="space-y-3 text-xs">
                <div className="bg-[#0b0c10] border border-white/[0.08] rounded-xl p-3">
                  <div className="text-[10px] font-mono text-white/40 uppercase">Identifier</div>
                  <div className="font-mono font-semibold text-[#f4f2ed] text-sm break-all mt-0.5">
                    {selected.label}
                  </div>
                  <div className="font-mono text-[10px] text-white/35 break-all mt-0.5">
                    {selected.id}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-[#16181f] rounded-xl p-2.5 border border-white/[0.07]">
                    <div className="text-[10px] text-white/45">Risk</div>
                    <div className="font-mono font-semibold text-sky-300">{selected.risk_score}</div>
                  </div>
                  <div className="bg-[#16181f] rounded-xl p-2.5 border border-white/[0.07]">
                    <div className="text-[10px] text-white/45">Links</div>
                    <div className="font-mono font-semibold text-[#f4f2ed]">{selected.degree}</div>
                  </div>
                  <div className="bg-[#16181f] rounded-xl p-2.5 border border-white/[0.07]">
                    <div className="text-[10px] text-white/45">Centrality</div>
                    <div className="font-mono font-semibold text-emerald-300">{selected.centrality}%</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      setPathStartId(selected.id);
                      setPathEndId(null);
                    }}
                    className="py-1.5 px-2.5 rounded-lg bg-[#0b0c10] hover:bg-white/10 border border-white/12 text-[11px] font-medium text-sky-300 transition cursor-pointer"
                  >
                    Set Path Start
                  </button>
                  <button
                    disabled={!pathStartId || pathStartId === selected.id}
                    onClick={() => setPathEndId(selected.id)}
                    className="py-1.5 px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-[11px] font-medium text-emerald-200 transition disabled:opacity-40 cursor-pointer"
                  >
                    Find Path Here
                  </button>
                </div>

                {Object.keys(selected.metadata || {}).length > 0 && (
                  <div className="bg-[#0b0c10] border border-white/[0.08] rounded-xl p-2.5 space-y-1">
                    <div className="text-[10px] font-mono text-white/40 uppercase">Metadata Attributes</div>
                    {Object.entries(selected.metadata).map(([k, v]) => (
                      <div key={k} className="text-[11px] flex justify-between gap-2">
                        <span className="text-white/45 font-mono">{k}:</span>
                        <span className="text-emerald-300 font-mono truncate">
                          {typeof v === 'string' ? v : JSON.stringify(v)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <div className="text-[11px] text-white/50 mb-1.5 font-medium">
                    Direct Relationships ({connectedEdges.length})
                  </div>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {connectedEdges.map((e) => {
                      const otherId = e.source === selected.id ? e.target : e.source;
                      const other = posMap.get(otherId);
                      return (
                        <button
                          key={e.id}
                          onClick={() => other && setSelected(other)}
                          className="w-full text-left bg-[#16181f] hover:bg-white/[0.07] border border-white/[0.07] rounded-lg p-2 transition flex flex-col gap-0.5 cursor-pointer"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[10px] text-sky-300">{e.relation}</span>
                            <span className="text-[10px] font-mono text-white/45">w={e.weight}</span>
                          </div>
                          <div className="text-[#f4f2ed] font-mono text-xs truncate">
                            {other?.label || otherId}
                          </div>
                          {e.evidence && <div className="text-[10px] text-white/45">{e.evidence}</div>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-white/50 leading-relaxed">
                Select any node to inspect PageRank centrality, attributes, and jump across {egoDepth}-hop linked evidence. Use{' '}
                <span className="text-sky-300">Set Path Start</span> →{' '}
                <span className="text-emerald-300">Find Path Here</span> to trace multi-hop attribution chains.
              </p>
            )}
          </div>

          {/* Cross-Actor Bridge Pivots Matrix */}
          <div className="glass-panel rounded-2xl p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white/65 mb-2.5 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-teal-300" />
              Cross-Entity Bridge Pivots
            </h3>
            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              {bridgePivots.length === 0 ? (
                <p className="text-xs text-white/40">Run investigations to reveal multi-entity pivots.</p>
              ) : (
                bridgePivots.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => {
                      const found = posMap.get(n.id);
                      if (found) setSelected(found);
                    }}
                    className="w-full text-left bg-[#16181f] hover:bg-white/[0.07] border border-white/[0.07] rounded-lg px-2.5 py-1.5 flex items-center justify-between transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] text-[#f4f2ed] truncate">{n.label}</div>
                      <div className="text-[10px] text-white/40">{n.node_type}</div>
                    </div>
                    <span className="font-mono text-[10px] text-teal-300 shrink-0 ml-2">
                      {n.degree} links
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Top PageRank Hubs */}
          <div className="glass-panel rounded-2xl p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white/65 mb-2.5">
              PageRank Centrality Hubs
            </h3>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {graph.nodes.slice(0, 8).map((n) => {
                const color = NODE_META[n.node_type]?.color || '#94a3b8';
                return (
                  <button
                    key={n.id}
                    onClick={() => {
                      const found = posMap.get(n.id);
                      if (found) setSelected(found);
                    }}
                    className="w-full text-left bg-[#16181f] hover:bg-white/[0.07] border border-white/[0.07] rounded-xl px-3 py-2 flex items-center justify-between transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                      <div className="min-w-0">
                        <div className="text-xs font-mono text-[#f4f2ed] truncate">{n.label}</div>
                        <div className="text-[10px] text-white/45">
                          {n.node_type} · {n.degree} links
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-semibold text-sky-300 shrink-0 ml-2">
                      {n.centrality}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
