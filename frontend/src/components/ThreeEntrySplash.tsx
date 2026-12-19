import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowRight } from 'lucide-react';

const BOOT_PHASES = [
  '01 // MOUNTING WEB, TLS, RDAP & CT LOG ENGINES',
  '02 // WARMING SCIKIT-LEARN STYLOMETRY & BURROWS DELTA',
  '03 // VERIFYING KECCAK-256 & MEMPOOL CRYPTO ENGINE',
  '04 // HYDRATING NETWORKX KNOWLEDGE GRAPH',
  '05 // TRACEX ATTRIBUTION SUITE ONLINE',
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
      scene.add(new THREE.AmbientLight(0xffffff, 0.45));
      const keyLight = new THREE.PointLight(0xff4800, 18, 25);
      keyLight.position.set(3, 3, 4);
      scene.add(keyLight);

      const rimLight = new THREE.PointLight(0xffb347, 16, 25);
      rimLight.position.set(-3.5, -2, 3.5);
      scene.add(rimLight);

      const iceLight = new THREE.PointLight(0x7fe3ff, 12, 25);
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
        color: 0x18131d,
        metalness: 0.85,
        roughness: 0.22,
        emissive: 0x451200,
        emissiveIntensity: 0.55,
      });
      const wireMat = new THREE.MeshBasicMaterial({
        color: 0xffb347,
        wireframe: true,
        transparent: true,
        opacity: 0.32,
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

      // Glowing core nexus at center of X
      const coreGeo = new THREE.OctahedronGeometry(0.42, 0);
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0xff4800,
        emissive: 0xff4800,
        emissiveIntensity: 1.8,
        metalness: 0.3,
        roughness: 0.1,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);

      xGroup.add(bar1, bar1Wire, bar2, bar2Wire, coreMesh);

      // 3 Orbiting Gyroscopic 3D Torus Rings
      const ring1 = new THREE.Mesh(
        new THREE.TorusGeometry(2.15, 0.022, 16, 100),
        new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.7 })
      );
      ring1.rotation.x = Math.PI / 3;

      const ring2 = new THREE.Mesh(
        new THREE.TorusGeometry(2.45, 0.016, 16, 100),
        new THREE.MeshBasicMaterial({ color: 0xff4800, transparent: true, opacity: 0.55 })
      );
      ring2.rotation.y = Math.PI / 3;

      const ring3 = new THREE.Mesh(
        new THREE.TorusGeometry(2.75, 0.012, 16, 100),
        new THREE.MeshBasicMaterial({ color: 0x7fe3ff, transparent: true, opacity: 0.38 })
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
      const pMat = new THREE.PointsMaterial({ color: 0xffb347, size: 0.045, transparent: true, opacity: 0.75 });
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
      className={`fixed inset-0 z-50 bg-[#05060a] flex flex-col items-center justify-between py-10 px-6 transition-all duration-700 ${
        exiting ? '-translate-y-full opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
      }`}
    >
      {/* Warm Techkriti-inspired radial aura */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(255, 72, 0, 0.22) 0%, rgba(255, 179, 71, 0.10) 28%, rgba(5, 6, 10, 0.96) 70%)',
        }}
      />
      <div className="absolute inset-0 hud-dot-matrix opacity-60 pointer-events-none" />

      {/* Top Tag */}
      <div className="relative z-10 flex items-center gap-3 font-mono text-[11px] tracking-[0.35em] text-[#ffb347]/80 uppercase">
        <span>SMART INDIA HACKATHON 2026</span>
        <span className="text-white/25">|</span>
        <span className="text-[#7fe3ff]">SIH26151</span>
      </div>

      {/* Center 3D Extruded X Canvas */}
      <div ref={mountRef} className="relative z-10 w-full flex-1 min-h-[320px] max-h-[480px]" />

      {/* Bottom Counter & Enter Button */}
      <div className="relative z-10 flex flex-col items-center gap-4 text-center">
        <div className="flex items-baseline gap-4">
          <span className="font-display text-5xl sm:text-6xl font-extrabold tracking-tight text-[#eef3ff] tabular-nums">
            {String(pct).padStart(2, '0')}
            <span className="text-[#ff4800] text-2xl ml-1">%</span>
          </span>
          <div className="text-left">
            <div className="font-display text-lg sm:text-xl tracking-[0.28em] text-[#ffb347] amber-text-glow">
              TRACEX
            </div>
            <div className="font-mono text-[10px] tracking-[0.22em] text-white/50">
              {BOOT_PHASES[phaseIdx]}
            </div>
          </div>
        </div>

        <button
          onClick={dismiss}
          className="mt-1 px-5 py-2 rounded-full border border-white/20 bg-white/[0.04] hover:border-[#ff4800] hover:bg-[#ff4800]/15 font-mono text-[11px] tracking-[0.22em] uppercase text-white/80 hover:text-[#ffb347] inline-flex items-center gap-2 transition cursor-pointer"
        >
          ENTER WORKSPACE <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
