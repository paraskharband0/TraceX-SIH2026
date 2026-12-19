import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Real GPU-accelerated Three.js WebGL background stage:
 * - Perspective cyber grid floor
 * - Rotating 3D Threat-Network geodesic globe + orbital rings
 * - Floating 3D polyhedral monoliths & drifting cyber particles
 */
export const StageCanvas: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let animId = 0;

    try {
      const w = window.innerWidth;
      const h = window.innerHeight;

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x101012, 0.085);

      const camera = new THREE.PerspectiveCamera(48, w / h, 0.1, 100);
      camera.position.set(0, 1.2, 10.5);

      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      container.appendChild(renderer.domElement);

      // Quiet monochrome ambient depth dots only (keeps focus cleanly on hero sculpture & cards)
      const grid = new THREE.GridHelper(32, 24, 0x27272a, 0x18181b);
      grid.position.y = -3.4;
      (grid.material as THREE.Material).transparent = true;
      (grid.material as THREE.Material).opacity = 0.12;
      scene.add(grid);

      const globeGroup = new THREE.Group();
      globeGroup.position.set(4.8, 0.8, -3.5);
      scene.add(globeGroup);

      const geoShell = new THREE.IcosahedronGeometry(2.1, 2);
      const wireGlobe = new THREE.Mesh(
        geoShell,
        new THREE.MeshBasicMaterial({
          color: 0x52525b,
          wireframe: true,
          transparent: true,
          opacity: 0.06,
        })
      );
      globeGroup.add(wireGlobe);

      const innerCore = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.0, 1),
        new THREE.MeshBasicMaterial({
          color: 0xa1a1aa,
          wireframe: true,
          transparent: true,
          opacity: 0.05,
        })
      );
      globeGroup.add(innerCore);

      const orbit1 = new THREE.Mesh(
        new THREE.TorusGeometry(2.8, 0.01, 10, 96),
        new THREE.MeshBasicMaterial({ color: 0x52525b, transparent: true, opacity: 0.08 })
      );
      orbit1.rotation.x = Math.PI / 2.6;
      globeGroup.add(orbit1);

      const orbit2 = new THREE.Mesh(
        new THREE.TorusGeometry(3.2, 0.008, 10, 96),
        new THREE.MeshBasicMaterial({ color: 0x71717a, transparent: true, opacity: 0.06 })
      );
      orbit2.rotation.y = Math.PI / 3;
      globeGroup.add(orbit2);

      const floaters: THREE.Mesh[] = [];

      const pCount = 90;
      const pArr = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i++) {
        pArr[i * 3] = (Math.random() - 0.5) * 22;
        pArr[i * 3 + 1] = (Math.random() - 0.5) * 12;
        pArr[i * 3 + 2] = (Math.random() - 0.5) * 12 - 2;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
      const particles = new THREE.Points(
        pGeo,
        new THREE.PointsMaterial({
          color: 0xa1a1aa,
          size: 0.03,
          transparent: true,
          opacity: 0.18,
        })
      );
      scene.add(particles);

      let mouseX = 0;
      let mouseY = 0;
      const onMove = (e: MouseEvent) => {
        mouseX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
        mouseY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      };
      window.addEventListener('mousemove', onMove);

      const onResize = () => {
        if (!renderer) return;
        const nw = window.innerWidth;
        const nh = window.innerHeight;
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      };
      window.addEventListener('resize', onResize);

      let t = 0;
      const animate = () => {
        t += 0.005;
        wireGlobe.rotation.y = t * 0.55;
        wireGlobe.rotation.x = Math.sin(t * 0.35) * 0.25;
        innerCore.rotation.y = -t * 0.9;
        orbit1.rotation.z = t * 0.45;
        orbit2.rotation.z = -t * 0.35;

        floaters.forEach((m, idx) => {
          m.rotation.x = t * (0.7 + idx * 0.15);
          m.rotation.y = t * (0.5 + idx * 0.12);
        });

        particles.rotation.y = t * 0.08;
        camera.position.x += (mouseX * 0.65 - camera.position.x) * 0.04;
        camera.position.y += (1.4 - mouseY * 0.45 - camera.position.y) * 0.04;
        camera.lookAt(0, 0, -1);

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

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      <div className="absolute inset-0 hud-dot-matrix opacity-55" />
      <div ref={containerRef} className="w-full h-full" />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 75% 30%, rgba(255,72,0,0.09) 0%, rgba(5,6,10,0.72) 55%, rgba(5,6,10,0.92) 100%)',
        }}
      />
    </div>
  );
};
