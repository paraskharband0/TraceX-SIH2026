import React, { useEffect, useRef } from 'react';

interface SignalBeam {
  colIdx: number;
  y: number;
  speed: number;
  length: number;
  hue: 'ice' | 'platinum' | 'mint';
  opacity: number;
}

/**
 * Architectural Cyber-Forensics Backdrop (Canvas2D HiDPI):
 * - Crisp 1px vertical column channels with calibrated intersection cross-ticks
 * - Ambient vertical forensic signal filaments gliding along columns
 * - Smooth softbox spotlight following the cursor with cool platinum/ice luminance
 */
export const StageCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let w = window.innerWidth;
    let h = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const colSpacing = 88;
    const rowSpacing = 132;

    let beams: SignalBeam[] = [];
    const initBeams = () => {
      const colCount = Math.max(6, Math.ceil(w / colSpacing));
      beams = Array.from({ length: Math.min(18, Math.max(8, Math.floor(colCount * 0.9))) }, (_, i) => ({
        colIdx: Math.floor((i * 1.37) % colCount),
        y: Math.random() * (h + 300) - 200,
        speed: 0.38 + Math.random() * 0.72,
        length: 75 + Math.random() * 140,
        hue: i % 5 === 0 ? 'mint' : i % 2 === 0 ? 'ice' : 'platinum',
        opacity: 0.16 + Math.random() * 0.22,
      }));
    };

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      initBeams();
    };
    resize();

    let mouseX = w * 0.5;
    let mouseY = h * 0.32;
    let smoothX = mouseX;
    let smoothY = mouseY;

    const onMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('resize', resize);

    const render = () => {
      smoothX += (mouseX - smoothX) * 0.05;
      smoothY += (mouseY - smoothY) * 0.05;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Subtle architectural cursor radial luminance
      const spot = ctx.createRadialGradient(smoothX, smoothY, 10, smoothX, smoothY, 440);
      spot.addColorStop(0, 'rgba(125, 211, 252, 0.055)');
      spot.addColorStop(0.45, 'rgba(244, 242, 237, 0.022)');
      spot.addColorStop(1, 'rgba(7, 8, 11, 0)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, w, h);

      // Centered vertical structural column lines (1px crisp channels)
      const colCount = Math.ceil(w / colSpacing) + 1;
      const offsetX = (w % colSpacing) * 0.5;

      for (let c = 0; c < colCount; c++) {
        const x = Math.floor(offsetX + c * colSpacing) + 0.5;
        const distFromCenter = Math.abs(x - w * 0.5) / Math.max(1, w * 0.55);
        const colAlpha = Math.max(0.015, 0.065 * (1 - distFromCenter * 0.65));

        const lineGrad = ctx.createLinearGradient(0, 0, 0, h);
        lineGrad.addColorStop(0, 'rgba(255,255,255,0)');
        lineGrad.addColorStop(0.18, `rgba(255,255,255,${colAlpha})`);
        lineGrad.addColorStop(0.82, `rgba(255,255,255,${colAlpha * 0.85})`);
        lineGrad.addColorStop(1, 'rgba(255,255,255,0)');

        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();

        // Subtle calibrated horizontal cross-ticks along every second column
        if (c % 2 === 0) {
          ctx.strokeStyle = `rgba(186, 230, 253, ${colAlpha * 1.45})`;
          for (let ry = 90; ry < h - 60; ry += rowSpacing) {
            ctx.beginPath();
            ctx.moveTo(x - 3, ry + 0.5);
            ctx.lineTo(x + 3, ry + 0.5);
            ctx.stroke();
          }
        }
      }

      // Faint horizon baseline curves (very soft studio architectural depth)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.024)';
      ctx.lineWidth = 1;
      for (let ry = 220; ry < h; ry += rowSpacing * 2) {
        ctx.beginPath();
        ctx.moveTo(0, ry + 0.5);
        ctx.lineTo(w, ry + 0.5);
        ctx.stroke();
      }

      // Travelling cyber signal filaments down vertical column channels
      for (const b of beams) {
        b.y += b.speed;
        if (b.y - b.length > h + 40) {
          b.y = -30 - Math.random() * 140;
          b.colIdx = Math.floor(Math.random() * colCount);
        }
        const x = Math.floor(offsetX + b.colIdx * colSpacing) + 0.5;
        const rgb =
          b.hue === 'mint'
            ? '52, 211, 153'
            : b.hue === 'ice'
            ? '125, 211, 252'
            : '244, 242, 237';

        const beamGrad = ctx.createLinearGradient(x, b.y - b.length, x, b.y);
        beamGrad.addColorStop(0, `rgba(${rgb}, 0)`);
        beamGrad.addColorStop(0.75, `rgba(${rgb}, ${b.opacity * 0.65})`);
        beamGrad.addColorStop(1, `rgba(${rgb}, ${b.opacity})`);

        ctx.strokeStyle = beamGrad;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(x, b.y - b.length);
        ctx.lineTo(x, b.y);
        ctx.stroke();

        // Crisp 2px signal head glint
        ctx.fillStyle = `rgba(${rgb}, ${Math.min(0.8, b.opacity * 1.9)})`;
        ctx.fillRect(x - 1, b.y - 1.5, 2, 3);
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0"
    />
  );
};
