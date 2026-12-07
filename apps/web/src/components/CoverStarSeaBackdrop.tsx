import { useEffect, useRef } from 'react';

interface CoverStarSeaBackdropProps {
  hoveredId: string | null;
  pointerOffset: { x: number; y: number };
  reducedMotion: boolean;
}

interface StarSpec {
  u: number;
  v: number;
  r: number;
  alpha: number;
  phase: number;
  speed: number;
  tint: string;
  sparkle: boolean;
}

interface MoteSpec {
  u: number;
  v: number;
  r: number;
  alpha: number;
  speed: number;
  driftPhase: number;
  gold: boolean;
}

interface RippleSpec {
  colBias: number | null;
  uOffset: number;
  depthFrac: number;
  baseWidth: number;
  speed: number;
  phase: number;
  gold: boolean;
}

const HOVER_COL_X: Record<string, { frac: number; world: 'sky' | 'sea' }> = {
  existentialism: { frac: 0.22, world: 'sky' },
  stoicism: { frac: 0.5, world: 'sky' },
  nihilism: { frac: 0.78, world: 'sky' },
  behaviorism: { frac: 0.22, world: 'sea' },
  'positive-psychology': { frac: 0.5, world: 'sea' },
  psychoanalysis: { frac: 0.78, world: 'sea' },
};

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

