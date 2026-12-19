import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const SCENES = [
  {
    code: '01',
    title: 'Tracks every digital footprint.',
    subtitle: 'Twelve-axis forensic fusion across clearnet mirrors, hidden services, crypto, and stylometry.',
    label: 'Radial Array',
    metricLabel: 'ENGINES ACTIVE',
    metricVal: '7',
    metricUnit: '/7',
  },
  {
    code: '02',
    title: 'Follows signals in real time.',
    subtitle: 'Passive HTTP, X.509 TLS SANs, RDAP ASN, and Shodan favicon hashing without leaving traces.',
    label: 'Signal Tracking',
    metricLabel: 'CONFIDENCE FUSION',
    metricVal: '94',
    metricUnit: '%',
  },
  {
    code: '03',
    title: 'Built for deep attribution.',
    subtitle: 'Burrows Delta authorship profiling paired with circadian sleep-trough timezone correlation.',
    label: 'Authorship Core',
    metricLabel: 'MODALITIES',
    metricVal: '06',
    metricUnit: 'AXES',
  },
  {
    code: '04',
    title: 'Isolated to your device.',
    subtitle: 'Every case dossier, custom actor, and NetworkX graph stays scoped privately to your browser.',
    label: 'Private Session',
    metricLabel: 'ISOLATION',
    metricUnit: '%',
    metricVal: '100',
  },
];

