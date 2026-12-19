import React, { useMemo, useState } from 'react';
import {
  Box,
  Compass,
  Download,
  GitBranch,
  Layers,
  Network,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Tag,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { GraphData, GraphEdge, GraphNode } from '../types';
import { KnowledgeGraph3D } from './KnowledgeGraph3D';

const NODE_META: Record<string, { color: string; short: string }> = {
  ThreatActor: { color: '#f43f5e', short: 'TA' },
  Investigation: { color: '#22d3ee', short: 'IN' },
  Website: { color: '#38bdf8', short: 'WEB' },
  CryptoWallet: { color: '#f59e0b', short: 'CRY' },
  FaviconHash: { color: '#a855f7', short: 'FAV' },
  AnalyticsID: { color: '#ec4899', short: 'TRK' },
  PGPKey: { color: '#10b981', short: 'PGP' },
  Alias: { color: '#818cf8', short: 'ALS' },
  Email: { color: '#fb7185', short: 'EML' },
  IPAddress: { color: '#2dd4bf', short: 'IP' },
};

type LayoutMode = 'force' | 'radial' | 'lanes' | '3d';

interface PositionedNode extends GraphNode {
  x: number;
  y: number;
}

const WIDTH = 1040;
const HEIGHT = 620;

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
      ...placeRing(inner, inner.length <= 1 ? 0 : 95, -Math.PI / 2),
      ...placeRing(mid, 195, -Math.PI / 4),
      ...placeRing(outer, 275, 0),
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

  // Force-directed with collision avoidance & hub pinning
  const pos: PositionedNode[] = nodes.map((n, i) => {
    const a = (2 * Math.PI * i) / Math.max(1, nodes.length);
    const ring = n.node_type === 'ThreatActor' ? 140 : n.node_type === 'Website' ? 210 : 275;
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
        const dist2 = dx * dx + dy * dy + 80;
        const dist = Math.sqrt(dist2);
        // Stronger short-range repulsion to eliminate overlaps
        const minSep = 54;
        const rep = (17500 / dist2 + (dist < minSep ? (minSep - dist) * 1.4 : 0)) * cooling;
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
      const ideal = 130;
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
): { nodeIds: Set<string>; edgeIds: Set<string> } | null {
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
        return { nodeIds: new Set(nextNodes), edgeIds: new Set(nextEdges) };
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
  const [pathStartId, setPathStartId] = useState<string | null>(null);
  const [pathEndId, setPathEndId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{ x: number; y: number } | null>(null);

  const visibleNodes = useMemo(() => {
    if (!graph) return [];
    return graph.nodes.filter((n) => !hiddenTypes.has(n.node_type)).slice(0, 95);
  }, [graph, hiddenTypes]);

  const visibleIds = useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes]);

  const visibleEdges = useMemo(() => {
    if (!graph) return [];
    return graph.edges.filter((e) => visibleIds.has(e.source) && visibleIds.has(e.target));
  }, [graph, visibleIds]);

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
    return set;
  }, [hoveredId, selected, visibleEdges]);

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
      <div className="glass-panel rounded-2xl p-10 text-center text-slate-400">
        Loading TraceX Intelligence Knowledge Graph...
      </div>
    );
  }

  const connectedEdges = selected
    ? visibleEdges.filter((e) => e.source === selected.id || e.target === selected.id)
    : [];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Main Interactive Graph Canvas */}
      <div className="xl:col-span-8 glass-panel-glow rounded-2xl p-4 flex flex-col gap-3">
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center">
              <Network className="w-4 h-4 text-cyan-300" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-100 leading-tight">
                Threat Intelligence Knowledge Graph
              </h2>
              <div className="text-[11px] font-mono text-cyan-300/90">
                {visibleNodes.length}/{graph.stats.total_nodes} nodes · {visibleEdges.length} edges ·{' '}
                {graph.stats.connected_components} clusters
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search Box */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search entity / IP / wallet..."
                className="bg-slate-950/90 border border-slate-700 rounded-lg pl-8 pr-2.5 py-1 text-xs text-slate-100 w-48 focus:outline-none focus:border-cyan-400"
              />
            </div>

            {/* Layout Switcher */}
            <div className="inline-flex rounded-lg bg-slate-950/90 border border-slate-800 p-0.5 text-[11px]">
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
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition ${
                      active
                        ? 'bg-cyan-500/20 text-cyan-200 font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    {m.label}
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => setShowAllLabels((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border transition ${
                showAllLabels
                  ? 'bg-cyan-500/20 border-cyan-400/40 text-cyan-200'
                  : 'bg-slate-900/90 border-slate-700 text-slate-300'
              }`}
              title="Toggle Label Visibility"
            >
              <Tag className="w-3.5 h-3.5" />
              {showAllLabels ? 'All Labels' : 'Smart'}
            </button>

            <div className="inline-flex items-center gap-1">
              <button
                onClick={() => setZoom((z) => Math.min(2.4, z + 0.2))}
                className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-300"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setZoom((z) => Math.max(0.55, z - 0.2))}
                className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-300"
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
                  onRefresh();
                }}
                className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-300"
                title="Reset View"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={exportSvg}
                className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:bg-slate-800 text-cyan-300"
                title="Download Graph SVG"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Interactive Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-slate-500 font-mono mr-1">Filter:</span>
          {Object.entries(NODE_META).map(([type, meta]) => {
            const hidden = hiddenTypes.has(type);
            return (
              <button
                key={type}
                onClick={() => toggleType(type)}
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border transition ${
                  hidden
                    ? 'bg-slate-950/50 border-slate-800 text-slate-500 opacity-50'
                    : 'bg-slate-900/90 border-slate-700/80 text-slate-200 hover:border-cyan-500/40'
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
              className="text-[11px] font-mono text-cyan-300 ml-1 hover:underline"
            >
              Show All
            </button>
          )}
        </div>

        {/* Path Finder Banner */}
        {(pathStartId || activePath) && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-200 font-mono">
              <GitBranch className="w-4 h-4 text-amber-400" />
              {activePath
                ? `Shortest Attribution Path Found (${activePath.edgeIds.size} hops)`
                : pathEndId
                ? `No direct path found between selected nodes`
                : `Path Start: ${posMap.get(pathStartId!)?.label || pathStartId} — now click a destination node & select "Find Path To"`}
            </div>
            <button
              onClick={() => {
                setPathStartId(null);
                setPathEndId(null);
              }}
              className="text-[11px] text-amber-300 hover:underline"
            >
              Clear Path
            </button>
          </div>
        )}

        {/* SVG or WebGL 3D Graph Viewport */}
        <div
          className="relative rounded-xl border border-slate-800/90 bg-[#03060c] cyber-grid-bg overflow-hidden cursor-grab active:cursor-grabbing"
          style={{ height: 560 }}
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
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <marker
                id="arrow-cyan"
                viewBox="0 0 10 10"
                refX="18"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#22d3ee" />
              </marker>
              <marker
                id="arrow-gold"
                viewBox="0 0 10 10"
                refX="18"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#fbbf24" />
              </marker>
            </defs>

            <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
              {/* Curved Bezier Edges */}
              {visibleEdges.map((e, idx) => {
                const s = posMap.get(e.source);
                const t = posMap.get(e.target);
                if (!s || !t) return null;

                const focus = hoveredId || selected?.id;
                const isNeighborEdge = Boolean(focus && (e.source === focus || e.target === focus));
                const isPathEdge = Boolean(activePath?.edgeIds.has(e.id));

                // Subtle curve offset so parallel/overlapping links separate cleanly
                const mx = (s.x + t.x) / 2;
                const my = (s.y + t.y) / 2;
                const dx = t.x - s.x;
                const dy = t.y - s.y;
                const curveDir = idx % 2 === 0 ? 1 : -1;
                const cxCtrl = mx - dy * 0.08 * curveDir;
                const cyCtrl = my + dx * 0.08 * curveDir;

                const dimmed = (focus || activePath) && !isNeighborEdge && !isPathEdge;
                const stroke = isPathEdge
                  ? '#fbbf24'
                  : isNeighborEdge
                  ? '#22d3ee'
                  : 'rgba(148, 163, 184, 0.22)';

                return (
                  <g key={e.id}>
                    <path
                      d={`M ${s.x} ${s.y} Q ${cxCtrl} ${cyCtrl} ${t.x} ${t.y}`}
                      fill="none"
                      stroke={stroke}
                      strokeOpacity={dimmed ? 0.14 : isPathEdge || isNeighborEdge ? 0.95 : 0.75}
                      strokeWidth={isPathEdge ? 2.8 : isNeighborEdge ? 2.1 : Math.max(0.9, e.weight * 1.2)}
                      markerEnd={
                        isPathEdge
                          ? 'url(#arrow-gold)'
                          : isNeighborEdge
                          ? 'url(#arrow-cyan)'
                          : undefined
                      }
                    />
                    {(isNeighborEdge || isPathEdge) && (
                      <g transform={`translate(${(s.x + 2 * cxCtrl + t.x) / 4}, ${(s.y + 2 * cyCtrl + t.y) / 4})`}>
                        <rect
                          x={-e.relation.length * 2.6 - 4}
                          y={-7}
                          width={e.relation.length * 5.2 + 8}
                          height={13}
                          rx={3}
                          fill="#05080f"
                          fillOpacity={0.88}
                          stroke={isPathEdge ? '#f59e0b' : '#22d3ee'}
                          strokeOpacity={0.45}
                          strokeWidth={0.7}
                        />
                        <text
                          y={2.5}
                          fill={isPathEdge ? '#fde68a' : '#67e8f9'}
                          fontSize="7.5"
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

              {/* Nodes */}
              {positioned.map((n) => {
                const meta = NODE_META[n.node_type] || { color: '#94a3b8', short: 'IOC' };
                const baseR =
                  n.node_type === 'ThreatActor'
                    ? 16
                    : n.node_type === 'Website' || n.node_type === 'Investigation'
                    ? 12.5
                    : 8.5 + Math.min(4, (n.degree || 0) * 0.45);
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
                const pillW = Math.max(42, labelText.length * 5.6 + 12);

                return (
                  <g
                    key={n.id}
                    transform={`translate(${n.x}, ${n.y})`}
                    opacity={isFocused ? 1 : 0.22}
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
                        r={baseR + 7}
                        fill={isPathNode ? '#f59e0b' : meta.color}
                        fillOpacity={0.16}
                        filter="url(#glow-soft)"
                      />
                    )}
                    {(isSel || isMatch || isPathNode) && (
                      <circle
                        r={baseR + 5}
                        fill="none"
                        stroke={isPathNode ? '#fbbf24' : '#22d3ee'}
                        strokeWidth={1.8}
                        strokeDasharray="3 2"
                      />
                    )}
                    <circle
                      r={baseR}
                      fill="#070c17"
                      stroke={meta.color}
                      strokeWidth={n.node_type === 'ThreatActor' ? 3 : 2}
                    />
                    <circle r={baseR - 3.2} fill={meta.color} fillOpacity={0.85} />
                    {n.node_type === 'ThreatActor' && (
                      <text
                        y={3.2}
                        fill="#05080f"
                        fontSize="7.5"
                        fontWeight="800"
                        textAnchor="middle"
                        className="font-mono pointer-events-none"
                      >
                        {meta.short}
                      </text>
                    )}

                    {showPillLabel && (
                      <g transform={`translate(0, ${baseR + 12})`}>
                        <rect
                          x={-pillW / 2}
                          y={-8}
                          width={pillW}
                          height={15}
                          rx={4}
                          fill="#050913"
                          fillOpacity={0.9}
                          stroke={isSel ? '#22d3ee' : meta.color}
                          strokeOpacity={isSel ? 0.8 : 0.32}
                          strokeWidth={0.8}
                        />
                        <text
                          y={2.5}
                          fill="#e2e8f0"
                          fontSize="8.8"
                          fontWeight={n.node_type === 'ThreatActor' ? '700' : '500'}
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
            <div className="absolute bottom-2.5 left-3 text-[10px] font-mono text-slate-400 bg-slate-950/80 px-2.5 py-1 rounded-lg border border-slate-800/80 pointer-events-none">
              Drag to pan · Click node to inspect · Switch Force / Radial / Lanes / 3D WebGL above
            </div>
          )}
        </div>
      </div>

      {/* Right Intelligence Inspector Sidebar */}
      <div className="xl:col-span-4 space-y-4">
        <div className="glass-panel rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-cyan-300 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4" />
              {selected ? 'Entity Intelligence' : 'Node Inspector'}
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
              <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3">
                <div className="text-[10px] font-mono text-slate-400 uppercase">Entity Label</div>
                <div className="font-mono font-bold text-slate-100 text-sm break-all mt-0.5">
                  {selected.label}
                </div>
                <div className="font-mono text-[10px] text-slate-500 break-all mt-0.5">
                  {selected.id}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="bg-slate-900/85 rounded-xl p-2.5 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Risk</div>
                  <div className="font-mono font-bold text-rose-300">{selected.risk_score}</div>
                </div>
                <div className="bg-slate-900/85 rounded-xl p-2.5 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Links</div>
                  <div className="font-mono font-bold text-slate-100">{selected.degree}</div>
                </div>
                <div className="bg-slate-900/85 rounded-xl p-2.5 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Centrality</div>
                  <div className="font-mono font-bold text-amber-300">{selected.centrality}%</div>
                </div>
              </div>

              {/* Shortest-Path Action Buttons */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    setPathStartId(selected.id);
                    setPathEndId(null);
                  }}
                  className="py-1.5 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-medium text-cyan-300 transition"
                >
                  Set Path Start
                </button>
                <button
                  disabled={!pathStartId || pathStartId === selected.id}
                  onClick={() => setPathEndId(selected.id)}
                  className="py-1.5 px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-[11px] font-medium text-amber-200 transition disabled:opacity-40"
                >
                  Find Path Here
                </button>
              </div>

              {Object.keys(selected.metadata || {}).length > 0 && (
                <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-2.5 space-y-1">
                  <div className="text-[10px] font-mono text-slate-400 uppercase">Attributes</div>
                  {Object.entries(selected.metadata).map(([k, v]) => (
                    <div key={k} className="text-[11px] flex justify-between gap-2">
                      <span className="text-slate-400 font-mono">{k}:</span>
                      <span className="text-emerald-300 font-mono truncate">
                        {typeof v === 'string' ? v : JSON.stringify(v)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <div className="text-[11px] text-slate-400 mb-1.5 font-medium">
                  Forensic Relationships ({connectedEdges.length})
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {connectedEdges.map((e) => {
                    const otherId = e.source === selected.id ? e.target : e.source;
                    const other = posMap.get(otherId);
                    return (
                      <button
                        key={e.id}
                        onClick={() => other && setSelected(other)}
                        className="w-full text-left bg-slate-900/75 hover:bg-slate-800/80 border border-slate-800 rounded-lg p-2 transition flex flex-col gap-0.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] text-cyan-300">{e.relation}</span>
                          <span className="text-[10px] font-mono text-slate-400">w={e.weight}</span>
                        </div>
                        <div className="text-slate-100 font-mono text-xs truncate">
                          {other?.label || otherId}
                        </div>
                        {e.evidence && <div className="text-[10px] text-slate-400">{e.evidence}</div>}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400 leading-relaxed">
              Click any entity node to inspect PageRank centrality, attributes, and jump across linked evidence. Use{' '}
              <span className="text-cyan-300">Set Path Start</span> →{' '}
              <span className="text-amber-300">Find Path Here</span> to trace multi-hop attribution chains.
            </p>
          )}
        </div>

        {/* Top Centrality Pivot Hubs */}
        <div className="glass-panel rounded-2xl p-4">
          <h3 className="text-sm font-semibold text-slate-200 mb-2.5">Top Centrality Pivot Hubs</h3>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {graph.nodes.slice(0, 8).map((n) => {
              const color = NODE_META[n.node_type]?.color || '#94a3b8';
              return (
                <button
                  key={n.id}
                  onClick={() => {
                    const found = posMap.get(n.id);
                    if (found) setSelected(found);
                  }}
                  className="w-full text-left bg-slate-900/70 hover:bg-slate-800/80 border border-slate-800 rounded-xl px-3 py-2 flex items-center justify-between transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                    <div className="min-w-0">
                      <div className="text-xs font-mono text-slate-100 truncate">{n.label}</div>
                      <div className="text-[10px] text-slate-400">
                        {n.node_type} · {n.degree} links
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold text-cyan-300 shrink-0 ml-2">
                    {n.centrality}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
