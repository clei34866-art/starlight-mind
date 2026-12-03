import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Manifest } from '@starlight/schema';
import { TopHudBar } from '../components/TopHudBar';
import { assetUrl } from '../utils/assetUrl';

interface CoverPageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

export function CoverPage({ manifest, onOpenSearch }: CoverPageProps) {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoveredWorld, setHoveredWorld] = useState<'sky' | 'sea' | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;

    let seed = 20261203;
    const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

    const stars = Array.from({ length: 240 }, () => ({
      nx: rand(),
      ny: rand() * 0.48,
      r: 0.5 + Math.pow(rand(), 3) * 1.9,
      phase: rand() * Math.PI * 2,
      speed: 0.6 + rand() * 1.6,
      warm: rand() > 0.82,
    }));

    const bubbles = Array.from({ length: 85 }, () => ({
      nx: rand(),
      ny: 0.52 + rand() * 0.47,
      r: 0.9 + rand() * 2.1,
      vy: 0.00018 + rand() * 0.00028,
      hollow: rand() > 0.68,
      a: 0.16 + rand() * 0.36,
    }));

    const drawFrame = (now: number) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);
      const t = now * 0.001;

      // Sky twinkling stars
      for (const st of stars) {
        const twinkle = reduced ? 0.65 : 0.45 + 0.45 * Math.sin(t * st.speed + st.phase);
        ctx.beginPath();
        ctx.arc(st.nx * w, st.ny * h, st.r, 0, Math.PI * 2);
        ctx.fillStyle = st.warm
          ? `rgba(240, 200, 125, ${twinkle})`
          : `rgba(224, 236, 255, ${twinkle})`;
        ctx.fill();
      }

      // Faint constellation accents
      ctx.strokeStyle = 'rgba(228, 179, 99, 0.15)';
      ctx.lineWidth = 1;
      const c1 = [
        [w * 0.18, h * 0.17],
        [w * 0.24, h * 0.13],
        [w * 0.28, h * 0.2],
        [w * 0.33, h * 0.16],
      ];
      const c2 = [
        [w * 0.69, h * 0.15],
        [w * 0.74, h * 0.2],
        [w * 0.81, h * 0.16],
        [w * 0.85, h * 0.23],
      ];
      for (const poly of [c1, c2]) {
        ctx.beginPath();
        poly.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        ctx.stroke();
      }

      // Sea light rays & rising bioluminescent particles
      const horizonY = h * 0.5;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, horizonY, w, h - horizonY);
      ctx.clip();

      for (const ray of [
        { x: w * 0.28, rw: w * 0.09, a: 0.045 },
        { x: w * 0.46, rw: w * 0.13, a: 0.055 },
        { x: w * 0.68, rw: w * 0.11, a: 0.06 },
      ]) {
        const grad = ctx.createLinearGradient(ray.x, horizonY, ray.x - 140, h);
        grad.addColorStop(0, `rgba(92, 225, 230, ${ray.a})`);
        grad.addColorStop(1, 'rgba(92, 225, 230, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(ray.x, horizonY);
        ctx.lineTo(ray.x + ray.rw, horizonY);
        ctx.lineTo(ray.x + ray.rw - 140, h);
        ctx.lineTo(ray.x - 180, h);
        ctx.closePath();
        ctx.fill();
      }

      for (const b of bubbles) {
        if (!reduced) {
          b.ny -= b.vy;
          if (b.ny < 0.51) b.ny = 0.99;
        }
        const bx = b.nx * w;
        const by = b.ny * h;
        ctx.beginPath();
        ctx.arc(bx, by, b.r, 0, Math.PI * 2);
        if (b.hollow) {
          ctx.strokeStyle = `rgba(145, 238, 245, ${b.a * 0.7})`;
          ctx.lineWidth = 0.9;
          ctx.stroke();
        } else {
          ctx.fillStyle = `rgba(92, 225, 230, ${b.a})`;
          ctx.fill();
        }
      }
      ctx.restore();
      ctx.restore();

      if (!reduced) {
        raf = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(performance.now());
    return () => cancelAnimationFrame(raf);
  }, []);

  const skyIsms = manifest?.isms.filter((i) => i.world === 'sky') ?? [];
  const seaIsms = manifest?.isms.filter((i) => i.world === 'sea') ?? [];

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#040812]">
      {/* Top 50% Sky */}
      <div
        className="absolute inset-x-0 top-0 h-1/2"
        style={{
          background:
            'radial-gradient(ellipse 80% 90% at 62% 20%, rgba(39, 58, 108, 0.34), transparent 70%), linear-gradient(180deg, #03060f 0%, #071022 65%, #0c1b33 100%)',
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-500"
          style={{
            opacity: !reducedMotion && hoveredWorld === 'sky' ? 1 : 0,
            background:
              'radial-gradient(ellipse 68% 72% at 50% 42%, rgba(228, 179, 99, 0.14), transparent 72%)',
          }}
        />
      </div>

      {/* Bottom 50% Deep Sea */}
      <div
        className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden"
        style={{
          background: 'linear-gradient(180deg, #0b2338 0%, #061626 42%, #020810 100%)',
        }}
      >
        <img
          src={assetUrl('/media/wallpapers/psychoanalysis-poster.webp')}
          alt="深海冰山底图"
          className="h-full w-full object-cover object-bottom opacity-40 mix-blend-screen"
          style={{
            maskImage: 'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.85) 35%, rgba(0,0,0,0.65) 100%)',
            WebkitMaskImage:
              'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.85) 35%, rgba(0,0,0,0.65) 100%)',
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-500"
          style={{
            opacity: !reducedMotion && hoveredWorld === 'sea' ? 1 : 0,
            background:
              'radial-gradient(ellipse 68% 72% at 50% 58%, rgba(92, 225, 230, 0.14), transparent 72%)',
          }}
        />
      </div>

      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-10 h-full w-full" />

      {/* Horizon glow & hairline */}
      <div
        className="pointer-events-none absolute inset-x-0 top-1/2 z-10 h-36 -translate-y-1/2"
        style={{
          background: 'radial-gradient(ellipse 68% 60% at 50% 50%, rgba(7, 13, 25, 0.78), transparent 72%)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 top-1/2 z-10 h-[2px] -translate-y-1/2"
        style={{
          background:
            'linear-gradient(90deg, rgba(92,225,230,0.04) 0%, rgba(170,215,235,0.38) 24%, rgba(245,242,235,0.75) 50%, rgba(170,215,235,0.38) 76%, rgba(92,225,230,0.04) 100%)',
          boxShadow: '0 0 28px rgba(145,218,240,0.35)',
        }}
      />

      <TopHudBar mode="cover" onOpenSearch={onOpenSearch} />

      {/* Upper World Controls */}
      <section
        onMouseEnter={() => setHoveredWorld('sky')}
        onMouseLeave={() => setHoveredWorld((w) => (w === 'sky' ? null : w))}
        className="relative z-20 flex h-1/2 flex-col items-center pt-[clamp(62px,7.5vh,92px)]"
      >
        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            data-testid="enter-sky-btn"
            onClick={() => navigate('/sky/existentialism')}
            className="inline-flex cursor-pointer items-center gap-2.5 rounded-full border border-[#e4b363]/40 bg-[#e4b363]/10 px-6 py-2 text-[14px] tracking-[0.18em] text-[#f6dfb2] shadow-[0_0_32px_rgba(228,179,99,0.14)] backdrop-blur-md transition duration-300 hover:scale-[1.03] hover:border-[#e4b363]/75 hover:bg-[#e4b363]/18"
          >
            <span>↑</span>
            <span>仰望星空 · 哲学</span>
          </button>
          <p className="text-[12px] tracking-[0.12em] text-[#b9c3d4]/70">
            PHILOSOPHY · 追问存在、自由与价值
          </p>
        </div>

        <div className="mt-[clamp(16px,4.8vh,74px)] flex flex-wrap items-center justify-center gap-7 px-4">
          {(skyIsms.length > 0
            ? skyIsms
            : [
                { id: 'stoicism', title: '斯多葛主义', status: 'ready', nodeCount: 24 },
                { id: 'existentialism', title: '存在主义', status: 'ready', nodeCount: 24 },
                { id: 'nihilism', title: '虚无主义', status: 'ready', nodeCount: 24 },
              ]
          ).map((ism) => (
            <button
              key={ism.id}
              type="button"
              onClick={() => navigate(`/sky/${ism.id}`)}
              className={`inline-flex cursor-pointer items-center gap-2.5 transition duration-300 hover:scale-105 ${
                ism.status === 'ready' ? 'text-[#f5f2eb]' : 'text-[#b9c3d4]/60 hover:text-[#b9c3d4]'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  ism.status === 'ready'
                    ? 'bg-[#e4b363] shadow-[0_0_12px_rgba(228,179,99,0.9)]'
                    : 'bg-[#b9c3d4]/45'
                }`}
              />
              <span className={ism.status === 'ready' ? 'font-serif-display text-[17px] tracking-[0.12em]' : 'text-[14px] tracking-[0.08em]'}>
                {ism.title}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10.5px] ${
                  ism.status === 'ready'
                    ? 'border border-[#e4b363]/45 bg-[#e4b363]/15 text-[#f6dfb2]'
                    : 'border border-white/10 bg-white/4 text-[#b9c3d4]/60'
                }`}
              >
                {ism.status === 'ready' ? `已开放 · ${ism.nodeCount} 节点` : '筹备中'}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Center Horizon Title */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 text-center">
        <h1 className="font-serif-display pl-[0.32em] text-[clamp(42px,5vw,82px)] font-bold leading-tight tracking-[0.32em] text-[#f6f3ec] drop-shadow-[0_4px_32px_rgba(0,0,0,0.75)]">
          星空心灵
        </h1>
        <p className="mt-2 pl-[0.24em] text-[clamp(13px,1.1vw,17px)] font-light tracking-[0.24em] text-[#e0e8f4]/88">
          仰望头顶的星空，潜入心灵的深海
        </p>
        <p className="mt-1 text-[11px] tracking-[0.2em] text-[#9baeca]/65">
          海平面分界 · 两个世界平起平坐
        </p>

        <div className="pointer-events-auto mt-[clamp(10px,1.7vh,18px)] flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            data-testid="cover-enter-universe"
            onClick={() => navigate('/universe')}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#e4b363]/45 bg-[#070b15]/82 px-4 py-1.5 text-[12.5px] tracking-[0.08em] text-[#f6dfb2] shadow-[0_0_24px_rgba(228,179,99,0.16)] backdrop-blur-xl transition duration-300 hover:scale-[1.03] hover:border-[#e4b363]/80"
          >
            <span>✦ 3D 全景星海</span>
          </button>
          <button
            type="button"
            data-testid="cover-enter-lab"
            onClick={() => navigate('/lab')}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#5ce1e6]/45 bg-[#070b15]/82 px-4 py-1.5 text-[12.5px] tracking-[0.08em] text-[#bff6fa] shadow-[0_0_24px_rgba(92,225,230,0.16)] backdrop-blur-xl transition duration-300 hover:scale-[1.03] hover:border-[#5ce1e6]/80"
          >
            <span>◈ 测出你的星海坐标</span>
          </button>
        </div>
      </div>

      {/* Lower World Controls */}
      <section
        onMouseEnter={() => setHoveredWorld('sea')}
        onMouseLeave={() => setHoveredWorld((w) => (w === 'sea' ? null : w))}
        className="relative z-20 flex h-1/2 flex-col items-center justify-end pb-[clamp(18px,4.5vh,56px)]"
      >
        <div className="mb-[clamp(16px,4.8vh,74px)] flex flex-wrap items-center justify-center gap-8 px-4">
          {(seaIsms.length > 0
            ? seaIsms
            : [
                { id: 'behaviorism', title: '行为主义', status: 'ready', nodeCount: 24, visual: { depthMeters: '0–50m · 浅滩' } },
                { id: 'positive-psychology', title: '积极心理学', status: 'ready', nodeCount: 24, visual: { depthMeters: '50–200m · 阳光层' } },
                { id: 'psychoanalysis', title: '精神分析', status: 'ready', nodeCount: 24, visual: { depthMeters: '1000m+ · 深海' } },
              ]
          ).map((ism) => {
            const isReady = ism.status === 'ready';
            const prefix = ism.visual.depthMeters?.split('·')[1]?.trim() ?? '';
            return (
              <button
                key={ism.id}
                type="button"
                data-testid={`cover-sea-${ism.id}`}
                onClick={() => navigate(`/sea/${ism.id}`)}
                className={`inline-flex cursor-pointer items-center gap-2.5 tracking-[0.08em] transition duration-300 hover:scale-105 ${
                  isReady ? 'text-[#ebfdff]' : 'text-[#b9c3d4]/60 hover:text-[#d4f3f8]'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{
                    background: isReady ? '#5ce1e6' : 'rgba(92, 225, 230, 0.45)',
                    boxShadow: isReady ? '0 0 12px rgba(92,225,230,0.95)' : undefined,
                  }}
                />
                <span className={isReady ? 'font-serif-display text-[17px] tracking-[0.12em]' : 'text-[14px]'}>
                  {prefix ? `${prefix} · ${ism.title}` : ism.title}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10.5px] ${
                    isReady
                      ? 'border border-[#5ce1e6]/45 bg-[#5ce1e6]/15 text-[#bff6fa]'
                      : 'border border-white/10 bg-white/4 text-[#b9c3d4]/60'
                  }`}
                >
                  {isReady ? `已开放 · ${ism.nodeCount} 节点` : '筹备中'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col items-center gap-1.5">
          <p className="text-[12px] tracking-[0.12em] text-[#b9c3d4]/70">
            PSYCHOLOGY · 潜入意识表层与无意识深海
          </p>
          <button
            type="button"
            data-testid="enter-sea-btn"
            onClick={() => navigate('/sea/psychoanalysis')}
            className="inline-flex cursor-pointer items-center gap-2.5 rounded-full border border-[#5ce1e6]/38 bg-[#5ce1e6]/10 px-6 py-2 text-[14px] tracking-[0.18em] text-[#bff6fa] shadow-[0_0_32px_rgba(92,225,230,0.14)] backdrop-blur-md transition duration-300 hover:scale-[1.03] hover:border-[#5ce1e6]/75 hover:bg-[#5ce1e6]/18"
          >
            <span>↓</span>
            <span>潜入大海 · 心理学</span>
          </button>
        </div>
      </section>
    </main>
  );
}
