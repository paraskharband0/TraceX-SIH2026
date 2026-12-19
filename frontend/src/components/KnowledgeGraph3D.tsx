import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { GraphEdge, GraphNode } from '../types';

// Cool monochrome-ice, slate-cobalt, mint & emerald intelligence palette (zero red/yellow)
const TYPE_HEX: Record<string, number> = {
  ThreatActor: 0xf4f2ed,
  Investigation: 0x7dd3fc,
  Website: 0x38bdf8,
  CryptoWallet: 0x2dd4bf,
  FaviconHash: 0x818cf8,
  AnalyticsID: 0x60a5fa,
  PGPKey: 0x34d399,
  Alias: 0xcbd5e1,
  Email: 0xa5b4fc,
  IPAddress: 0x5eead4,
};

interface Node3D extends GraphNode {
  x: number;
  y: number;
  z: number;
}

function compute3DPositions(nodes: GraphNode[], edges: GraphEdge[]): Node3D[] {
  const pos: Node3D[] = nodes.map((n, i) => {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / Math.max(1, nodes.length));
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const r = n.node_type === 'ThreatActor' ? 3.2 : n.node_type === 'Website' ? 6.2 : 8.6;
    return {
      ...n,
      x: r * Math.sin(phi) * Math.cos(theta),
      y: r * Math.sin(phi) * Math.sin(theta),
      z: r * Math.cos(phi),
    };
  });

  const idxMap = new Map<string, number>();
  pos.forEach((n, idx) => idxMap.set(n.id, idx));
  const vx = new Float64Array(pos.length);
  const vy = new Float64Array(pos.length);
  const vz = new Float64Array(pos.length);

  for (let iter = 0; iter < 115; iter++) {
    const cool = 1 - iter / 125;
    for (let i = 0; i < pos.length; i++) {
      for (let j = i + 1; j < pos.length; j++) {
        const dx = pos[i].x - pos[j].x;
        const dy = pos[i].y - pos[j].y;
        const dz = pos[i].z - pos[j].z;
        const d2 = dx * dx + dy * dy + dz * dz + 0.65;
        const d = Math.sqrt(d2);
        const f = (3.5 / d2) * cool;
        vx[i] += (dx / d) * f;
        vy[i] += (dy / d) * f;
        vz[i] += (dz / d) * f;
        vx[j] -= (dx / d) * f;
        vy[j] -= (dy / d) * f;
        vz[j] -= (dz / d) * f;
      }
    }
    for (const e of edges) {
      const si = idxMap.get(e.source);
      const ti = idxMap.get(e.target);
      if (si === undefined || ti === undefined) continue;
      const dx = pos[ti].x - pos[si].x;
      const dy = pos[ti].y - pos[si].y;
      const dz = pos[ti].z - pos[si].z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      const f = (d - 3.6) * 0.05 * cool;
      vx[si] += (dx / d) * f;
      vy[si] += (dy / d) * f;
      vz[si] += (dz / d) * f;
      vx[ti] -= (dx / d) * f;
      vy[ti] -= (dy / d) * f;
      vz[ti] -= (dz / d) * f;
    }
    for (let i = 0; i < pos.length; i++) {
      vx[i] = (vx[i] - pos[i].x * 0.015) * 0.78;
      vy[i] = (vy[i] - pos[i].y * 0.015) * 0.78;
      vz[i] = (vz[i] - pos[i].z * 0.015) * 0.78;
      pos[i].x += vx[i];
      pos[i].y += vy[i];
      pos[i].z += vz[i];
    }
  }
  return pos;
}

