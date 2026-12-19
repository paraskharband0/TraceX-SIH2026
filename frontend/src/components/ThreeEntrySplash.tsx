import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowRight } from 'lucide-react';

const BOOT_PHASES = [
  'Initializing web, TLS & RDAP scanners',
  'Loading stylometry & Burrows Delta models',
  'Preparing blockchain & PGP parsers',
  'Building multi-tenant entity graph',
  'TraceX workbench ready',
];

export const ThreeEntrySplash: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [pct, setPct] = useState(0);
  const [exiting, setExiting] = useState(false);

  const dismiss = () => {
    if (exiting) return;
    setExiting(true);
    setTimeout(onDone, 650);
  };

  useEffect(() => {
    const start = performance.now();
    const duration = 2200;
    let rafPct = 0;

    const tickPct = (now: number) => {
      const elapsed = now - start;
      const p = Math.min(100, Math.round((elapsed / duration) * 100));
      setPct(p);
      if (p < 100) {
        rafPct = requestAnimationFrame(tickPct);
      } else {
        setTimeout(() => {
          setExiting(true);
          setTimeout(onDone, 650);
        }, 380);
      }
    };
    rafPct = requestAnimationFrame(tickPct);
    return () => cancelAnimationFrame(rafPct);
  }, [onDone]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let animId = 0;

    try {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
      camera.position.set(0, 0.2, 6.2);

      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      container.appendChild(renderer.domElement);

      // Lights
      scene.add(new THREE.AmbientLight(0xffffff, 0.55));
      const keyLight = new THREE.PointLight(0xd46b2c, 14, 25);
      keyLight.position.set(3, 3, 4);
      scene.add(keyLight);

      const rimLight = new THREE.PointLight(0xe5a15c, 12, 25);
      rimLight.position.set(-3.5, -2, 3.5);
      scene.add(rimLight);

      const iceLight = new THREE.PointLight(0x60a5fa, 9, 25);
      iceLight.position.set(0, 3.5, -3);
      scene.add(iceLight);

      // 3D Extruded Beveled "X" Emblem (two intersecting 3D sculpted bars)
      const xGroup = new THREE.Group();
      scene.add(xGroup);

      const barShape = new THREE.Shape();
      const bw = 0.34;
      const bh = 1.65;
      barShape.moveTo(-bw, -bh);
      barShape.lineTo(bw, -bh);
      barShape.lineTo(bw * 0.72, bh);
      barShape.lineTo(-bw * 0.72, bh);
      barShape.closePath();

      const extrudeGeo = new THREE.ExtrudeGeometry(barShape, {
        depth: 0.38,
        bevelEnabled: true,
        bevelSegments: 4,
        steps: 1,
        bevelSize: 0.06,
        bevelThickness: 0.06,
      });
      extrudeGeo.center();

      const metalMat = new THREE.MeshStandardMaterial({
        color: 0x1e222d,
        metalness: 0.78,
        roughness: 0.28,
        emissive: 0x2a1409,
        emissiveIntensity: 0.35,
      });
      const wireMat = new THREE.MeshBasicMaterial({
        color: 0xd98a54,
        wireframe: true,
        transparent: true,
        opacity: 0.22,
      });

      const bar1 = new THREE.Mesh(extrudeGeo, metalMat);
      bar1.rotation.z = Math.PI / 4;
      const bar1Wire = new THREE.Mesh(extrudeGeo, wireMat);
      bar1Wire.rotation.z = Math.PI / 4;
      bar1Wire.scale.setScalar(1.02);

      const bar2 = new THREE.Mesh(extrudeGeo, metalMat);
      bar2.rotation.z = -Math.PI / 4;
      const bar2Wire = new THREE.Mesh(extrudeGeo, wireMat);
      bar2Wire.rotation.z = -Math.PI / 4;
      bar2Wire.scale.setScalar(1.02);

      // Subtle copper core at center of X
      const coreGeo = new THREE.OctahedronGeometry(0.38, 0);
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0xd46b2c,
        emissive: 0xd46b2c,
        emissiveIntensity: 1.1,
        metalness: 0.4,
        roughness: 0.2,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);

      xGroup.add(bar1, bar1Wire, bar2, bar2Wire, coreMesh);

      // 3 Orbiting 3D Torus Rings
      const ring1 = new THREE.Mesh(
        new THREE.TorusGeometry(2.15, 0.018, 16, 100),
        new THREE.MeshBasicMaterial({ color: 0xd98a54, transparent: true, opacity: 0.48 })
      );
      ring1.rotation.x = Math.PI / 3;

      const ring2 = new THREE.Mesh(
        new THREE.TorusGeometry(2.45, 0.014, 16, 100),
        new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.42 })
      );
      ring2.rotation.y = Math.PI / 3;

      const ring3 = new THREE.Mesh(
        new THREE.TorusGeometry(2.75, 0.01, 16, 100),
        new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.26 })
      );
      ring3.rotation.x = -Math.PI / 4;
      ring3.rotation.y = Math.PI / 5;

      scene.add(ring1, ring2, ring3);

      // Outer 3D Geodesic Wireframe Shell
      const shell = new THREE.Mesh(
        new THREE.IcosahedronGeometry(3.2, 1),
        new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.06 })
      );
      scene.add(shell);

      // 200 Orbiting 3D Particles
      const pCount = 200;
      const pPos = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i++) {
        const r = 2.6 + Math.random() * 3.8;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        pPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        pPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        pPos[i * 3 + 2] = r * Math.cos(phi);
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      const pMat = new THREE.PointsMaterial({ color: 0xd98a54, size: 0.038, transparent: true, opacity: 0.5 });
      const points = new THREE.Points(pGeo, pMat);
      scene.add(points);

      let mx = 0;
      let my = 0;
      const onMove = (e: MouseEvent) => {
        mx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 0.8;
        my = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 0.6;
      };
      window.addEventListener('mousemove', onMove);

      const onResize = () => {
        if (!renderer || !container) return;
        const nw = container.clientWidth || window.innerWidth;
        const nh = container.clientHeight || window.innerHeight;
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      };
      window.addEventListener('resize', onResize);

      let t = 0;
      const animate = () => {
        t += 0.018;
        xGroup.rotation.y = Math.sin(t * 0.7) * 0.55 + mx;
        xGroup.rotation.x = Math.cos(t * 0.5) * 0.22 + my;
        coreMesh.rotation.y = t * 1.4;
        coreMesh.rotation.x = t * 0.9;
        ring1.rotation.z = t * 0.6;
        ring2.rotation.z = -t * 0.5;
        ring2.rotation.x = Math.sin(t * 0.3) * 0.5;
        ring3.rotation.z = t * 0.35;
        shell.rotation.y = -t * 0.15;
        points.rotation.y = t * 0.12;
        renderer?.render(scene, camera);
        animId = requestAnimationFrame(animate);
      };
      animId = requestAnimationFrame(animate);

      return () => {
        cancelAnimationFrame(animId);
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('resize', onResize);
        renderer?.dispose();
        if (renderer?.domElement && container.contains(renderer.domElement)) {
          container.removeChild(renderer.domElement);
        }
      };
    } catch {
      return undefined;
    }
  }, []);

  const phaseIdx = Math.min(BOOT_PHASES.length - 1, Math.floor((pct / 100) * BOOT_PHASES.length));

  return (
    <div
      className={`fixed inset-0 z-50 bg-[#0c0e13] flex flex-col items-center justify-between py-10 px-6 transition-all duration-700 ${
        exiting ? '-translate-y-full opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
      }`}
    >
      {/* Subtle warm radial glow behind the 3D mark */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(212, 107, 44, 0.14) 0%, rgba(12, 14, 19, 0.94) 68%)',
        }}
      />

      {/* Top Tag */}
      <div className="relative z-10 flex items-center gap-2.5 text-xs font-medium text-slate-400">
        <span>Smart India Hackathon 2026</span>
        <span className="text-slate-600">·</span>
        <span className="font-mono text-slate-300">SIH26151</span>
      </div>

      {/* Center 3D Extruded X Canvas */}
      <div ref={mountRef} className="relative z-10 w-full flex-1 min-h-[320px] max-h-[480px]" />

      {/* Bottom Counter & Enter Button */}
      <div className="relative z-10 flex flex-col items-center gap-4 text-center">
        <div className="flex items-center gap-4">
          <span className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-100 tabular-nums">
            {String(pct).padStart(2, '0')}
            <span className="text-[#e07a3f] text-xl ml-0.5 font-medium">%</span>
          </span>
          <div className="text-left">
            <div className="font-display text-lg font-bold tracking-tight text-slate-100">
              TraceX
            </div>
            <div className="text-xs text-slate-400">
              {BOOT_PHASES[phaseIdx]}
            </div>
          </div>
        </div>

        <button
          onClick={dismiss}
          className="mt-1 px-5 py-2 rounded-lg border border-white/15 bg-white/[0.04] hover:border-[#e07a3f]/60 hover:bg-[#e07a3f]/10 text-xs font-medium text-slate-200 hover:text-white inline-flex items-center gap-2 transition cursor-pointer"
        >
          Enter Workbench <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
