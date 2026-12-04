import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { Manifest } from '@starlight/schema';
import { TopHudBar, triggerWorldSwitch } from '../components/TopHudBar';
import { assetUrl } from '../utils/assetUrl';

interface CoverPageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

interface ConstellationDef {
  id: string;
  title: string;
  summary: string;
  estimatedMinutes: number;
  // Coordinates in 1200x400 upper-sky SVG canvas
  stars: Array<[number, number, number]>; // [x, y, radius]
  edges: Array<[number, number]>;
  anchorPct: { left: string; top: string };
}

// Three authentic constellation geometries:
// Existentialism ↔ Orion's Belt & Shoulders (solitary 3-star belt)
// Stoicism       ↔ Cassiopeia W (order & symmetry)
// Nihilism       ↔ Cygnus / Northern Cross (expanse into deep space)
const SKY_CONSTELLATIONS: ConstellationDef[] = [
  {
    id: 'existentialism',
    title: '存在主义',
    summary: '存在先于本质：人在无预设剧本的世界亲手定义自己。',
    estimatedMinutes: 25,
    stars: [
      [212, 132, 2.2], // Betelgeuse
      [304, 146, 1.8], // Bellatrix
      [246, 212, 2.5], // Alnitak (belt 1)
      [266, 206, 2.7], // Alnilam (belt 2, main anchor)
      [286, 198, 2.4], // Mintaka (belt 3)
      [230, 290, 1.7], // Saiph
      [318, 282, 2.1], // Rigel
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 4],
      [2, 3],
      [3, 4],
      [2, 5],
      [4, 6],
    ],
    anchorPct: { left: '22.5%', top: '27%' },
  },
  {
    id: 'stoicism',
    title: '斯多葛主义',
    summary: '在风暴之中守住内在判断主权，区分可控与不可控。',
    estimatedMinutes: 25,
    stars: [
      [518, 128, 1.8],
      [558, 168, 2.3],
      [600, 144, 2.6], // Gamma Cas (main anchor)
      [642, 178, 2.1],
      [682, 134, 1.9],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
    anchorPct: { left: '50%', top: '20%' },
  },
  {
    id: 'nihilism',
    title: '虚无主义',
    summary: '凝视旧意义退场之后的虚空，重估一切价值的起点。',
    estimatedMinutes: 25,
    stars: [
      [940, 118, 2.4], // Deneb
      [924, 190, 2.6], // Sadr (main anchor)
      [848, 178, 1.9], // Gienah
      [996, 210, 1.8], // Delta Cyg
      [902, 276, 2.0], // Albireo
    ],
    edges: [
      [0, 1],
      [1, 4],
      [2, 1],
      [1, 3],
    ],
    anchorPct: { left: '77.5%', top: '25%' },
  },
];

const SEA_ANCHORS = [
  {
    id: 'psychoanalysis',
    title: '精神分析',
    depthLabel: '1000m+ 深海',
    summary: '潜入意识水面之下，辨认潜意识冲突、梦与防御机制。',
    estimatedMinutes: 30,
    posPct: { left: '24%', top: '70%' },
  },
  {
    id: 'positive-psychology',
    title: '积极心理学',
    depthLabel: '50–200m 阳光层',
    summary: '研究心流、品格优势与让人蓬勃生长的实证条件。',
    estimatedMinutes: 25,
    posPct: { left: '50%', top: '76%' },
  },
  {
    id: 'behaviorism',
    title: '行为主义',
    depthLabel: '0–50m 浅滩',
    summary: '从刺激、反应与强化程序拆解可观测的习惯回路。',
    estimatedMinutes: 20,
    posPct: { left: '76%', top: '70%' },
  },
];