export const RadialArrayHero3D: React.FC<{
  engineCount: number;
  nodeCount: number;
  actorCount: number;
  avgScore: string;
}> = ({ engineCount, nodeCount, actorCount, avgScore }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [tiltDeg, setTiltDeg] = useState('48.6');

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let animId = 0;

    try {
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 440;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 100);
      camera.position.set(0, 0.45, 7.6);

      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      container.appendChild(renderer.domElement);

      // Monochrome architectural studio lighting (zero yellow)
      scene.add(new THREE.AmbientLight(0xd4d4d8, 0.55));
      const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
      keyLight.position.set(3.5, 4.5, 5);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x94a3b8, 1.4);
      rimLight.position.set(-4, -2, -3);
      scene.add(rimLight);

      const fillLight = new THREE.PointLight(0xe2e8f0, 8, 18);
      fillLight.position.set(0, -1.8, 3.2);
      scene.add(fillLight);

      // Ground architectural circular plinth (SUN-inspired stone base)
      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(1.45, 1.62, 0.22, 64),
        new THREE.MeshStandardMaterial({
          color: 0x2a2a2e,
          roughness: 0.72,
          metalness: 0.18,
        })
      );
      plinth.position.set(0, -2.18, 0);
      scene.add(plinth);

      const plinthRing = new THREE.Mesh(
        new THREE.RingGeometry(1.66, 1.69, 64),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
        })
      );
      plinthRing.rotation.x = -Math.PI / 2;
      plinthRing.position.set(0, -2.07, 0);
      scene.add(plinthRing);

      // Brushed gunmetal pedestal mast
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.24, 1.35, 32),
        new THREE.MeshStandardMaterial({
          color: 0x1e1e22,
          metalness: 0.78,
          roughness: 0.34,
        })
      );
      mast.position.set(0, -1.42, 0);
      scene.add(mast);

      // Two-axis gimbal head holding the 12-petal radial array
      const gimbalHead = new THREE.Group();
      gimbalHead.position.set(0, -0.15, 0);
      scene.add(gimbalHead);

      // Central titanium hub
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.44, 0.28, 32),
        new THREE.MeshStandardMaterial({
          color: 0x3f3f46,
          metalness: 0.88,
          roughness: 0.24,
        })
      );
      hub.rotation.x = Math.PI / 2;
      gimbalHead.add(hub);

      const hubCap = new THREE.Mesh(
        new THREE.TorusGeometry(0.3, 0.032, 16, 48),
        new THREE.MeshStandardMaterial({
          color: 0xe4e4e7,
          metalness: 0.9,
          roughness: 0.2,
        })
      );
      hubCap.position.z = 0.15;
      gimbalHead.add(hubCap);

      // 12 radial dark-anodized fanned blades / petals with crisp edge hairlines
      const petalCount = 12;
      const petalShape = new THREE.Shape();
      petalShape.moveTo(-0.1, 0.34);
      petalShape.lineTo(0.1, 0.34);
      petalShape.lineTo(0.39, 1.82);
      petalShape.quadraticCurveTo(0, 1.98, -0.39, 1.82);
      petalShape.closePath();

      const petalGeo = new THREE.ExtrudeGeometry(petalShape, {
        depth: 0.035,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.012,
        bevelThickness: 0.012,
      });

      const petalMat = new THREE.MeshStandardMaterial({
        color: 0x16171a,
        metalness: 0.65,
        roughness: 0.32,
      });
      const edgeMat = new THREE.LineBasicMaterial({
        color: 0x71717a,
        transparent: true,
        opacity: 0.55,
      });
      const petalEdgesGeo = new THREE.EdgesGeometry(petalGeo, 22);

      const petals: THREE.Group[] = [];
      for (let i = 0; i < petalCount; i++) {
        const angle = (i / petalCount) * Math.PI * 2;
        const pWrap = new THREE.Group();
        pWrap.rotation.z = angle;

        const mesh = new THREE.Mesh(petalGeo, petalMat);
        // Subtle terraced depth stagger around the ring (just like the physical array)
        mesh.position.z = (i % 2 === 0 ? 0.025 : -0.025);
        mesh.rotation.x = i % 2 === 0 ? -0.03 : 0.03;

        const edges = new THREE.LineSegments(petalEdgesGeo, edgeMat);
        edges.position.copy(mesh.position);
        edges.rotation.copy(mesh.rotation);

        // Photovoltaic-like vertical rib lines inside each blade
        const rib = new THREE.Mesh(
          new THREE.BoxGeometry(0.012, 1.32, 0.048),
          new THREE.MeshStandardMaterial({ color: 0x2e3038, metalness: 0.8, roughness: 0.3 })
        );
        rib.position.set(0, 1.08, mesh.position.z + 0.01);

        pWrap.add(mesh, edges, rib);
        gimbalHead.add(pWrap);
        petals.push(pWrap);
      }

      // Faint outer orbital calibration arc
      const outerArc = new THREE.Mesh(
        new THREE.TorusGeometry(2.35, 0.008, 10, 120),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1 })
      );
      gimbalHead.add(outerArc);

      // Cursor tracking state
      let targetRotX = -0.22;
      let targetRotY = 0.28;
      const onPointerMove = (e: MouseEvent) => {
        const rect = container.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
        const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
        targetRotY = Math.max(-0.75, Math.min(0.75, nx * 0.65));
        targetRotX = Math.max(-0.55, Math.min(0.45, ny * 0.45 - 0.14));
      };
      window.addEventListener('mousemove', onPointerMove);

      const onResize = () => {
        if (!renderer || !container) return;
        const nw = container.clientWidth || 960;
        const nh = container.clientHeight || 440;
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      };
      window.addEventListener('resize', onResize);

      let frame = 0;
      const animate = () => {
        frame += 1;
        gimbalHead.rotation.y += (targetRotY - gimbalHead.rotation.y) * 0.065;
        gimbalHead.rotation.x += (targetRotX - gimbalHead.rotation.x) * 0.065;

        // Subtle continuous breathing rotation of outer ring and blades
        outerArc.rotation.z = frame * 0.0012;
        petals.forEach((p, idx) => {
          const baseZ = (idx / petalCount) * Math.PI * 2;
          p.rotation.z = baseZ + Math.sin(frame * 0.008) * 0.015;
        });

        if (frame % 8 === 0) {
          const deg = Math.sqrt(
            gimbalHead.rotation.x * gimbalHead.rotation.x +
              gimbalHead.rotation.y * gimbalHead.rotation.y
          ) * (180 / Math.PI) + 28;
          setTiltDeg(deg.toFixed(1));
        }

        renderer?.render(scene, camera);
        animId = requestAnimationFrame(animate);
      };
      animId = requestAnimationFrame(animate);

      return () => {
        cancelAnimationFrame(animId);
        window.removeEventListener('mousemove', onPointerMove);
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

  const current = SCENES[sceneIdx];

  return (
    <section
      className="relative w-full h-[430px] sm:h-[470px] rounded-[24px] overflow-hidden border border-white/[0.09] bg-[#141416]"
      style={{
        backgroundImage:
          'radial-gradient(circle at 52% 38%, rgba(255,255,255,0.06) 0%, rgba(24,24,27,0.45) 45%, rgba(14,14,16,0.96) 100%)',
      }}
    >
      {/* Subtle 4-corner `+` registration marks matching architectural hardware layout */}
      <span className="pointer-events-none absolute top-4 left-5 text-white/30 font-mono text-xs select-none">+</span>
      <span className="pointer-events-none absolute top-4 right-5 text-white/30 font-mono text-xs select-none">+</span>
      <span className="pointer-events-none absolute bottom-4 left-5 text-white/30 font-mono text-xs select-none">+</span>
      <span className="pointer-events-none absolute bottom-4 right-5 text-white/30 font-mono text-xs select-none">+</span>

      {/* Interactive Cursor-Tracking 3D Radial Sculpture */}
      <div ref={mountRef} className="absolute inset-0 cursor-crosshair" />

      {/* Center floating vertical leader-line telemetry (SUN-inspired) */}
      <div className="pointer-events-none hidden sm:flex flex-col items-start absolute top-[18%] left-[53%] z-10">
        <div className="font-mono text-[11px] text-[#f4f2ed] tracking-tight leading-tight">
          {tiltDeg}° <span className="text-white/55">Tilt</span>
        </div>
        <div className="font-mono text-[10px] text-white/50">Target: threat cursor</div>
        <div className="w-px h-14 bg-gradient-to-b from-white/55 to-transparent ml-2 mt-1" />
      </div>

      {/* Bottom-Left Headline & Segmented Scene Indicator */}
      <div className="absolute bottom-6 left-7 sm:bottom-8 sm:left-9 z-10 max-w-md pointer-events-auto">
        <h1 className="font-display text-2xl sm:text-[34px] font-normal text-[#f4f2ed] leading-[1.12] tracking-[-0.03em]">
          {current.title}
        </h1>
        <p className="mt-1.5 text-xs sm:text-[13px] text-white/55 leading-relaxed max-w-sm">
          {current.subtitle}
        </p>

        {/* Segmented pill-and-dot selector */}
        <div className="mt-4 flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            {SCENES.map((sc, i) => (
              <button
                key={sc.code}
                type="button"
                onClick={() => setSceneIdx(i)}
                aria-label={`Scene ${sc.code}: ${sc.label}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  sceneIdx === i ? 'w-6 bg-[#f4f2ed]' : 'w-1.5 bg-white/30 hover:bg-white/60'
                }`}
              />
            ))}
          </div>
          <span className="font-mono text-[11px] text-white/60">
            {current.code} · {current.label}
          </span>
        </div>
      </div>

      {/* Bottom-Right Large Editorial Telemetry Readout */}
      <div className="hidden md:flex flex-col items-end absolute bottom-8 right-9 z-10 text-right pointer-events-none">
        <div className="font-mono text-[10px] tracking-[0.2em] uppercase text-white/45">
          {sceneIdx === 1 && avgScore !== '—' ? 'AVG ATTRIBUTION' : current.metricLabel}
        </div>
        <div className="font-display text-4xl font-light tracking-tight text-[#f4f2ed] mt-0.5 tabular-nums">
          {sceneIdx === 0
            ? engineCount
            : sceneIdx === 1 && avgScore !== '—'
            ? avgScore
            : current.metricVal}
          <span className="text-white/55 text-xl ml-1 font-normal">
            {sceneIdx === 1 && avgScore !== '—' ? '%' : current.metricUnit}
          </span>
        </div>
        <div className="mt-2 font-mono text-[11px] text-white/45">
          {actorCount} Actors · {nodeCount} Graph Nodes · Move cursor to steer array
        </div>
      </div>
    </section>
  );
};
