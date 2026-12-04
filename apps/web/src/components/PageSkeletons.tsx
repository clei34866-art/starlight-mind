import { useEffect, useRef, useState } from 'react';
import type { Manifest, WorldId } from '@starlight/schema';
import { TopHudBar } from './TopHudBar';

interface ConvergingStarfieldProps {
  world: WorldId;
  targetLayout: 'hero' | 'graph' | 'subpage';
}

function ConvergingStarfield({ world, targetLayout }: ConvergingStarfieldProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showObserving, setShowObserving] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowObserving(true), 1500);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isSea = world === 'sea';
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      return { w, h };
    };

    let { w, h } = resize();
    const onResize = () => {
      ({ w, h } = resize());
    };
    window.addEventListener('resize', onResize);

    // Deterministic seeded particles converging toward layout anchors
    let seed = isSea ? 7391 : 20261204;
    const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

    const particles = Array.from({ length: 46 }, (_, i) => {
      const sx = rand() * w;
      const sy = isSea ? h * (0.55 + rand() * 0.5) : rand() * h;

      let tx = w * 0.5;
      let ty = h * 0.5;
      if (targetLayout === 'hero') {
        // Converge into left editorial headline & right distant star
        if (i < 34) {
          tx = w * 0.08 + rand() * Math.min(340, w * 0.34);
          ty = h * 0.28 + rand() * 210;
        } else {
          tx = w * (0.68 + rand() * 0.22);
          ty = h * (0.2 + rand() * 0.55);
        }
      } else if (targetLayout === 'graph') {
        // Converge onto concentric orbital rings
        const ring = i < 12 ? 120 : i < 28 ? 220 : 320;
        const ang = (Math.PI * 2 * i) / 24 + rand() * 0.3;
        tx = w * 0.5 + Math.cos(ang) * ring * Math.min(1, w / 1280);
        ty = h * 0.5 + Math.sin(ang) * ring * 0.85 * Math.min(1, h / 820);
      } else {
        tx = w * (0.12 + rand() * 0.76);
        ty = h * (0.2 + rand() * 0.56);
      }

      return {
        sx,
        sy,
        tx,
        ty,
        r: i % 5 === 0 ? 2.6 : 1.5,
        speed: 0.4 + rand() * 0.55,
        phase: rand() * Math.PI * 2,
      };
    });

    const start = performance.now();
    let raf = 0;

    const draw = (now: number) => {
      const elapsed = (now - start) * 0.001;
      const t = reduced ? 0.85 : Math.min(1, elapsed / 1.4);
      const ease = 1 - Math.pow(1 - t, 3);

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      if (targetLayout === 'graph') {
        ctx.strokeStyle = isSea ? 'rgba(111, 214, 210, 0.08)' : 'rgba(242, 196, 109, 0.07)';
        ctx.lineWidth = 0.75;
        for (const rad of [120, 220, 320]) {
          ctx.beginPath();
          ctx.arc(w / 2, h / 2, rad * Math.min(1, w / 1280) * (0.7 + 0.3 * ease), 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      for (const p of particles) {
        let x: number;
        let y: number;
        if (isSea) {
          // Gently rising bioluminescent bubbles
          const drift = reduced ? 0 : (elapsed * 26 * p.speed) % (h * 0.45);
          x = p.sx + (p.tx - p.sx) * ease + Math.sin(elapsed * 1.4 + p.phase) * 6;
          y = p.sy + (p.ty - p.sy) * ease - drift * 0.18;
          ctx.beginPath();
          ctx.arc(x, y, p.r * 1.35, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(111, 214, 210, ${0.28 + 0.42 * ease})`;
          ctx.lineWidth = 0.85;
          ctx.stroke();
        } else {
          x = p.sx + (p.tx - p.sx) * ease;
          y = p.sy + (p.ty - p.sy) * ease;
          const twinkle = 0.45 + 0.45 * Math.sin(elapsed * 2.2 + p.phase);
          ctx.beginPath();
          ctx.arc(x, y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(242, 196, 109, ${twinkle * (0.35 + 0.65 * ease)})`;
          ctx.fill();
        }
      }

      ctx.restore();
      if (!reduced) {
        raf = requestAnimationFrame(draw);
      }
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [world, targetLayout]);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      <canvas ref={canvasRef} className="block h-full w-full" />
      {showObserving && (
        <div
          data-testid="observing-loader-label"
          className="label-mono absolute inset-x-0 bottom-10 text-center text-[var(--text-muted)]"
        >
          OBSERVING…
        </div>
      )}
    </div>
  );
}

interface HeroPageSkeletonProps {
  world: WorldId;
  manifest?: Manifest | null;
  activeIsmId?: string;
  onOpenSearch?: () => void;
}

export function HeroPageSkeleton({
  world,
  onOpenSearch = () => {},
}: HeroPageSkeletonProps) {
  return (
    <div
      data-testid="hero-page-skeleton"
      className="min-h-screen w-full text-[var(--text-primary)]"
      style={{ backgroundColor: world === 'sea' ? '#020d14' : '#05070f' }}
    >
      <TopHudBar mode="hero" activeWorld={world} onOpenSearch={onOpenSearch} />
      <ConvergingStarfield world={world} targetLayout="hero" />
    </div>
  );
}

export function GraphPageSkeleton({ world = 'sky' }: { world?: WorldId }) {
  return (
    <main
      data-testid="graph-page-skeleton"
      className="relative h-screen w-screen overflow-hidden"
      style={{ backgroundColor: world === 'sea' ? '#020d14' : '#05070f' }}
    >
      <ConvergingStarfield world={world} targetLayout="graph" />
    </main>
  );
}

export function SubPageSkeleton() {
  return (
    <div
      data-testid="subpage-skeleton"
      className="min-h-screen w-full bg-[#05070f] text-[var(--text-primary)]"
    >
      <ConvergingStarfield world="sky" targetLayout="subpage" />
    </div>
  );
}
