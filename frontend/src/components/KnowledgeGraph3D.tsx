import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { GraphEdge, GraphNode } from '../types';

const TYPE_HEX: Record<string, number> = {
  ThreatActor: 0xf43f5e,
  Investigation: 0x22d3ee,
  Website: 0x38bdf8,
  CryptoWallet: 0xf59e0b,
  FaviconHash: 0xa855f7,
  AnalyticsID: 0xec4899,
  PGPKey: 0x10b981,
  Alias: 0x818cf8,
  Email: 0xfb7185,
  IPAddress: 0x2dd4bf,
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
    const r = n.node_type === 'ThreatActor' ? 3.2 : n.node_type === 'Website' ? 6.2 : 8.5;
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

  for (let iter = 0; iter < 110; iter++) {
    const cool = 1 - iter / 120;
    for (let i = 0; i < pos.length; i++) {
      for (let j = i + 1; j < pos.length; j++) {
        const dx = pos[i].x - pos[j].x;
        const dy = pos[i].y - pos[j].y;
        const dz = pos[i].z - pos[j].z;
        const d2 = dx * dx + dy * dy + dz * dz + 0.6;
        const d = Math.sqrt(d2);
        const f = (3.4 / d2) * cool;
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
      const h = container.clientHeight || 560;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(48, w / h, 0.1, 150);
      camera.position.set(0, 4, 21);

      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      container.appendChild(renderer.domElement);

      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.autoRotate = true;
      controls.autoRotateSpeed = 0.55;

      scene.add(new THREE.AmbientLight(0xffffff, 0.75));
      const pLight = new THREE.PointLight(0xffb347, 18, 60);
      pLight.position.set(10, 12, 12);
      scene.add(pLight);

      // Subtle reference sphere grid
      const refGrid = new THREE.Mesh(
        new THREE.IcosahedronGeometry(11.5, 2),
        new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.04 })
      );
      scene.add(refGrid);

      const nodeMap = new Map<string, Node3D>();
      nodes3d.forEach((n) => nodeMap.set(n.id, n));

      // Draw 3D edges
      const lineVerts: number[] = [];
      const lineCols: number[] = [];
      for (const e of edges) {
        const s = nodeMap.get(e.source);
        const t = nodeMap.get(e.target);
        if (!s || !t) continue;
        const isSel = selectedId && (e.source === selectedId || e.target === selectedId);
        const col = new THREE.Color(isSel ? 0xffb347 : 0x475569);
        lineVerts.push(s.x, s.y, s.z, t.x, t.y, t.z);
        lineCols.push(col.r, col.g, col.b, col.r, col.g, col.b);
      }
      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
      lineGeo.setAttribute('color', new THREE.Float32BufferAttribute(lineCols, 3));
      const lineMat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: selectedId ? 0.65 : 0.42,
      });
      scene.add(new THREE.LineSegments(lineGeo, lineMat));

      // Draw 3D Spheres
      const meshes: THREE.Mesh[] = [];
      const meshToNode = new Map<THREE.Object3D, GraphNode>();

      for (const n of nodes3d) {
        const hex = TYPE_HEX[n.node_type] ?? 0x94a3b8;
        const r = n.node_type === 'ThreatActor' ? 0.56 : n.node_type === 'Website' ? 0.42 : 0.28;
        const isSel = selectedId === n.id;

        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(r, 20, 20),
          new THREE.MeshStandardMaterial({
            color: hex,
            emissive: hex,
            emissiveIntensity: isSel ? 1.1 : 0.45,
            roughness: 0.25,
            metalness: 0.5,
          })
        );
        mesh.position.set(n.x, n.y, n.z);
        scene.add(mesh);
        meshes.push(mesh);
        meshToNode.set(mesh, n);

        if (n.node_type === 'ThreatActor' || isSel) {
          const halo = new THREE.Mesh(
            new THREE.TorusGeometry(r + 0.24, 0.025, 8, 36),
            new THREE.MeshBasicMaterial({ color: isSel ? 0xb6ff3d : hex, transparent: true, opacity: 0.8 })
          );
          halo.position.set(n.x, n.y, n.z);
          halo.rotation.x = Math.PI / 3;
          scene.add(halo);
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
        const nh = container.clientHeight || 560;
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
        <div className="absolute top-3 left-3 bg-[#05060a]/90 border border-[#ffb347]/45 rounded-xl px-3 py-2 text-xs pointer-events-none">
          <div className="font-mono text-[10px] text-[#ffb347] uppercase">{hovered.node_type}</div>
          <div className="font-mono font-bold text-[#eef3ff]">{hovered.label}</div>
          <div className="font-mono text-[10px] text-white/60">
            Centrality: {hovered.centrality}% · Links: {hovered.degree} (Click to inspect)
          </div>
        </div>
      )}
      <div className="absolute bottom-2.5 left-3 text-[10px] font-mono text-white/60 bg-[#05060a]/85 px-2.5 py-1 rounded-lg border border-white/10 pointer-events-none">
        WebGL 3D Orbit: Drag to rotate 360° · Scroll to zoom · Click any 3D sphere to inspect
      </div>
    </div>
  );
};