export function CoverStarSeaBackdrop({
  hoveredId,
  pointerOffset,
  reducedMotion,
}: CoverStarSeaBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ hoveredId, pointerOffset, reducedMotion });
  stateRef.current = { hoveredId, pointerOffset, reducedMotion };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rand = createRng(20261208);
    const stars: StarSpec[] = Array.from({ length: 280 }, (_, idx) => {
      const tintPick = rand();
      return {
        u: rand(),
        v: 0.03 + rand() * 0.94,
        r: 0.55 + Math.pow(rand(), 2.2) * 1.55,
        alpha: 0.32 + rand() * 0.62,
        phase: rand() * Math.PI * 2,
        speed: 0.55 + rand() * 1.35,
        tint: tintPick < 0.55 ? '#FAF3E3' : tintPick < 0.85 ? '#E8C47A' : '#C8DCFF',
        sparkle: idx % 11 === 0,
      };
    });

    const motes: MoteSpec[] = Array.from({ length: 90 }, () => ({
      u: rand(),
      v: 0.08 + rand() * 0.9,
      r: 0.8 + rand() * 1.5,
      alpha: 0.14 + rand() * 0.34,
      speed: 0.008 + rand() * 0.018,
      driftPhase: rand() * Math.PI * 2,
      gold: rand() > 0.52,
    }));

    const ripples: RippleSpec[] = Array.from({ length: 36 }, (_, idx) => {
      const colChoice = idx % 4;
      const colBias = colChoice === 0 ? 0.22 : colChoice === 1 ? 0.5 : colChoice === 2 ? 0.78 : null;
      return {
        colBias,
        uOffset: (rand() - 0.5) * (colBias ? 0.14 : 0.85),
        depthFrac: 0.03 + Math.pow(rand(), 1.5) * 0.58,
        baseWidth: 28 + rand() * 88,
        speed: 0.35 + rand() * 0.75,
        phase: rand() * Math.PI * 2,
        gold: colBias !== null || rand() > 0.38,
      };
    });

    const shafts = [
      { xFrac: 0.16, topW: 48, botW: 165, skew: 0.16, gold: false, phase: 0.4 },
      { xFrac: 0.36, topW: 62, botW: 210, skew: 0.14, gold: true, phase: 1.5 },
      { xFrac: 0.52, topW: 78, botW: 245, skew: 0.12, gold: true, phase: 2.3 },
      { xFrac: 0.72, topW: 54, botW: 185, skew: 0.15, gold: false, phase: 3.1 },
      { xFrac: 0.87, topW: 42, botW: 150, skew: 0.17, gold: false, phase: 4.2 },
    ];

    let width = 1440;
    let height = 900;
    let dpr = 1;

    const resize = () => {
      width = Math.max(320, window.innerWidth);
      height = Math.max(640, window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    let smoothHoverFrac: number | null = null;
    let smoothHoverWorld: 'sky' | 'sea' | null = null;
    let smoothHoverStrength = 0;

    const drawFrame = (sec: number) => {
      const { hoveredId: hovId, pointerOffset: ptr, reducedMotion: rm } = stateRef.current;
      const t = rm ? 0 : sec;
      const W = width;
      const H = height;
      const horizonY = Math.round(H * 0.5);
      const px = rm ? 0 : ptr.x;
      const py = rm ? 0 : ptr.y;

      const hovTarget = hovId ? HOVER_COL_X[hovId] ?? null : null;
      if (hovTarget) {
        smoothHoverFrac =
          smoothHoverFrac === null ? hovTarget.frac : smoothHoverFrac + (hovTarget.frac - smoothHoverFrac) * 0.16;
        smoothHoverWorld = hovTarget.world;
        smoothHoverStrength = Math.min(1, smoothHoverStrength + 0.14);
      } else {
        smoothHoverStrength = Math.max(0, smoothHoverStrength - 0.12);
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // 1. Upper Sky Vault Gradient (0 -> horizonY)
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
      skyGrad.addColorStop(0, '#040712');
      skyGrad.addColorStop(0.5, '#080F26');
      skyGrad.addColorStop(0.88, '#121C44');
      skyGrad.addColorStop(1, '#1A2452');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, horizonY + 2);

      // Subtle Cosmic Nebula Wisps
      const neb1 = ctx.createRadialGradient(W * 0.25 + px * 0.8, horizonY * 0.42, 10, W * 0.25 + px * 0.8, horizonY * 0.42, W * 0.34);
      neb1.addColorStop(0, 'rgba(66, 92, 185, 0.13)');
      neb1.addColorStop(0.6, 'rgba(28, 42, 102, 0.05)');
      neb1.addColorStop(1, 'rgba(4, 7, 18, 0)');
      ctx.fillStyle = neb1;
      ctx.fillRect(0, 0, W, horizonY);

      const neb2 = ctx.createRadialGradient(W * 0.76 + px * 0.7, horizonY * 0.38, 10, W * 0.76 + px * 0.7, horizonY * 0.38, W * 0.32);
      neb2.addColorStop(0, 'rgba(217, 164, 65, 0.075)');
      neb2.addColorStop(0.55, 'rgba(32, 46, 110, 0.05)');
      neb2.addColorStop(1, 'rgba(4, 7, 18, 0)');
      ctx.fillStyle = neb2;
      ctx.fillRect(0, 0, W, horizonY);

      // Warm twilight horizon mist near bottom of sky
      const skyMist = ctx.createLinearGradient(0, horizonY - 56, 0, horizonY);
      skyMist.addColorStop(0, 'rgba(217, 164, 65, 0)');
      skyMist.addColorStop(1, 'rgba(217, 164, 65, 0.085)');
      ctx.fillStyle = skyMist;
      ctx.fillRect(0, horizonY - 56, W, 56);

      // 2. Abyssal Sea Gradient (horizonY -> H)
      const seaGrad = ctx.createLinearGradient(0, horizonY, 0, H);
      seaGrad.addColorStop(0, '#07222D');
      seaGrad.addColorStop(0.28, '#04141D');
      seaGrad.addColorStop(0.72, '#030D14');
      seaGrad.addColorStop(1, '#02070D');
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, horizonY, W, H - horizonY);

      // 3. 280 Deterministic Multi-Magnitude Sky Stars
      for (const s of stars) {
        const sx = s.u * W + px * (0.35 + s.r * 0.25);
        const sy = s.v * (horizonY - 12) + py * 0.25;
        const tw = rm ? 0.85 : 0.62 + 0.38 * Math.sin(t * s.speed + s.phase);
        const alpha = s.alpha * tw;

        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.tint;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();

        if (s.sparkle) {
          const spikeLen = s.r * 3.4 * tw;
          ctx.strokeStyle = s.tint;
          ctx.lineWidth = 0.7;
          ctx.globalAlpha = alpha * 0.55;
          ctx.beginPath();
          ctx.moveTo(sx - spikeLen, sy);
          ctx.lineTo(sx + spikeLen, sy);
          ctx.moveTo(sx, sy - spikeLen);
          ctx.lineTo(sx, sy + spikeLen);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      // 4. Unified Dual-Hemisphere Star-Sea Astrolabe Centered at (W * 0.5, horizonY)
      const cx = W * 0.5 + px * 0.35;
      const baseR = Math.min(W * 0.42, H * 0.45);
      const upperRadii = [
        { r: baseR, alpha: 0.14, width: 1 },
        { r: baseR * 0.78, alpha: 0.095, width: 0.85 },
        { r: baseR * 0.58, alpha: 0.075, width: 0.75 },
      ];

      ctx.save();
      for (const ring of upperRadii) {
        ctx.strokeStyle = `rgba(217, 164, 65, ${ring.alpha})`;
        ctx.lineWidth = ring.width;
        ctx.beginPath();
        ctx.arc(cx, horizonY, ring.r, Math.PI, Math.PI * 2);
        ctx.stroke();
      }

      // 72 Radial Degree Ticks along upper outer arc
      ctx.strokeStyle = 'rgba(232, 196, 122, 0.2)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let i = 1; i < 36; i++) {
        const ang = Math.PI + (i / 36) * Math.PI;
        const isMajor = i % 6 === 0;
        const rIn = baseR - (isMajor ? 9 : 4.5);
        const rOut = baseR + (isMajor ? 4 : 1.5);
        ctx.moveTo(cx + Math.cos(ang) * rIn, horizonY + Math.sin(ang) * rIn);
        ctx.lineTo(cx + Math.cos(ang) * rOut, horizonY + Math.sin(ang) * rOut);
      }
      ctx.stroke();

      // 3 Slow-Drifting Ecliptic Micro-Star Beads along the upper astrolabe arcs
      for (let i = 0; i < 3; i++) {
        const arcR = upperRadii[i].r;
        const baseAng = Math.PI + (0.24 + i * 0.25) * Math.PI;
        const driftAng = rm ? baseAng : baseAng + Math.sin(t * (0.14 + i * 0.03) + i) * 0.08;
        const bx = cx + Math.cos(driftAng) * arcR;
        const by = horizonY + Math.sin(driftAng) * arcR;
        const beadGlow = ctx.createRadialGradient(bx, by, 0, bx, by, 9);
        beadGlow.addColorStop(0, 'rgba(242, 220, 168, 0.75)');
        beadGlow.addColorStop(0.5, 'rgba(217, 164, 65, 0.22)');
        beadGlow.addColorStop(1, 'rgba(217, 164, 65, 0)');
        ctx.fillStyle = beadGlow;
        ctx.beginPath();
        ctx.arc(bx, by, 9, 0, Math.PI * 2);
        ctx.fill();
      }

      // Mirrored Submerged Sea Astrolabe Arcs beneath horizonY
      for (const ring of upperRadii) {
        ctx.strokeStyle = `rgba(118, 214, 216, ${ring.alpha * 0.72})`;
        ctx.lineWidth = ring.width;
        ctx.beginPath();
        ctx.arc(cx, horizonY, ring.r, 0, Math.PI);
        ctx.stroke();
      }
      ctx.restore();

      // 5. Underwater Slanted Tyndall Light Shafts (full width, balanced sky->sea continuity)
      const seaH = H - horizonY;
      for (const sh of shafts) {
        const sway = rm ? 0 : Math.sin(t * 0.28 + sh.phase) * 14;
        const xTop = sh.xFrac * W + sway;
        const xBot = xTop + seaH * sh.skew;
        const shaftGrad = ctx.createLinearGradient(xTop, horizonY, xBot, H);
        if (sh.gold) {
          shaftGrad.addColorStop(0, 'rgba(217, 164, 65, 0.055)');
          shaftGrad.addColorStop(0.45, 'rgba(116, 206, 210, 0.032)');
          shaftGrad.addColorStop(1, 'rgba(3, 13, 20, 0)');
        } else {
          shaftGrad.addColorStop(0, 'rgba(120, 216, 218, 0.048)');
          shaftGrad.addColorStop(0.55, 'rgba(56, 148, 165, 0.02)');
          shaftGrad.addColorStop(1, 'rgba(2, 7, 13, 0)');
        }
        ctx.fillStyle = shaftGrad;
        ctx.beginPath();
        ctx.moveTo(xTop - sh.topW * 0.5, horizonY);
        ctx.lineTo(xTop + sh.topW * 0.5, horizonY);
        ctx.lineTo(xBot + sh.botW * 0.5, H);
        ctx.lineTo(xBot - sh.botW * 0.5, H);
        ctx.closePath();
        ctx.fill();
      }

      // 6. Horizon Waterline Halo & Animated Starlight Ripple Reflections
      const surfHalo = ctx.createLinearGradient(0, horizonY - 22, 0, horizonY + 38);
      surfHalo.addColorStop(0, 'rgba(217, 164, 65, 0)');
      surfHalo.addColorStop(0.36, 'rgba(217, 164, 65, 0.09)');
      surfHalo.addColorStop(0.42, 'rgba(124, 218, 212, 0.11)');
      surfHalo.addColorStop(1, 'rgba(4, 20, 29, 0)');
      ctx.fillStyle = surfHalo;
      ctx.fillRect(0, horizonY - 22, W, 60);

      for (const rp of ripples) {
        const y = horizonY + 6 + rp.depthFrac * (seaH - 18);
        const depthFade = Math.exp(-rp.depthFrac * 3.2);
        const drift = rm ? 0 : Math.sin(t * rp.speed + rp.phase) * 14;
        const baseX = rp.colBias !== null ? rp.colBias * W : W * 0.5;
        const rx = baseX + rp.uOffset * W + drift;
        const rw = rp.baseWidth * (0.75 + (1 - rp.depthFrac) * 0.55);
        const a = 0.22 * depthFade;

        const rGrad = ctx.createLinearGradient(rx - rw * 0.5, y, rx + rw * 0.5, y);
        const col = rp.gold ? `232, 196, 122` : `134, 224, 226`;
        rGrad.addColorStop(0, `rgba(${col}, 0)`);
        rGrad.addColorStop(0.5, `rgba(${col}, ${a.toFixed(3)})`);
        rGrad.addColorStop(1, `rgba(${col}, 0)`);
        ctx.strokeStyle = rGrad;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(rx - rw * 0.5, y);
        ctx.lineTo(rx + rw * 0.5, y);
        ctx.stroke();
      }

      // 7. Gentle Bathymetric Depth Curves + Desktop Side Depth Scales (0m -> 1000m+)
      ctx.save();
      for (const frac of [0.24, 0.56]) {
        const y = horizonY + seaH * frac;
        ctx.strokeStyle = 'rgba(217, 164, 65, 0.1)';
        ctx.lineWidth = 0.8;
        ctx.setLineDash([4, 8]);
        ctx.beginPath();
        ctx.moveTo(W * 0.06, y);
        ctx.quadraticCurveTo(W * 0.5, y + (frac === 0.24 ? 10 : -8), W * 0.94, y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      if (W >= 1024) {
        const depthMarks = [
          { label: '0m', frac: 0.03 },
          { label: '50m', frac: 0.24 },
          { label: '200m', frac: 0.56 },
          { label: '1000m+', frac: 0.86 },
        ];
        ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.textBaseline = 'middle';
        for (const sideX of [26, W - 26]) {
          const isLeft = sideX < W * 0.5;
          ctx.strokeStyle = 'rgba(217, 164, 65, 0.18)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(sideX, horizonY + 14);
          ctx.lineTo(sideX, H - 46);
          ctx.stroke();

          ctx.fillStyle = 'rgba(232, 196, 122, 0.38)';
          ctx.textAlign = isLeft ? 'left' : 'right';
          for (const mk of depthMarks) {
            const my = horizonY + 14 + mk.frac * (seaH - 64);
            ctx.beginPath();
            ctx.moveTo(sideX - 4, my);
            ctx.lineTo(sideX + 4, my);
            ctx.stroke();
            ctx.fillText(mk.label, isLeft ? sideX + 8 : sideX - 8, my);
          }
        }
      }
      ctx.restore();

      // 8. 90 Rising Bioluminescent Deep-Sea Motes
      for (const m of motes) {
        const cycleV = rm ? m.v : ((m.v - (t * m.speed) % 1 + 1) % 1);
        const my = horizonY + 10 + cycleV * (seaH - 18);
        const swayX = rm ? 0 : Math.sin(t * 0.55 + m.driftPhase) * 9;
        const mx = m.u * W + swayX - px * 0.25;
        const edgeFade = Math.min(1, cycleV * 6) * Math.min(1, (1 - cycleV) * 5);

        ctx.globalAlpha = m.alpha * edgeFade;
        ctx.fillStyle = m.gold ? '#E8C47A' : '#76DCE0';
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 9. Interactive Hover Resonance Highlight (vertical starlight or aqua bloom aligned to hovered anchor)
      if (smoothHoverStrength > 0.01 && smoothHoverFrac !== null && smoothHoverWorld) {
        const hx = smoothHoverFrac * W;
        const a = smoothHoverStrength;
        if (smoothHoverWorld === 'sky') {
          const beam = ctx.createRadialGradient(hx, horizonY * 0.56, 8, hx, horizonY * 0.56, Math.min(220, W * 0.18));
          beam.addColorStop(0, `rgba(242, 220, 168, ${(0.14 * a).toFixed(3)})`);
          beam.addColorStop(1, 'rgba(217, 164, 65, 0)');
          ctx.fillStyle = beam;
          ctx.fillRect(0, 0, W, horizonY);
        } else {
          const bloom = ctx.createRadialGradient(hx, horizonY + seaH * 0.28, 8, hx, horizonY + seaH * 0.28, Math.min(230, W * 0.19));
          bloom.addColorStop(0, `rgba(120, 218, 220, ${(0.13 * a).toFixed(3)})`);
          bloom.addColorStop(1, 'rgba(4, 20, 29, 0)');
          ctx.fillStyle = bloom;
          ctx.fillRect(0, horizonY, W, seaH);
        }
      }

      ctx.restore();
    };

    let rafId = 0;
    let disposed = false;
    const t0 = performance.now();

    const tick = () => {
      if (disposed) return;
      const elapsed = (performance.now() - t0) * 0.001;
      drawFrame(elapsed);
      if (!stateRef.current.reducedMotion && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!disposed && !rafId && !stateRef.current.reducedMotion) {
        rafId = requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    drawFrame(0);
    if (!stateRef.current.reducedMotion && !document.hidden) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="cover-starsea-canvas"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
