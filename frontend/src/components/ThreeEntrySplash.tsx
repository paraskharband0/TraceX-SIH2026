import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowRight } from 'lucide-react';

const BOOT_PHASES = [
  'Decrypting network & Tor inspection channels',
  'Calibrating TF-IDF & Burrows Delta authorship models',
  'Arming Keccak-256 & blockchain co-spend clustering',
  'Hydrating multi-hop entity attribution graph',
  'TraceX forensic workbench ready',
];

export const ThreeEntrySplash: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [pct, setPct] = useState(0);
  const [exiting, setExiting] = useState(false);

  const dismiss = () => {
    if (exiting) return;
    setExiting(true);
    setTimeout(onDone, 620);
  };

  useEffect(() => {
    const start = performance.now();
    const duration = 2600;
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
          setTimeout(onDone, 620);
        }, 450);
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
      const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
      camera.position.set(0, 0.15, 7.4);

      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      container.appendChild(renderer.domElement);

      // Studio lighting: crisp platinum key + glacier ice rim + emerald depth bounce (zero yellow)
      scene.add(new THREE.AmbientLight(0xd4d4d8, 0.55));
      const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
      keyLight.position.set(4, 5, 5);
      scene.add(keyLight);

      const iceLight = new THREE.PointLight(0x7dd3fc, 16, 26);
      iceLight.position.set(-4, 2.5, 4);
      scene.add(iceLight);

      const mintLight = new THREE.PointLight(0x34d399, 9, 22);
      mintLight.position.set(3.5, -3, -2.5);
      scene.add(mintLight);

      const masterGroup = new THREE.Group();
      scene.add(masterGroup);

      // 4 Sculpted Chamfered Architectural Wings converging around central crystal nexus
      // Each wing tapers cleanly toward the center so the core breathes instead of overlapping bluntly
      const wingShape = new THREE.Shape();
      wingShape.moveTo(-0.14, 0.36);
      wingShape.lineTo(0.14, 0.36);
      wingShape.lineTo(0.42, 1.88);
      wingShape.lineTo(0.16, 2.08);
      wingShape.lineTo(-0.16, 2.08);
      wingShape.lineTo(-0.42, 1.88);
      wingShape.closePath();

      const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.22,
        bevelEnabled: true,
        bevelSegments: 3,
        steps: 1,
        bevelSize: 0.045,
        bevelThickness: 0.045,
      });
      wingGeo.translate(0, 0, -0.11);

      const wingEdgesGeo = new THREE.EdgesGeometry(wingGeo, 20);
      const wingMat = new THREE.MeshStandardMaterial({
        color: 0x16181f,
        metalness: 0.88,
        roughness: 0.2,
      });
      const wingEdgeMat = new THREE.LineBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.65,
      });

      const wingAngles = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
      const wings: Array<{ group: THREE.Group; dirX: number; dirY: number; startZ: number; baseAngle: number }> = [];

      wingAngles.forEach((ang, idx) => {
        const g = new THREE.Group();
        const mesh = new THREE.Mesh(wingGeo, wingMat);
        const edges = new THREE.LineSegments(wingEdgesGeo, wingEdgeMat);

        // Recessed specular spine rib along each wing
        const spine = new THREE.Mesh(
          new THREE.BoxGeometry(0.032, 1.38, 0.27),
          new THREE.MeshStandardMaterial({
            color: 0xf4f2ed,
            metalness: 0.9,
            roughness: 0.15,
            emissive: 0x38bdf8,
            emissiveIntensity: 0.2,
          })
        );
        spine.position.set(0, 1.18, 0);

        g.add(mesh, edges, spine);
        g.rotation.z = ang;
        masterGroup.add(g);

        const dirX = -Math.sin(ang);
        const dirY = Math.cos(ang);
        wings.push({
          group: g,
          dirX,
          dirY,
          startZ: (idx % 2 === 0 ? 1 : -1) * 2.4,
          baseAngle: ang,
        });
      });

      // Central Multi-Layered Attribution Crystal Nexus
      const crystalShell = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.46, 0),
        new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          metalness: 0.9,
          roughness: 0.12,
          transparent: true,
          opacity: 0.85,
          flatShading: true,
        })
      );
      const crystalWire = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.52, 0),
        new THREE.MeshBasicMaterial({
          color: 0xf4f2ed,
          wireframe: true,
          transparent: true,
          opacity: 0.55,
        })
      );
      const innerNucleus = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.22, 0),
        new THREE.MeshStandardMaterial({
          color: 0x7dd3fc,
          emissive: 0x38bdf8,
          emissiveIntensity: 1.4,
        })
      );
      masterGroup.add(crystalShell, crystalWire, innerNucleus);

      // Calibrated Outer Coordinate Gyroscope & 24 Degree Ticks
      const outerRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.38, 0.014, 16, 128),
        new THREE.MeshBasicMaterial({ color: 0xf4f2ed, transparent: true, opacity: 0.48 })
      );
      const midRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.68, 0.011, 16, 128),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.36 })
      );
      midRing.rotation.x = Math.PI / 3.2;

      const tiltRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.96, 0.009, 12, 128),
        new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.25 })
      );
      tiltRing.rotation.y = Math.PI / 3.4;

      const tickGroup = new THREE.Group();
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const tick = new THREE.Mesh(
          new THREE.BoxGeometry(0.015, i % 6 === 0 ? 0.16 : 0.07, 0.015),
          new THREE.MeshBasicMaterial({
            color: i % 6 === 0 ? 0x7dd3fc : 0x94a3b8,
            transparent: true,
            opacity: i % 6 === 0 ? 0.85 : 0.35,
          })
        );
        const r = 2.48;
        tick.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
        tick.rotation.z = a + Math.PI / 2;
        tickGroup.add(tick);
      }

      // 4 Telemetry Beacon Nodes on the midRing
      const beacons: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(
          new THREE.SphereGeometry(0.055, 12, 12),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x7dd3fc : 0x34d399 })
        );
        midRing.add(b);
        beacons.push(b);
      }

      masterGroup.add(outerRing, midRing, tiltRing, tickGroup);

      // Sweeping Volumetric Scan Plane
      const scanRing = new THREE.Mesh(
        new THREE.RingGeometry(1.75, 1.82, 64),
        new THREE.MeshBasicMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
        })
      );
      scanRing.rotation.x = Math.PI / 2;
      masterGroup.add(scanRing);

      // 260 Particle Field converging smoothly
      const pCount = 260;
      const pPos = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i++) {
        const rad = 2.4 + Math.random() * 4.4;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        pPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
        pPos[i * 3 + 1] = rad * Math.sin(phi) * Math.sin(theta);
        pPos[i * 3 + 2] = rad * Math.cos(phi);
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      const points = new THREE.Points(
        pGeo,
        new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.036, transparent: true, opacity: 0.5 })
      );
      scene.add(points);

      let mx = 0;
      let my = 0;
      const onMove = (e: MouseEvent) => {
        mx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 0.7;
        my = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 0.5;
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

      const animStart = performance.now();
      let t = 0;
      const animate = () => {
        t += 0.016;
        const elapsed = performance.now() - animStart;
        // Ease-out convergence over first 1.65s
        const rawProg = Math.min(1, elapsed / 1650);
        const ease = 1 - Math.pow(1 - rawProg, 3);
        const scatter = 1 - ease;

        wings.forEach((wItem, idx) => {
          wItem.group.position.x = wItem.dirX * scatter * 2.1;
          wItem.group.position.y = wItem.dirY * scatter * 2.1;
          wItem.group.position.z = wItem.startZ * scatter;
          wItem.group.rotation.z = wItem.baseAngle + scatter * (idx % 2 === 0 ? 0.55 : -0.55);
        });

        masterGroup.rotation.y += (Math.sin(t * 0.55) * 0.36 + mx - masterGroup.rotation.y) * 0.06;
        masterGroup.rotation.x += (Math.cos(t * 0.45) * 0.16 + my - masterGroup.rotation.x) * 0.06;

        crystalShell.rotation.y = t * 0.9;
        crystalShell.rotation.x = t * 0.5;
        crystalWire.rotation.y = -t * 0.6;
        innerNucleus.rotation.y = t * 1.6;

        outerRing.rotation.z = t * 0.28;
        tickGroup.rotation.z = -t * 0.22;
        midRing.rotation.z = -t * 0.42;
        tiltRing.rotation.z = t * 0.31;

        beacons.forEach((b, i) => {
          const ba = t * 0.7 + (i * Math.PI) / 2;
          b.position.set(Math.cos(ba) * 2.68, Math.sin(ba) * 2.68, 0);
        });

        scanRing.position.y = Math.sin(t * 1.7) * 1.9;
        const scanScale = 0.72 + (1 - Math.abs(scanRing.position.y) / 2.2) * 0.4;
        scanRing.scale.setScalar(scanScale);

        points.rotation.y = t * 0.08;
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
      className={`fixed inset-0 z-50 bg-[#0d0e12] flex flex-col items-center justify-between py-9 px-6 transition-all duration-700 ${
        exiting ? '-translate-y-full opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
      }`}
    >
      {/* Subtle architectural dark-slate radial glow */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(125, 211, 252, 0.09) 0%, rgba(52, 211, 153, 0.03) 32%, rgba(13, 14, 18, 0.98) 70%)',
        }}
      />

      {/* Top Brand Bar */}
      <div className="relative z-10 flex items-center gap-3 text-xs text-white/60">
        <img src="/tracex-logo.png" alt="TraceX" className="w-6 h-6 object-contain" />
        <span className="font-display font-medium text-[#f4f2ed]">TraceX</span>
        <span className="text-white/25">·</span>
        <span className="font-mono text-[11px] text-white/50">SIH 2026 · SIH26151</span>
      </div>

      {/* Center Sculptural 3D Convergence Stage */}
      <div ref={mountRef} className="relative z-10 w-full flex-1 min-h-[340px] max-h-[520px]" />

      {/* Bottom Progress Bar & Controls */}
      <div className="relative z-10 w-full max-w-md flex flex-col items-center gap-3.5 text-center">
        <div className="w-full h-[2px] rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-300 via-[#f4f2ed] to-emerald-300 transition-all duration-100"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="w-full flex items-center justify-between text-xs">
          <span className="text-white/55">{BOOT_PHASES[phaseIdx]}</span>
          <span className="font-mono text-[#f4f2ed] tabular-nums">{String(pct).padStart(2, '0')}%</span>
        </div>

        <button
          onClick={dismiss}
          className="mono-pill-btn mt-1 px-6 py-2 text-xs inline-flex items-center gap-2 cursor-pointer"
        >
          Enter Workbench <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
