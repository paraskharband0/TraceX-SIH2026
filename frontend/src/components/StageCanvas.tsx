import React, { useEffect, useRef } from 'react';

/**
 * Interactive 3D-projected wireframe cyber-lattice, perspective grid floor,
 * and floating geometric embers inspired by Techkriti & 3D Verse stages.
 */
export const StageCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);
    let mouseX = 0;
    let mouseY = 0;

    const onResize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    const onMove = (e: MouseEvent) => {
      mouseX = (e.clientX / Math.max(1, w) - 0.5) * 2;
      mouseY = (e.clientY / Math.max(1, h) - 0.5) * 2;
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('mousemove', onMove);

    // Generate 3D geodesic / icosahedron-like vertices & edges
    const phi = (1 + Math.sqrt(5)) / 2;
    const rawVerts: [number, number, number][] = [
      [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
      [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
      [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
    ];
    const verts = rawVerts.map(([x, y, z]) => {
      const len = Math.hypot(x, y, z);
      return [x / len, y / len, z / len] as [number, number, number];
    });
    const edges: [number, number][] = [];
    for (let i = 0; i < verts.length; i++) {
      for (let j = i + 1; j < verts.length; j++) {
        const d = Math.hypot(
          verts[i][0] - verts[j][0],
          verts[i][1] - verts[j][1],
          verts[i][2] - verts[j][2]
        );
        if (d < 1.15) edges.push([i, j]);
      }
    }

    // Floating geometric ember/cyber particles
    const particles = Array.from({ length: 42 }, (_, idx) => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.25,
      vy: -0.18 - Math.random() * 0.35,
      size: 2 + Math.random() * 3.5,
      kind: idx % 3, // 0: vermilion square, 1: amber dot, 2: ice-cyan hollow square
      alpha: 0.22 + Math.random() * 0.45,
    }));

    let t = 0;
    const render = () => {
      t += 0.006;
      ctx.clearRect(0, 0, w, h);

      // Subtle atmospheric horizon glow (right & bottom)
      const grad1 = ctx.createRadialGradient(w * 0.82, h * 0.22, 10, w * 0.82, h * 0.22, w * 0.55);
      grad1.addColorStop(0, 'rgba(255, 72, 0, 0.14)');
      grad1.addColorStop(0.45, 'rgba(255, 179, 71, 0.06)');
      grad1.addColorStop(1, 'rgba(5, 6, 10, 0)');
      ctx.fillStyle = grad1;
      ctx.fillRect(0, 0, w, h);

      const grad2 = ctx.createRadialGradient(w * 0.18, h * 0.85, 10, w * 0.18, h * 0.85, w * 0.45);
      grad2.addColorStop(0, 'rgba(127, 227, 255, 0.08)');
      grad2.addColorStop(1, 'rgba(5, 6, 10, 0)');
      ctx.fillStyle = grad2;
      ctx.fillRect(0, 0, w, h);

      // Perspective 3D Grid Floor at bottom
      const horizonY = h * 0.68 + mouseY * 12;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 179, 71, 0.07)';
      ctx.lineWidth = 1;
      for (let i = -10; i <= 10; i++) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + i * 45 + mouseX * 18, horizonY);
        ctx.lineTo(w * 0.5 + i * 260, h);
        ctx.stroke();
      }
      for (let row = 0; row < 8; row++) {
        const frac = Math.pow(row / 7, 1.7);
        const y = horizonY + frac * (h - horizonY);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.restore();

      // Rotating 3D wireframe polyhedron in background right
      const cx = w * 0.82 - mouseX * 22;
      const cy = h * 0.34 - mouseY * 18;
      const scale = Math.min(w, h) * 0.23;
      const ry = t * 0.7 + mouseX * 0.35;
      const rx = t * 0.4 + mouseY * 0.25;

      const proj: [number, number, number][] = verts.map(([vx, vy, vz]) => {
        // Rotate Y
        const x1 = vx * Math.cos(ry) - vz * Math.sin(ry);
        const z1 = vx * Math.sin(ry) + vz * Math.cos(ry);
        // Rotate X
        const y2 = vy * Math.cos(rx) - z1 * Math.sin(rx);
        const z2 = vy * Math.sin(rx) + z1 * Math.cos(rx);
        const persp = 2.6 / (2.6 - z2);
        return [cx + x1 * scale * persp, cy + y2 * scale * persp, z2];
      });

      ctx.save();
      for (const [a, b] of edges) {
        const pa = proj[a];
        const pb = proj[b];
        const depthAlpha = Math.max(0.05, Math.min(0.28, (pa[2] + pb[2] + 2) * 0.065));
        ctx.strokeStyle = `rgba(255, 179, 71, ${depthAlpha})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(pa[0], pa[1]);
        ctx.lineTo(pb[0], pb[1]);
        ctx.stroke();
      }
      for (const p of proj) {
        ctx.fillStyle = p[2] > 0 ? 'rgba(182, 255, 61, 0.55)' : 'rgba(127, 227, 255, 0.3)';
        ctx.beginPath();
        ctx.arc(p[0], p[1], p[2] > 0 ? 2.6 : 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Drifting geometric embers
      for (const pt of particles) {
        pt.x += pt.vx;
        pt.y += pt.vy;
        if (pt.y < -12) {
          pt.y = h + 12;
          pt.x = Math.random() * w;
        }
        if (pt.x < -12) pt.x = w + 12;
        if (pt.x > w + 12) pt.x = -12;

        ctx.save();
        if (pt.kind === 0) {
          ctx.fillStyle = `rgba(255, 72, 0, ${pt.alpha})`;
          ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
        } else if (pt.kind === 1) {
          ctx.fillStyle = `rgba(255, 179, 71, ${pt.alpha * 0.85})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = `rgba(127, 227, 255, ${pt.alpha * 0.8})`;
          ctx.lineWidth = 1;
          ctx.strokeRect(pt.x, pt.y, pt.size * 1.2, pt.size * 1.2);
        }
        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', onMove);
    };
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      <div className="absolute inset-0 hud-dot-matrix opacity-70" />
      <canvas ref={canvasRef} className="w-full h-full block" />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 40%, rgba(5,6,10,0.22) 0%, rgba(5,6,10,0.82) 100%)',
        }}
      />
    </div>
  );
};