export function CoverPage({ manifest, onOpenSearch }: CoverPageProps) {
  const navigate = useNavigate();
  const scrollLockRef = useRef(false);
  const touchStartYRef = useRef<number | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (scrollLockRef.current || Math.abs(e.deltaY) < 32) return;
      scrollLockRef.current = true;
      if (e.deltaY < 0) {
        triggerWorldSwitch('sky', navigate, '/sky/existentialism');
      } else {
        triggerWorldSwitch('sea', navigate, '/sea/psychoanalysis');
      }
      window.setTimeout(() => {
        scrollLockRef.current = false;
      }, 950);
    };

    const onTouchStart = (e: TouchEvent) => {
      touchStartYRef.current = e.touches[0]?.clientY ?? null;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (touchStartYRef.current === null || scrollLockRef.current) return;
      const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
      const delta = endY - touchStartYRef.current;
      touchStartYRef.current = null;
      if (Math.abs(delta) < 60) return;
      scrollLockRef.current = true;
      if (delta > 0) {
        triggerWorldSwitch('sky', navigate, '/sky/existentialism');
      } else {
        triggerWorldSwitch('sea', navigate, '/sea/psychoanalysis');
      }
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [navigate]);

  const manifestById = new Map((manifest?.isms ?? []).map((m) => [m.id, m]));

  return (
    <main className="relative h-screen min-h-[680px] w-full overflow-hidden bg-[#05070f] text-[var(--text-primary)]">
      {/* Upper 50% Sky Hemisphere */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-1/2"
        style={{
          background:
            'radial-gradient(ellipse 68% 82% at 50% 24%, rgba(242, 196, 109, 0.08), transparent 72%), linear-gradient(180deg, #05070f 0%, #090c1b 100%)',
        }}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 400"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full"
        >
          {SKY_CONSTELLATIONS.map((c) => {
            const active = hoveredId === c.id;
            return (
              <g key={c.id}>
                {c.edges.map(([a, b], idx) => (
                  <line
                    key={idx}
                    x1={c.stars[a][0]}
                    y1={c.stars[a][1]}
                    x2={c.stars[b][0]}
                    y2={c.stars[b][1]}
                    stroke="#f2c46d"
                    strokeOpacity={active ? 0.65 : 0.30}
                    strokeWidth="0.6"
                  />
                ))}
                {c.stars.map(([x, y, r], idx) => (
                  <circle
                    key={idx}
                    cx={x}
                    cy={y}
                    r={active ? r * 1.15 : r}
                    fill="#f2c46d"
                    opacity={active ? 1 : 0.82}
                    className="animate-twinkle"
                    style={{ animationDelay: `${(idx * 0.55) % 3.2}s` }}
                  />
                ))}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Lower 50% Sea Hemisphere */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 overflow-hidden"
        style={{
          background: 'linear-gradient(180deg, #031520 0%, #020d14 68%, #01080d 100%)',
        }}
      >
        {/* 40px Blurred Starlight Reflection beneath the Horizon */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-14 overflow-hidden opacity-35 blur-[4px]"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.10) 0%, rgba(111,214,210,0.06) 45%, transparent 100%)',
          }}
        >
          <svg
            viewBox="0 0 1200 80"
            preserveAspectRatio="xMidYMid slice"
            className="h-full w-full"
          >
            {[266, 600, 924].map((x, idx) => (
              <ellipse
                key={idx}
                cx={x}
                cy={18 + idx * 4}
                rx={16}
                ry={3.5}
                fill="#f2c46d"
                opacity="0.5"
              />
            ))}
          </svg>
        </div>

        <img
          src={assetUrl('/media/wallpapers/psychoanalysis-poster.webp')}
          alt="深海冰山静态底图"
          className="h-full w-full object-cover object-bottom opacity-26 mix-blend-screen"
          style={{
            maskImage:
              'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.82) 38%, rgba(0,0,0,0.58) 100%)',
            WebkitMaskImage:
              'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.82) 38%, rgba(0,0,0,0.58) 100%)',
          }}
        />
      </div>

      {/* 1px Luminous Water Horizon Line */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 z-10 h-px -translate-y-1/2"
        style={{
          background:
            'linear-gradient(90deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.68) 32%, rgba(255,255,255,0.85) 50%, rgba(111,214,210,0.65) 68%, rgba(111,214,210,0.08) 100%)',
          boxShadow: '0 0 18px rgba(255, 255, 255, 0.28)',
        }}
      />

      <TopHudBar mode="cover" onOpenSearch={onOpenSearch} />

      {/* Top Subtle Sky Scroll Cue */}
      <button
        type="button"
        data-testid="enter-sky-btn"
        onClick={() => triggerWorldSwitch('sky', navigate, '/sky/existentialism')}
        className="label-mono absolute left-1/2 top-16 z-20 inline-flex -translate-x-1/2 cursor-pointer items-center gap-2 text-[var(--text-muted)] transition hover:text-[var(--star)]"
      >
        <ArrowUp className="h-3.5 w-3.5 text-[var(--star)]" strokeWidth={1.5} />
        <span>向上 · 哲学星空</span>
      </button>

      {/* Sky Constellation Ism Labels (Desktop positioned beside anchor stars; mobile flex row) */}
      <div className="absolute inset-x-0 top-[21%] z-20 flex flex-wrap justify-center gap-6 px-4 md:inset-0 md:block md:p-0">
        {SKY_CONSTELLATIONS.map((c) => {
          const summary = manifestById.get(c.id)?.summary ?? c.summary;
          const mins = manifestById.get(c.id)?.estimatedMinutes ?? c.estimatedMinutes;
          const active = hoveredId === c.id;
          return (
            <div
              key={c.id}
              className="flex flex-col items-center md:absolute md:-translate-x-1/2"
              style={{ left: c.anchorPct.left, top: c.anchorPct.top }}
            >
              <button
                type="button"
                data-testid={`cover-sky-${c.id}`}
                onMouseEnter={() => setHoveredId(c.id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === c.id ? null : prev))}
                onFocus={() => setHoveredId(c.id)}
                onBlur={() => setHoveredId((prev) => (prev === c.id ? null : prev))}
                onClick={() => navigate(`/sky/${c.id}`)}
                className="group inline-flex cursor-pointer items-center gap-2 py-1 text-[var(--text-primary)] transition focus-visible:outline-none"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--star)] transition group-hover:shadow-[0_0_12px_rgba(242,196,109,0.95)]" />
                <span className="font-serif-display text-[18px] font-semibold tracking-[0.08em] transition group-hover:text-[var(--star)] md:text-[20px]">
                  {c.title}
                </span>
              </button>
              {/* Unboxed fade-in single line caption */}
              <div
                className={`pointer-events-none mt-1 hidden max-w-[230px] text-center text-[12.5px] leading-snug text-[var(--text-muted)] transition-opacity duration-200 md:block ${
                  active ? 'opacity-100' : 'opacity-0'
                }`}
              >
                约 {mins} 分钟 · {summary}
              </div>
            </div>
          );
        })}
      </div>

      {/* Center Brand Title Straddling the Horizon Line */}
      <div className="pointer-events-none absolute inset-x-0 top-1/2 z-20 flex -translate-y-1/2 flex-col items-center px-4 text-center">
        <div className="label-mono mb-3 text-[var(--text-muted)]">PHILOSOPHY · SKY</div>
        <h1
          className="font-serif-display pl-[0.2em] text-[clamp(44px,6vw,74px)] font-bold leading-none tracking-[0.2em] text-[var(--text-primary)]"
          style={{ textShadow: '0 0 36px rgba(5, 7, 15, 0.95)' }}
        >
          星空心灵
        </h1>
        <div className="label-mono mt-3 text-[var(--accent-sea)]/80">PSYCHOLOGY · SEA</div>
      </div>

      {/* Sea Ism Anchors */}
      <div className="absolute inset-x-0 bottom-[26%] z-20 flex flex-wrap justify-center gap-6 px-4 md:inset-0 md:block md:p-0">
        {SEA_ANCHORS.map((s) => {
          const summary = manifestById.get(s.id)?.summary ?? s.summary;
          const mins = manifestById.get(s.id)?.estimatedMinutes ?? s.estimatedMinutes;
          const active = hoveredId === s.id;
          return (
            <div
              key={s.id}
              className="flex flex-col items-center md:absolute md:-translate-x-1/2"
              style={{ left: s.posPct.left, top: s.posPct.top }}
            >
              <button
                type="button"
                data-testid={`cover-sea-${s.id}`}
                onMouseEnter={() => setHoveredId(s.id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === s.id ? null : prev))}
                onFocus={() => setHoveredId(s.id)}
                onBlur={() => setHoveredId((prev) => (prev === s.id ? null : prev))}
                onClick={() => navigate(`/sea/${s.id}`)}
                className="group inline-flex cursor-pointer items-center gap-2 py-1 text-[var(--text-primary)] transition focus-visible:outline-none"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-sea)] transition group-hover:shadow-[0_0_12px_rgba(111,214,210,0.95)]" />
                <span className="font-serif-display text-[18px] font-semibold tracking-[0.08em] text-[#cdebe9] transition group-hover:text-[var(--accent-sea)] md:text-[20px]">
                  {s.title}
                </span>
              </button>
              <div
                className={`pointer-events-none mt-1 hidden max-w-[230px] text-center text-[12.5px] leading-snug text-[var(--text-muted)] transition-opacity duration-200 md:block ${
                  active ? 'opacity-100' : 'opacity-0'
                }`}
              >
                {s.depthLabel} · 约 {mins} 分钟 · {summary}
              </div>
            </div>
          );
        })}
      </div>

      {/* Single Focal CTA + Subtle Sea Cue */}
      <div className="absolute inset-x-0 bottom-16 z-20 flex flex-col items-center gap-4 px-4 md:bottom-8">
        <button
          type="button"
          data-testid="cover-primary-cta"
          onClick={() => navigate('/sky/existentialism')}
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[var(--star)] px-7 text-[14px] font-semibold text-[var(--text-on-accent)] glow-star transition duration-200 hover:brightness-105 active:scale-[0.98]"
        >
          <span>进入星海</span>
        </button>

        <button
          type="button"
          data-testid="enter-sea-btn"
          onClick={() => triggerWorldSwitch('sea', navigate, '/sea/psychoanalysis')}
          className="label-mono inline-flex cursor-pointer items-center gap-2 text-[var(--text-muted)] transition hover:text-[var(--accent-sea)]"
        >
          <ArrowDown className="h-3.5 w-3.5 text-[var(--accent-sea)]" strokeWidth={1.5} />
          <span>向下 · 心理学深海</span>
        </button>
      </div>
    </main>
  );
}
