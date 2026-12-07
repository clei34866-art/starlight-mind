import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Box, Compass } from 'lucide-react';
import type { Manifest } from '@starlight/schema';
import { CoverStarSeaBackdrop } from '../components/CoverStarSeaBackdrop';
import { TopHudBar, triggerWorldSwitch } from '../components/TopHudBar';
import { EmblemDraw } from '../components/art';
import { dataProvider } from '../data/provider';
import { useUserStore } from '../store/useUserStore';
import { getIsmArt } from '../utils/artPack';
import { detectWebGLCapability } from '../utils/webglSupport';

interface CoverPageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

interface SkyConstellationDef {
  id: string;
  title: string;
  tagline: string;
  summary: string;
  estimatedMinutes: number;
  // Coordinates in 1200x400 upper-sky SVG canvas (aligned symmetrically to ~22% / 50% / 78%)
  stars: Array<[number, number, number]>;
  edges: Array<[number, number]>;
  dropX: number;
  dropTopY: number;
}

const SKY_CONSTELLATIONS: SkyConstellationDef[] = [
  {
    id: 'existentialism',
    title: '存在主义',
    tagline: '自由与荒诞',
    summary: '存在先于本质：人在无预设剧本的世界亲手定义自己。',
    estimatedMinutes: 25,
    stars: [
      [210, 146, 2.2],
      [304, 158, 1.9],
      [246, 208, 2.6],
      [266, 202, 3.0],
      [286, 194, 2.4],
      [230, 266, 1.8],
      [314, 260, 2.1],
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
    dropX: 266,
    dropTopY: 235,
  },
  {
    id: 'stoicism',
    title: '斯多葛主义',
    tagline: '控制二分法',
    summary: '在风暴之中守住内在判断主权，区分可控与不可控。',
    estimatedMinutes: 25,
    stars: [
      [518, 268, 1.9],
      [558, 244, 2.3],
      [600, 258, 3.0],
      [642, 244, 2.3],
      [682, 268, 1.9],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
    dropX: 600,
    dropTopY: 264,
  },
  {
    id: 'nihilism',
    title: '虚无主义',
    tagline: '价值重估',
    summary: '凝视旧意义退场之后的虚空，重估一切价值的起点。',
    estimatedMinutes: 25,
    stars: [
      [936, 142, 2.5],
      [936, 202, 3.0],
      [868, 190, 1.9],
      [1004, 214, 1.9],
      [924, 272, 2.1],
    ],
    edges: [
      [0, 1],
      [1, 4],
      [2, 1],
      [1, 3],
    ],
    dropX: 936,
    dropTopY: 276,
  },
];

const SEA_ANCHORS = [
  {
    id: 'behaviorism',
    title: '行为主义',
    depthLabel: '浅海 0–50m',
    summary: '从刺激、反应与强化程序拆解可观测的习惯回路。',
    estimatedMinutes: 20,
  },
  {
    id: 'positive-psychology',
    title: '积极心理学',
    depthLabel: '阳光层 50–200m',
    summary: '研究心流、品格优势与让人蓬勃生长的实证条件。',
    estimatedMinutes: 25,
  },
  {
    id: 'psychoanalysis',
    title: '精神分析',
    depthLabel: '深渊 1000m+',
    summary: '潜入意识水面之下，辨认潜意识冲突、梦与防御机制。',
    estimatedMinutes: 30,
  },
];

export function CoverPage({ manifest, onOpenSearch }: CoverPageProps) {
  const navigate = useNavigate();
  const lastRead = useUserStore((s) => s.lastRead);
  const scrollLockRef = useRef(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [idleEnhanced, setIdleEnhanced] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
      : false,
  );
  const [pointerOffset, setPointerOffset] = useState({ x: 0, y: 0 });
  const [staticFallbackNotice, setStaticFallbackNotice] = useState<string | null>(null);

  // Static frame first; defer WebGL probe & mouse parallax so initial load stays responsive (§5.1)
  useEffect(() => {
    const reduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    setReducedMotion(reduced);
    if (reduced) {
      setStaticFallbackNotice('已遵循「减少动态效果」设置，封面以静态底图展示。');
      return;
    }

    let cancelled = false;
    const probeAndEnhance = () => {
      if (cancelled) return;
      const cap = detectWebGLCapability();
      if (!cap.supported) {
        setStaticFallbackNotice('当前设备已启用静谧底图模式，不影响正常阅读。');
        return;
      }
      setIdleEnhanced(true);
    };

    const timer = window.setTimeout(() => {
      const win = window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      };
      if (typeof win.requestIdleCallback === 'function') {
        win.requestIdleCallback(probeAndEnhance, { timeout: 1000 });
      } else {
        probeAndEnhance();
      }
    }, 500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (window.innerWidth < 768) return;
      if (scrollLockRef.current || Math.abs(e.deltaY) < 42) return;
      scrollLockRef.current = true;
      if (e.deltaY < 0) {
        triggerWorldSwitch('sky', navigate, '/sky/existentialism');
      } else {
        triggerWorldSwitch('sea', navigate, '/sea/psychoanalysis');
      }
      window.setTimeout(() => {
        scrollLockRef.current = false;
      }, 1250);
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, [navigate]);

  const manifestById = new Map((manifest?.isms ?? []).map((m) => [m.id, m]));

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (!idleEnhanced || reducedMotion) return;
    const nx = (e.clientX / window.innerWidth - 0.5) * 2;
    const ny = (e.clientY / window.innerHeight - 0.5) * 2;
    setPointerOffset({ x: nx * 8, y: ny * 6 });
  };

  return (
    <>
      <TopHudBar mode="cover" onOpenSearch={onOpenSearch} />

      <main
        onMouseMove={handleMouseMove}
        className="relative min-h-screen w-full overflow-x-hidden bg-[#040712] text-[var(--text-primary)] md:h-screen md:min-h-[720px] md:overflow-hidden"
      >
        {/* Scheme A: Continuous Real-Time Dual-World Star-Sea Astrolabe + Waterline Reflections */}
        <CoverStarSeaBackdrop
          hoveredId={hoveredId}
          pointerOffset={pointerOffset}
          reducedMotion={reducedMotion}
        />

        {/* Delicate Film Grain Overlay */}
        <div className="wallpaper-grain-overlay z-[5]" aria-hidden="true" />

        {/* Desktop Upper 50% Interactive SVG Constellation Layer */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden md:absolute md:inset-x-0 md:top-0 md:z-10 md:block md:h-1/2"
        >
          <svg
            viewBox="0 0 1200 400"
            preserveAspectRatio="xMidYMid slice"
            className="h-full w-full transition-transform duration-300 ease-[var(--ease-standard)]"
            style={{
              transform: idleEnhanced
                ? `translate3d(${pointerOffset.x * 0.5}px, ${pointerOffset.y * 0.4}px, 0)`
                : undefined,
            }}
          >
            <defs>
              <radialGradient id="star-halo-grad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#F2DCA8" stopOpacity="0.65" />
                <stop offset="50%" stopColor="#D9A441" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#D9A441" stopOpacity="0" />
              </radialGradient>
            </defs>
            {SKY_CONSTELLATIONS.map((c) => {
              const active = hoveredId === c.id;
              return (
                <g key={c.id}>
                  {/* Vertical anchor guide hairline descending into the plaque */}
                  <line
                    x1={c.dropX}
                    y1={c.dropTopY}
                    x2={c.dropX}
                    y2={352}
                    stroke="#D9A441"
                    strokeDasharray="2 5"
                    strokeOpacity={active ? 0.55 : 0.18}
                    strokeWidth={0.85}
                  />
                  {c.edges.map(([a, b], idx) => (
                    <line
                      key={idx}
                      x1={c.stars[a][0]}
                      y1={c.stars[a][1]}
                      x2={c.stars[b][0]}
                      y2={c.stars[b][1]}
                      stroke="#E8C47A"
                      strokeOpacity={active ? 0.85 : 0.42}
                      strokeWidth={active ? 1.2 : 0.75}
                    />
                  ))}
                  {c.stars.map(([x, y, r], idx) => (
                    <g key={idx}>
                      {r >= 2.5 && (
                        <circle
                          cx={x}
                          cy={y}
                          r={active ? r * 4.8 : r * 3.6}
                          fill="url(#star-halo-grad)"
                          opacity={active ? 0.95 : 0.68}
                        />
                      )}
                      <circle
                        cx={x}
                        cy={y}
                        r={active ? r * 1.28 : r}
                        fill={active ? '#FAF3E3' : '#F2DCA8'}
                        opacity={active ? 1 : 0.9}
                        className={idleEnhanced ? 'animate-twinkle' : ''}
                        style={idleEnhanced ? { animationDelay: `${(idx * 0.55) % 3.2}s` } : undefined}
                      />
                    </g>
                  ))}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Single Responsive DOM Flow (vertical flex stack on mobile; md:contents restores exact 50/50 placement on desktop) */}
        <div className="relative z-20 flex flex-col gap-5 px-5 pb-12 pt-20 md:contents">
          {/* Top Brand Masthead */}
          <section
            data-testid="cover-hero-header"
            className="pointer-events-none flex flex-col items-center text-center md:absolute md:inset-x-0 md:top-[7.5%] md:z-20 md:px-6"
          >
            <div className="mb-1.5 flex items-center gap-3">
              <span aria-hidden="true" className="hidden h-px w-12 bg-[var(--accent-gold)]/45 sm:inline-block" />
              <EmblemDraw ismId="mark" size={40} duration={900} stagger={140} className="opacity-95" />
              <span aria-hidden="true" className="hidden h-px w-12 bg-[var(--accent-gold)]/45 sm:inline-block" />
            </div>

            {/* The ONE and ONLY English Eyebrow permitted across the entire site (Project Book §3.4) */}
            <div className="font-mono text-[14px] uppercase tracking-[0.26em] text-[var(--accent-gold-light)]">
              STARLIGHT MIND · AN ATLAS OF THOUGHT
            </div>
            <h1
              data-testid="cover-title"
              className="font-serif-display cover-title-sheen mt-2 pl-[0.22em] text-[clamp(40px,4.6vw,68px)] font-bold leading-none tracking-[0.22em]"
            >
              星空心灵
            </h1>
            <p className="mt-2.5 text-[15px] text-[var(--text-secondary)]">
              哲学在星空，心理学在深海 · 用 10 分钟读懂一个主义
            </p>
          </section>

          {/* Upper Sky 3 Interactive Museum Plaques */}
          <nav
            aria-label="哲学星空三个主义"
            className="grid grid-cols-1 gap-3 md:absolute md:inset-x-0 md:bottom-[53.5%] md:z-20 md:mx-auto md:max-w-[1160px] md:grid-cols-3 md:items-end md:gap-6 md:px-10"
          >
            {SKY_CONSTELLATIONS.map((c) => {
              const art = getIsmArt(c.id);
              return (
                <div key={c.id} className="flex flex-col items-center text-center">
                  <button
                    type="button"
                    data-testid={`cover-sky-${c.id}`}
                    onMouseEnter={() => setHoveredId(c.id)}
                    onMouseLeave={() => setHoveredId((prev) => (prev === c.id ? null : prev))}
                    onFocus={() => setHoveredId(c.id)}
                    onBlur={() => setHoveredId((prev) => (prev === c.id ? null : prev))}
                    onClick={() => navigate(`/sky/${c.id}`)}
                    className="plaque-glass group inline-flex w-full max-w-[300px] cursor-pointer items-center justify-center gap-3 rounded-[var(--radius-control)] border border-[var(--gold-hairline)] bg-[#060B1C]/62 px-4 py-2.5 backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:border-[var(--accent-gold)] hover:bg-[#0B122C]/78 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] md:w-auto md:min-w-[216px] md:flex-col md:gap-1 md:px-5 md:py-2.5"
                  >
                    {art && (
                      <img
                        src={art.emblemUrl}
                        alt=""
                        aria-hidden="true"
                        className="h-6 w-6 shrink-0 opacity-90 transition group-hover:scale-105 group-hover:opacity-100"
                      />
                    )}
                    <div className="flex flex-col items-start md:items-center">
                      <span className="font-serif-display text-[20px] font-semibold tracking-[0.12em] text-[var(--text-ivory)] transition group-hover:text-[var(--gold-bright)]">
                        {c.title}
                      </span>
                      <span className="text-[14px] text-[var(--text-muted)]">
                        哲学星空 · {c.tagline}
                      </span>
                    </div>
                  </button>
                </div>
              );
            })}
          </nav>

          {/* Horizon Waterline & Centerpiece Axis Label (exact 50% on desktop) */}
          <div
            data-testid="cover-horizon-line"
            className="pointer-events-none relative z-20 flex items-center justify-center py-1 md:absolute md:inset-x-0 md:top-1/2 md:-translate-y-1/2 md:py-0"
          >
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(217,164,65,0.38) 22%, rgba(242,220,168,0.86) 50%, rgba(124,218,212,0.42) 78%, transparent 100%)',
                boxShadow: '0 0 18px rgba(217, 164, 65, 0.25)',
              }}
            />
            <span className="relative rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] bg-[#050C1A]/88 px-4 py-0.5 text-[14px] tracking-[0.12em] text-[var(--accent-gold-light)] shadow-lg backdrop-blur-md">
              ✦ 星空 · 哲学 ｜ 深海 · 心理学 ✦
            </span>
          </div>

          {/* Lower Sea 3 Interactive Depth Plaques */}
          <nav
            aria-label="心理学深海三个主义"
            className="grid grid-cols-1 gap-3 md:absolute md:inset-x-0 md:top-[54.5%] md:z-20 md:mx-auto md:max-w-[1160px] md:grid-cols-3 md:items-start md:gap-6 md:px-10"
          >
            {SEA_ANCHORS.map((s) => {
              const art = getIsmArt(s.id);
              return (
                <div key={s.id} className="flex flex-col items-center text-center">
                  <button
                    type="button"
                    data-testid={`cover-sea-${s.id}`}
                    onMouseEnter={() => setHoveredId(s.id)}
                    onMouseLeave={() => setHoveredId((prev) => (prev === s.id ? null : prev))}
                    onFocus={() => setHoveredId(s.id)}
                    onBlur={() => setHoveredId((prev) => (prev === s.id ? null : prev))}
                    onClick={() => navigate(`/sea/${s.id}`)}
                    className="plaque-glass group inline-flex w-full max-w-[300px] cursor-pointer items-center justify-center gap-3 rounded-[var(--radius-control)] border border-[var(--gold-hairline)] bg-[#04151E]/64 px-4 py-2.5 backdrop-blur-md transition duration-200 hover:translate-y-0.5 hover:border-[var(--accent-gold)] hover:bg-[#06202C]/78 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] md:w-auto md:min-w-[216px] md:flex-col md:gap-1 md:px-5 md:py-2.5"
                  >
                    {art && (
                      <img
                        src={art.emblemUrl}
                        alt=""
                        aria-hidden="true"
                        className="h-6 w-6 shrink-0 opacity-90 transition group-hover:scale-105 group-hover:opacity-100"
                      />
                    )}
                    <div className="flex flex-col items-start md:items-center">
                      <span className="font-serif-display text-[20px] font-semibold tracking-[0.12em] text-[var(--text-ivory)] transition group-hover:text-[var(--gold-bright)]">
                        {s.title}
                      </span>
                      <span className="text-[14px] text-[var(--text-muted)]">{s.depthLabel}</span>
                    </div>
                  </button>
                </div>
              );
            })}
          </nav>

          {/* Calm Floating Hover Preview Strip (desktop bottom gap between sea plaques & CTA dock) */}
          {(() => {
            if (!hoveredId) return null;
            const item =
              SKY_CONSTELLATIONS.find((c) => c.id === hoveredId) ??
              SEA_ANCHORS.find((s) => s.id === hoveredId);
            if (!item) return null;
            const summary = manifestById.get(item.id)?.summary ?? item.summary;
            const mins = manifestById.get(item.id)?.estimatedMinutes ?? item.estimatedMinutes;
            return (
              <div
                data-testid="cover-hover-preview"
                aria-live="polite"
                className="pointer-events-none hidden justify-center px-6 md:absolute md:inset-x-0 md:bottom-[92px] md:z-20 md:flex"
              >
                <div className="folio-card max-w-[660px] rounded-[var(--radius-control)] px-5 py-2.5 text-center text-[14px] text-[var(--text-primary)]">
                  <span className="font-serif-display font-semibold text-[var(--accent-gold-light)]">
                    {item.title}
                  </span>
                  <span className="mx-2 text-[var(--text-muted)]">·</span>
                  <span>
                    预计阅读 <span className="num text-[var(--accent-gold-light)]">{mins}</span> 分钟
                  </span>
                  <span className="mx-2 text-[var(--text-muted)]">·</span>
                  <span className="text-[var(--text-secondary)]">{summary}</span>
                </div>
              </div>
            );
          })()}

          {/* Flagship Bottom Action Dock (Surfaces 3D Star-Sea, 6 3D Installations & Reading Entry) */}
          <div className="z-20 flex flex-col items-center gap-3 pt-2 md:absolute md:inset-x-0 md:bottom-7 md:px-6 md:pt-0">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                data-testid="cover-primary-cta"
                onClick={() => navigate('/sky/existentialism')}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-7 text-[15px] font-semibold text-[var(--text-on-accent)] transition duration-200 ease-[var(--ease-standard)] hover:bg-[var(--accent-gold-light)] glow-cta-hover active:scale-[0.98]"
              >
                <span>开始阅读</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </button>

              <button
                type="button"
                data-testid="cover-universe-cta"
                onMouseEnter={() => {
                  void dataProvider.getUniverse();
                  void import('./UniversePage');
                }}
                onClick={() => navigate('/universe')}
                className="plaque-glass inline-flex h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[#060E1F]/76 px-5 text-[14px] font-medium text-[var(--text-primary)] backdrop-blur-md transition hover:border-[var(--accent-gold)] hover:bg-[var(--gold-veil)]"
              >
                <Compass className="h-4 w-4 text-[var(--accent-gold-light)]" strokeWidth={1.5} />
                <span>3D 全景星海</span>
              </button>

              <button
                type="button"
                data-testid="cover-installations-cta"
                onMouseEnter={() => {
                  void import('./LabPage');
                }}
                onClick={() => navigate('/lab?mode=installations')}
                className="plaque-glass inline-flex h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[#060E1F]/76 px-5 text-[14px] font-medium text-[var(--text-primary)] backdrop-blur-md transition hover:border-[var(--accent-gold)] hover:bg-[var(--gold-veil)]"
              >
                <Box className="h-4 w-4 text-[var(--accent-gold-light)]" strokeWidth={1.5} />
                <span>6 座 3D 思想装置</span>
              </button>

              {lastRead && (
                <button
                  type="button"
                  data-testid="cover-continue-reading-btn"
                  onClick={() => navigate(lastRead.path)}
                  className="plaque-glass inline-flex h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[#060E1F]/68 px-5 text-[14px] text-[var(--text-secondary)] backdrop-blur-md transition hover:border-[var(--accent-gold-border)] hover:text-[var(--text-primary)]"
                >
                  <BookOpen className="h-4 w-4 text-[var(--accent-gold-light)]" strokeWidth={1.5} />
                  <span>继续阅读：{lastRead.title}</span>
                </button>
              )}
            </div>

            {staticFallbackNotice && (
              <p
                data-testid="cover-static-fallback-notice"
                role="status"
                className="rounded-[var(--radius-tag)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1 text-[14px] text-[var(--text-secondary)]"
              >
                {staticFallbackNotice}
              </p>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
