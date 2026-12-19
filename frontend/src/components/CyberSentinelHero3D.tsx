import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowRight, Globe, Search, ShieldCheck } from 'lucide-react';

const MODES = [
  {
    tag: 'Infrastructure & Hidden Services',
    headline: 'Unmask actors across Tor and clearnet.',
    copy: 'Passive HTTP header inspection, X.509 certificate SAN mapping, RDAP ASN resolution, ct.sh subdomains, and Shodan favicon MurmurHash3.',
    statLabel: 'FORENSIC ENGINES',
    statSuffix: 'LIVE',
  },
  {
    tag: 'ML Stylometry & Timezone Cadence',
    headline: 'Fingerprint habits that survive OPSEC resets.',
    copy: 'Character/word n-gram TF-IDF ensembles, Burrows Delta across 48 function words, and 24-hour circadian sleep-trough timezone inference.',
    statLabel: 'ATTRIBUTION AXES',
    statSuffix: 'FUSED',
  },
  {
    tag: 'Blockchain, PGP & Artifact Forensics',
    headline: 'Trace every wallet, key, and leaked file.',
    copy: 'Pure-Python Base58Check, Bech32m, Keccak-256 EIP-55 checksums, Mempool.space co-spend clustering, RFC-4880 PGP, EXIF GPS, and LSB stego.',
    statLabel: 'CHAIN & CRYPTO',
    statSuffix: 'VERIFIED',
  },
  {
    tag: 'Isolated Multi-Tenant Graph',
    headline: 'Your investigations stay on your device.',
    copy: 'Zero-login private workspace scoping isolates searches, custom threat profiles, and NetworkX PageRank entity graphs per browser.',
    statLabel: 'DEVICE PRIVACY',
    statSuffix: 'SCOPED',
  },
];