export const KnowledgeGraph3D: React.FC<{
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedId?: string | null;
  onSelectNode: (node: GraphNode) => void;
}> = ({ nodes, edges, selectedId, onSelectNode }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState<GraphNode | null>(null);

  const nodes3d = useMemo(() => compute3DPositions(nodes, edges), [nodes, edges]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let animId = 0;

    try {
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 600;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 200);
      camera.position.set(0, 4.5, 22);

      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      container.appendChild(renderer.domElement);

      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.autoRotate = true;
      controls.autoRotateSpeed = 0.45;

      scene.add(new THREE.AmbientLight(0xd4d4d8, 0.8));
      const pLight = new THREE.PointLight(0xf4f2ed, 16, 65);
      pLight.position.set(10, 12, 12);
      scene.add(pLight);

      const iceLight = new THREE.PointLight(0x7dd3fc, 10, 50);
      iceLight.position.set(-12, -8, 10);
      scene.add(iceLight);

      // Nested orbital reference shells (cyber telemetry grid)
      const refGridOuter = new THREE.Mesh(
        new THREE.IcosahedronGeometry(12.2, 2),
        new THREE.MeshBasicMaterial({ color: 0x94a3b8, wireframe: true, transparent: true, opacity: 0.045 })
      );
      const refRingEq = new THREE.Mesh(
        new THREE.TorusGeometry(9.8, 0.015, 8, 120),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.12 })
      );
      refRingEq.rotation.x = Math.PI / 2;
      scene.add(refGridOuter, refRingEq);

      const nodeMap = new Map<string, Node3D>();
      nodes3d.forEach((n) => nodeMap.set(n.id, n));

      // Draw 3D connection matrix edges
      const lineVerts: number[] = [];
      const lineCols: number[] = [];
      for (const e of edges) {
        const s = nodeMap.get(e.source);
        const t = nodeMap.get(e.target);
        if (!s || !t) continue;
        const isSel = selectedId && (e.source === selectedId || e.target === selectedId);
        const col = new THREE.Color(isSel ? 0x34d399 : 0x475569);
        lineVerts.push(s.x, s.y, s.z, t.x, t.y, t.z);
        lineCols.push(col.r, col.g, col.b, col.r, col.g, col.b);
      }
      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
      lineGeo.setAttribute('color', new THREE.Float32BufferAttribute(lineCols, 3));
      const lineMat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: selectedId ? 0.65 : 0.38,
      });
      scene.add(new THREE.LineSegments(lineGeo, lineMat));

      // Draw intricate 3D entity nodes
      const meshes: THREE.Mesh[] = [];
      const meshToNode = new Map<THREE.Object3D, GraphNode>();

      for (const n of nodes3d) {
        const hex = TYPE_HEX[n.node_type] ?? 0x94a3b8;
        const r = n.node_type === 'ThreatActor' ? 0.62 : n.node_type === 'Website' ? 0.42 : 0.28;
        const isSel = selectedId === n.id;

        const geo =
          n.node_type === 'ThreatActor'
            ? new THREE.OctahedronGeometry(r, 1)
            : n.node_type === 'CryptoWallet' || n.node_type === 'PGPKey'
            ? new THREE.OctahedronGeometry(r, 0)
            : new THREE.SphereGeometry(r, 18, 18);

        const mesh = new THREE.Mesh(
          geo,
          new THREE.MeshStandardMaterial({
            color: hex,
            emissive: hex,
            emissiveIntensity: isSel ? 0.95 : 0.35,
            roughness: 0.22,
            metalness: 0.65,
            flatShading: n.node_type === 'ThreatActor',
          })
        );
        mesh.position.set(n.x, n.y, n.z);
        scene.add(mesh);
        meshes.push(mesh);
        meshToNode.set(mesh, n);

        if (n.node_type === 'ThreatActor' || isSel) {
          const halo1 = new THREE.Mesh(
            new THREE.TorusGeometry(r + 0.28, 0.02, 8, 40),
            new THREE.MeshBasicMaterial({ color: isSel ? 0x34d399 : 0x7dd3fc, transparent: true, opacity: 0.72 })
          );
          halo1.position.set(n.x, n.y, n.z);
          halo1.rotation.x = Math.PI / 3;
          const halo2 = new THREE.Mesh(
            new THREE.TorusGeometry(r + 0.42, 0.012, 8, 40),
            new THREE.MeshBasicMaterial({ color: 0xf4f2ed, transparent: true, opacity: 0.32 })
          );
          halo2.position.set(n.x, n.y, n.z);
          halo2.rotation.y = Math.PI / 3;
          scene.add(halo1, halo2);
        }
      }

      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();

      const updatePointer = (ev: MouseEvent) => {
        const rect = renderer!.domElement.getBoundingClientRect();
        pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      };

      const onMove = (ev: MouseEvent) => {
        updatePointer(ev);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(meshes, false);
        const node = hits.length > 0 ? meshToNode.get(hits[0].object) || null : null;
        setHovered(node);
        renderer!.domElement.style.cursor = node ? 'pointer' : 'grab';
      };

      const onClick = (ev: MouseEvent) => {
        updatePointer(ev);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(meshes, false);
        if (hits.length > 0) {
          const node = meshToNode.get(hits[0].object);
          if (node) onSelectNode(node);
        }
      };

      renderer.domElement.addEventListener('mousemove', onMove);
      renderer.domElement.addEventListener('click', onClick);

      const onResize = () => {
        if (!renderer || !container) return;
        const nw = container.clientWidth || 800;
        const nh = container.clientHeight || 600;
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      };
      window.addEventListener('resize', onResize);

      const animate = () => {
        controls?.update();
        renderer?.render(scene, camera);
        animId = requestAnimationFrame(animate);
      };
      animId = requestAnimationFrame(animate);

      return () => {
        cancelAnimationFrame(animId);
        window.removeEventListener('resize', onResize);
        renderer?.domElement.removeEventListener('mousemove', onMove);
        renderer?.domElement.removeEventListener('click', onClick);
        controls?.dispose();
        renderer?.dispose();
        if (renderer?.domElement && container.contains(renderer.domElement)) {
          container.removeChild(renderer.domElement);
        }
      };
    } catch {
      return undefined;
    }
  }, [nodes3d, edges, selectedId, onSelectNode]);

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full" />
      {hovered && (
        <div className="absolute top-3 left-3 bg-[#101012]/95 border border-white/15 rounded-xl px-3 py-2 text-xs pointer-events-none shadow-lg">
          <div className="text-[11px] font-medium text-sky-300">{hovered.node_type}</div>
          <div className="font-mono font-semibold text-[#f4f2ed]">{hovered.label}</div>
          <div className="text-[11px] text-white/50">
            Centrality: {hovered.centrality}% · Links: {hovered.degree} (Click to inspect)
          </div>
        </div>
      )}
      <div className="absolute bottom-2.5 left-3 text-[11px] text-white/55 bg-[#101012]/90 px-2.5 py-1 rounded-lg border border-white/10 pointer-events-none">
        3D Constellation Orbit · Drag to rotate · Scroll to zoom · Click any node to inspect
      </div>
    </div>
  );
};
