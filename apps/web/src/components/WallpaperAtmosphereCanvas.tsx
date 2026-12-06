import { useEffect, useRef } from 'react';
import type { WorldId } from '@starlight/schema';

interface WallpaperAtmosphereCanvasProps {
  ismId?: string;
  world: WorldId;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  kind: 'sand' | 'mist' | 'stardust' | 'bubble' | 'ice' | 'sediment' | 'plankton';
}

function seedParticles(ismId: string, width: number, height: number): Particle[] {
  let s = (ismId.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 202612) >>> 0) || 1;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);

  if (ismId === 'nihilism') {
    // 虚无主义：极少的星尘（~18颗，微弱慢速）
    return Array.from({ length: 18 }, () => ({
      x: rand() * width,
      y: rand() * height,
      vx: (rand() - 0.5) * 3.5,
      vy: (rand() - 0.5) * 2.5,
      size: 0.9 + rand() * 1.1,
      alpha: 0.16 + rand() * 0.28,
      phase: rand() * Math.PI * 2,
      kind: 'stardust',
    }));
  }

  if (ismId === 'existentialism') {
    // 存在主义：风沙
    return Array.from({ length: 64 }, () => ({
      x: rand() * width,
      y: rand() * height,
      vx: 26 + rand() * 34,
      vy: -3 + rand() * 7,
      size: 1.0 + rand() * 1.6,
      alpha: 0.16 + rand() * 0.34,
      phase: rand() * Math.PI * 2,
      kind: 'sand',
    }));
  }

  if (ismId === 'stoicism') {
    // 斯多葛：晨雾与浮尘
    return [
      ...Array.from({ length: 8 }, () => ({
        x: rand() * width,
        y: height * (0.25 + rand() * 0.65),
        vx: 5 + rand() * 6,
        vy: 0,
        size: 110 + rand() * 140,
        alpha: 0.03 + rand() * 0.03,
        phase: rand() * Math.PI * 2,
        kind: 'mist' as const,
      })),
      ...Array.from({ length: 42 }, () => ({
        x: rand() * width,
        y: rand() * height,
        vx: 4 + rand() * 7,
        vy: -2 + rand() * 4,
        size: 1.0 + rand() * 1.4,
        alpha: 0.18 + rand() * 0.28,
        phase: rand() * Math.PI * 2,
        kind: 'stardust' as const,
      })),
    ];
  }

  if (ismId === 'psychoanalysis') {
    // 精神分析：上浮的气泡与冰屑
    return Array.from({ length: 54 }, (_, idx) => {
      const isIce = idx % 3 === 0;
      return {
        x: rand() * width,
        y: rand() * height,
        vx: (rand() - 0.5) * 6,
        vy: isIce ? -(6 + rand() * 9) : -(12 + rand() * 16),
        size: isIce ? 1.8 + rand() * 2.4 : 1.4 + rand() * 2.2,
        alpha: 0.22 + rand() * 0.36,
        phase: rand() * Math.PI * 2,
        kind: isIce ? ('ice' as const) : ('bubble' as const),
      };
    });
  }

  if (ismId === 'behaviorism') {
    // 行为主义：沉积颗粒
    return Array.from({ length: 58 }, () => ({
      x: rand() * width,
      y: rand() * height,
      vx: (rand() - 0.5) * 4,
      vy: 7 + rand() * 11,
      size: 1.0 + rand() * 1.6,
      alpha: 0.18 + rand() * 0.32,
      phase: rand() * Math.PI * 2,
      kind: 'sediment',
    }));
  }

  // positive-psychology（及其余默认）：暖光浮游生物
  return Array.from({ length: 52 }, () => ({
    x: rand() * width,
    y: rand() * height,
    vx: (rand() - 0.5) * 10,
    vy: -(5 + rand() * 10),
    size: 1.6 + rand() * 2.2,
    alpha: 0.28 + rand() * 0.42,
    phase: rand() * Math.PI * 2,
    kind: 'plankton',
  }));
}