export const CyberSentinelHero3D: React.FC<{
  engineCount: number;
  nodeCount: number;
  edgeCount: number;
  actorCount: number;
  caseCount: number;
  avgScore: string;
  onQuickInvestigate: (input: string) => void;
  onOpenLabs: () => void;
  onOpenGraph: () => void;
  running: boolean;
}> = ({
  engineCount,
  nodeCount,
  edgeCount,
  actorCount,
  caseCount,
  avgScore,
  onQuickInvestigate,
  onOpenLabs,
  onOpenGraph,
  running,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [modeIdx, setModeIdx] = useState(0);
  const [probeInput, setProbeInput] = useState('');

  useEffect(() => {
    const timer = setInterval(() => {
      setModeIdx((m) => (m + 1) % MODES.length);
    }, 6500);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let animId = 0;

    try {
      const w = container.clientWidth || 540;
      const h = container.clientHeight || 420;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 100);
      camera.position.set(0, 0.2, 7.2);

      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      container.appendChild(renderer.domElement);

      // Cool studio lighting: brushed platinum + subtle glacier ice rim (zero yellow)
      scene.add(new THREE.AmbientLight(0xd4d4d8, 0.65));
      const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
      keyLight.position.set(4, 5, 5);
      scene.add(keyLight);

      const iceRim = new THREE.PointLight(0x7dd3fc, 11, 22);
      iceRim.position.set(-4.5, -2.5, 3);
      scene.add(iceRim);

      const backRim = new THREE.PointLight(0x34d399, 6, 18);
      backRim.position.set(3.5, -3, -3.5);
      scene.add(backRim);

      const root = new THREE.Group();
      scene.add(root);

      // Inner Onion-Layer Attribution Core (faceted obsidian crystal + platinum cage)
      const innerCrystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.92, 1),
        new THREE.MeshStandardMaterial({
          color: 0x181a20,
          metalness: 0.9,
          roughness: 0.18,
          flatShading: true,
        })
      );
      const innerWire = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.98, 1),
        new THREE.MeshBasicMaterial({
          color: 0x7dd3fc,
          wireframe: true,
          transparent: true,
          opacity: 0.34,
        })
      );
      const heartPulse = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.36, 0),
        new THREE.MeshStandardMaterial({
          color: 0xf4f2ed,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.55,
          metalness: 0.5,
          roughness: 0.2,
        })
      );
      root.add(innerCrystal, innerWire, heartPulse);

      // Three orthogonal forensic gimbal rings (Web/TLS, Stylometry/Time, Crypto/PGP)
      const makeRing = (radius: number, tube: number, color: number, opacity: number) =>
        new THREE.Mesh(
          new THREE.TorusGeometry(radius, tube, 16, 120),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity })
        );

      const ringWeb = makeRing(1.62, 0.016, 0xf4f2ed, 0.52);
      ringWeb.rotation.x = Math.PI / 3.1;

      const ringML = makeRing(1.98, 0.013, 0x7dd3fc, 0.42);
      ringML.rotation.y = Math.PI / 3.4;

      const ringCrypto = makeRing(2.34, 0.01, 0xa1a1aa, 0.32);
      ringCrypto.rotation.x = -Math.PI / 4.2;
      ringCrypto.rotation.y = Math.PI / 5.5;

      root.add(ringWeb, ringML, ringCrypto);

      // 6 Orbiting Satellite Indicator Nodes anchored to the outer shell
      const satNodes: THREE.Mesh[] = [];
      const satAngles = [0, 1.05, 2.1, 3.14, 4.18, 5.23];
      satAngles.forEach((ang, i) => {
        const node = new THREE.Mesh(
          new THREE.SphereGeometry(0.068, 12, 12),
          new THREE.MeshStandardMaterial({
            color: i % 2 === 0 ? 0xf4f2ed : 0x7dd3fc,
            emissive: i % 2 === 0 ? 0xffffff : 0x38bdf8,
            emissiveIntensity: 0.5,
          })
        );
        const r = 1.98;
        node.position.set(
          Math.cos(ang) * r,
          Math.sin(ang) * r * 0.55,
          Math.sin(ang * 1.5) * 0.85
        );
        root.add(node);
        satNodes.push(node);
      });

      // Outer faint geodesic containment sphere + signal lattice
      const outerGeo = new THREE.Mesh(
        new THREE.IcosahedronGeometry(2.65, 2),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          wireframe: true,
          transparent: true,
          opacity: 0.045,
        })
      );
      root.add(outerGeo);

      // Signal point cloud drifting gently around the core
      const pCount = 150;
      const pPos = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i++) {
        const rad = 2.1 + Math.random() * 2.2;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        pPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
        pPos[i * 3 + 1] = rad * Math.sin(phi) * Math.sin(theta);
        pPos[i * 3 + 2] = rad * Math.cos(phi);
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      const cloud = new THREE.Points(
        pGeo,
        new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.032, transparent: true, opacity: 0.45 })
      );
      root.add(cloud);

      let mx = 0.12;
      let my = -0.06;
      const onPointerMove = (e: MouseEvent) => {
        const rect = container.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
        const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
        mx = Math.max(-0.55, Math.min(0.55, nx * 0.9));
        my = Math.max(-0.45, Math.min(0.45, ny * 0.65));
      };
      window.addEventListener('mousemove', onPointerMove);

      const onResize = () => {
        if (!renderer || !container) return;
        const nw = container.clientWidth || 540;
        const nh = container.clientHeight || 420;
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      };
      window.addEventListener('resize', onResize);

      let t = 0;
      const animate = () => {
        t += 0.008;
        root.rotation.y += (mx - root.rotation.y) * 0.05;
        root.rotation.x += (my - root.rotation.x) * 0.05;

        innerCrystal.rotation.y = t * 0.55;
        innerWire.rotation.y = -t * 0.38;
        heartPulse.rotation.x = t * 0.9;
        heartPulse.rotation.y = t * 1.1;

        ringWeb.rotation.z = t * 0.45;
        ringML.rotation.z = -t * 0.35;
        ringCrypto.rotation.y = t * 0.28;
        outerGeo.rotation.y = -t * 0.12;
        cloud.rotation.y = t * 0.09;

        satNodes.forEach((n, idx) => {
          const ang = satAngles[idx] + t * (0.28 + idx * 0.04);
          const r = 1.98;
          n.position.set(
            Math.cos(ang) * r,
            Math.sin(ang) * r * 0.52,
            Math.sin(ang * 1.5) * 0.88
          );
        });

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

  const mode = MODES[modeIdx];

  const submitQuick = (e: React.FormEvent) => {
    e.preventDefault();
    if (!probeInput.trim() || running) return;
    onQuickInvestigate(probeInput.trim());
  };

  return (
    <section
      className="relative rounded-[26px] overflow-hidden border border-white/[0.09] bg-[#131418] p-6 sm:p-9"
      style={{
        backgroundImage:
          'radial-gradient(ellipse at 76% 44%, rgba(125, 211, 252, 0.09) 0%, rgba(255, 255, 255, 0.03) 34%, rgba(15, 16, 20, 0.96) 76%)',
      }}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left: Editorial Copy, Quick Probe & Live Controls */}
        <div className="lg:col-span-7 space-y-6 relative z-10">
          <div className="inline-flex items-center gap-2.5 text-xs text-white/60">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span className="font-medium text-white/80">{mode.tag}</span>
            <span className="text-white/25">·</span>
            <span className="font-mono text-[11px] text-white/45">SIH26151</span>
          </div>

          <div className="space-y-3">
            <h1 className="font-display text-3xl sm:text-[42px] font-normal text-[#f4f2ed] leading-[1.08] tracking-[-0.035em]">
              {mode.headline}
            </h1>
            <p className="text-sm sm:text-[15px] text-white/60 leading-relaxed max-w-xl">
              {mode.copy}
            </p>
          </div>

          {/* Built-in Instant Probe Input (Original TraceX feature) */}
          <form onSubmit={submitQuick} className="max-w-xl">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-1.5 rounded-2xl sm:rounded-full bg-[#0c0d10] border border-white/[0.11] focus-within:border-white/35 transition">
              <div className="flex items-center gap-2.5 pl-3.5 flex-1">
                <Search className="w-4 h-4 text-white/40 shrink-0" />
                <input
                  value={probeInput}
                  onChange={(e) => setProbeInput(e.target.value)}
                  placeholder="Quick trace: URL, .onion, wallet, or alias"
                  className="w-full bg-transparent py-2 text-xs sm:text-sm font-mono text-[#f4f2ed] placeholder:text-white/30 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={running || !probeInput.trim()}
                className="mono-pill-btn px-5 py-2.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 shrink-0"
              >
                <span>Quick Trace</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>

          {/* Bottom Bar: Segmented Pillar Controls + Quick Jump Actions */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex items-center gap-2">
              {MODES.map((m, idx) => (
                <button
                  key={m.tag}
                  type="button"
                  onClick={() => setModeIdx(idx)}
                  aria-label={m.tag}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    modeIdx === idx ? 'w-7 bg-[#f4f2ed]' : 'w-2 bg-white/25 hover:bg-white/55'
                  }`}
                />
              ))}
              <span className="ml-2 text-xs text-white/50">
                0{modeIdx + 1} / 04
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={onOpenGraph}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/12 text-white/75 hover:text-white hover:border-white/30 transition cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 text-sky-300" />
                Explore {nodeCount} Graph Nodes
              </button>
              <button
                type="button"
                onClick={onOpenLabs}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/12 text-white/75 hover:text-white hover:border-white/30 transition cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                Computer Vision Lab
              </button>
            </div>
          </div>
        </div>

        {/* Right: Interactive 3D Forensic Gyroscope & Metrics Overlay */}
        <div className="lg:col-span-5 relative h-[300px] sm:h-[360px] flex items-center justify-center">
          <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

          {/* Clean architectural readout at bottom-right of 3D stage */}
          <div className="pointer-events-none absolute bottom-1 right-1 text-right">
            <div className="font-mono text-[10px] tracking-[0.18em] text-white/45 uppercase">
              {mode.statLabel}
            </div>
            <div className="font-display text-3xl font-light text-[#f4f2ed] tabular-nums">
              {modeIdx === 0
                ? `${engineCount}/${engineCount}`
                : modeIdx === 1
                ? avgScore === '—'
                  ? '6'
                  : `${avgScore}%`
                : modeIdx === 2
                ? actorCount
                : caseCount}
              <span className="font-mono text-xs text-sky-300/90 ml-1.5 font-normal">
                {modeIdx === 1 && avgScore !== '—' ? 'AVG' : mode.statSuffix}
              </span>
            </div>
            <div className="font-mono text-[11px] text-white/40 mt-0.5">
              {actorCount} Actors · {nodeCount}N / {edgeCount}E
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