function drawCausticsRibbons(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elapsed: number,
) {
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const baseX = width * (0.34 + i * 0.14) + Math.sin(elapsed * 0.45 + i * 1.4) * 32;
    const topWidth = 42 + (i % 3) * 18;
    const botWidth = topWidth * 2.4;
    const beamH = height * (0.68 + (i % 2) * 0.16);
    const grad = ctx.createLinearGradient(baseX, 0, baseX + 40, beamH);
    const a = 0.035 + 0.02 * Math.sin(elapsed * 0.7 + i);
    grad.addColorStop(0, `rgba(232, 196, 122, ${a.toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(217, 164, 65, ${(a * 0.45).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(217, 164, 65, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(baseX - topWidth * 0.5, 0);
    ctx.lineTo(baseX + topWidth * 0.5, 0);
    ctx.lineTo(baseX + botWidth * 0.5 + 36, beamH);
    ctx.lineTo(baseX - botWidth * 0.5 + 36, beamH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * 2.5D 壁纸大气粒子与深海焦散光纹层（项目书 §7 D 组）
 * - 6 个主义各自专属粒子（风沙 / 晨雾与浮尘 / 极少星尘 / 气泡与冰屑 / 沉积颗粒 / 暖光浮游生物）
 * - 深海三主义额外叠加自上而下的焦散光纹
 * - 单金/米白克制色系，尊重 prefers-reduced-motion 与后台标签页暂停
 */
export function WallpaperAtmosphereCanvas({
  ismId = 'existentialism',
  world,
}: WallpaperAtmosphereCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;
    let particles = seedParticles(ismId, width, height);

    const resize = () => {
      const parent = canvas.parentElement;
      width = Math.max(320, parent?.clientWidth || window.innerWidth);
      height = Math.max(240, parent?.clientHeight || window.innerHeight);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      particles = seedParticles(ismId, width, height);
    };
    resize();

    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    let raf = 0;
    let lastTs = performance.now();
    const startTs = lastTs;
    let stopped = false;

    const tick = (now: number) => {
      if (stopped) return;
      const dt = Math.min(0.06, (now - lastTs) / 1000);
      const elapsed = (now - startTs) / 1000;
      lastTs = now;

      if (!document.hidden) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        if (world === 'sea') {
          drawCausticsRibbons(ctx, width, height, elapsed);
        }

        for (const p of particles) {
          p.x += p.vx * dt + Math.sin(elapsed * 0.8 + p.phase) * (p.kind === 'mist' ? 0 : 4 * dt);
          p.y += p.vy * dt;

          if (p.x > width + 60) p.x = -60;
          else if (p.x < -60) p.x = width + 60;
          if (p.y > height + 40) p.y = -40;
          else if (p.y < -40) p.y = height + 40;

          if (p.kind === 'mist') {
            const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
            g.addColorStop(0, `rgba(245, 241, 230, ${p.alpha})`);
            g.addColorStop(1, 'rgba(245, 241, 230, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
          } else if (p.kind === 'sand') {
            ctx.strokeStyle = `rgba(232, 196, 122, ${p.alpha.toFixed(2)})`;
            ctx.lineWidth = p.size * 0.7;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - 10, p.y - 1.5);
            ctx.stroke();
          } else if (p.kind === 'bubble') {
            ctx.strokeStyle = `rgba(232, 196, 122, ${(p.alpha * 0.8).toFixed(2)})`;
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.stroke();
          } else if (p.kind === 'ice') {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(elapsed * 0.35 + p.phase);
            ctx.strokeStyle = `rgba(245, 241, 230, ${(p.alpha * 0.78).toFixed(2)})`;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(0, -p.size);
            ctx.lineTo(p.size * 0.75, 0);
            ctx.lineTo(0, p.size);
            ctx.lineTo(-p.size * 0.75, 0);
            ctx.closePath();
            ctx.stroke();
            ctx.restore();
          } else {
            const pulse = 0.65 + 0.35 * Math.sin(elapsed * 1.8 + p.phase);
            const alpha = p.alpha * pulse;
            ctx.fillStyle =
              p.kind === 'plankton'
                ? `rgba(242, 220, 168, ${alpha.toFixed(2)})`
                : `rgba(217, 164, 65, ${alpha.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [ismId, world]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="wallpaper-atmosphere-canvas"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
