import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import type { Manifest } from '@starlight/schema';
import { TopHudBar, triggerWorldSwitch } from '../components/TopHudBar';
import { AstrolabeRing, EmblemDraw } from '../components/art';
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
  summary: string;
  estimatedMinutes: number;
  // Coordinates in 1200x400 upper-sky SVG canvas (aligned symmetrically to 22% / 50% / 78%)
  stars: Array<[number, number, number]>;
  edges: Array<[number, number]>;
  leftPct: number;
}

const SKY_CONSTELLATIONS: SkyConstellationDef[] = [
  {
    id: 'existentialism',
    title: '存在主义',
    summary: '存在先于本质：人在无预设剧本的世界亲手定义自己。',
    estimatedMinutes: 25,
    stars: [
      [212, 168, 2.2],
      [304, 180, 1.9],
      [246, 232, 2.6],
      [266, 226, 2.9],
      [286, 218, 2.4],
      [230, 300, 1.8],
      [316, 294, 2.1],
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
    leftPct: 22,
  },
  {
    id: 'stoicism',
    title: '斯多葛主义',
    summary: '在风暴之中守住内在判断主权，区分可控与不可控。',
    estimatedMinutes: 25,
    stars: [
      [518, 286, 1.9],
      [558, 258, 2.3],
      [600, 274, 2.8],
      [642, 258, 2.3],
      [682, 286, 1.9],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
    leftPct: 50,
  },
  {
    id: 'nihilism',
    title: '虚无主义',
    summary: '凝视旧意义退场之后的虚空，重估一切价值的起点。',
    estimatedMinutes: 25,
    stars: [
      [936, 162, 2.5],
      [936, 224, 2.8],
      [866, 212, 1.9],
      [1006, 236, 1.9],
      [924, 304, 2.1],
    ],
    edges: [
      [0, 1],
      [1, 4],
      [2, 1],
      [1, 3],
    ],
    leftPct: 78,
  },
];

const SEA_ANCHORS = [
  {
    id: 'behaviorism',
    title: '行为主义',
    depthLabel: '浅海 0–50m',
    summary: '从刺激、反应与强化程序拆解可观测的习惯回路。',
    estimatedMinutes: 20,
    leftPct: 22,
  },
  {
    id: 'positive-psychology',
    title: '积极心理学',
    depthLabel: '阳光层 50–200m',
    summary: '研究心流、品格优势与让人蓬勃生长的实证条件。',
    estimatedMinutes: 25,
    leftPct: 50,
  },
  {
    id: 'psychoanalysis',
    title: '精神分析',
    depthLabel: '深渊 1000m+',
    summary: '潜入意识水面之下，辨认潜意识冲突、梦与防御机制。',
    estimatedMinutes: 30,
    leftPct: 78,
  },
];

export function CoverPage({ manifest, onOpenSearch }: CoverPageProps) {
  const navigate = useNavigate();
  const lastRead = useUserStore((s) => s.lastRead);
  const scrollLockRef = useRef(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [idleEnhanced, setIdleEnhanced] = useState(false);
  const [pointerOffset, setPointerOffset] = useState({ x: 0, y: 0 });
  const [staticFallbackNotice, setStaticFallbackNotice] = useState<string | null>(null);

  const seaWallpaper = getIsmArt('psychoanalysis')?.desktopWallpaperUrl ?? '';

  // Static poster first; defer WebGL probe, parallax, and idle particles so initial load stays TBT=0 (§5.1)
  useEffect(() => {
    const reduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    if (reduced) {
      setStaticFallbackNotice('已遵循「减少动态效果」设置，封面以静态底图展示。');
      return;
    }

    let cancelled = false;
    const probeAndEnhance = () => {
      if (cancelled) return;
      const cap = detectWebGLCapability();
      if (!cap.supported) {
        setStaticFallbackNotice('当前设备已启用静态底图模式，不影响正常阅读。');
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
    }, 600);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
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
    if (!idleEnhanced) return;
    const nx = (e.clientX / window.innerWidth - 0.5) * 2;
    const ny = (e.clientY / window.innerHeight - 0.5) * 2;
    setPointerOffset({ x: nx * 8, y: ny * 6 });
  };

  return (
    <>
      <TopHudBar mode="cover" onOpenSearch={onOpenSearch} />
      <main
        onMouseMove={handleMouseMove}
        className="relative h-screen min-h-[700px] w-full overflow-hidden bg-[var(--bg-sky-obsidian)] text-[var(--text-primary)]"
      >
        {/* Upper 50% Sky Hemisphere (Art-pack Sky Gradient) */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-1/2"
          style={{ background: 'var(--bg-sky-gradient)' }}
        >
          {/* Subtle Ambient Astrolabe Ring (right upper corner) */}
          <AstrolabeRing
            size={420}
            opacity={0.2}
            className={`absolute -right-24 -top-24 ${idleEnhanced ? '' : '!animate-none'}`}
          />

        {/* Sky Constellations SVG (visual lines & stars, synchronized with interactive hotspot buttons below) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 400"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full transition-transform duration-300 ease-[var(--ease-standard)]"
          style={{
            transform: idleEnhanced
              ? `translate3d(${pointerOffset.x * 0.6}px, ${pointerOffset.y * 0.5}px, 0)`
              : undefined,
          }}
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
                    stroke="#D9A441"
                    strokeOpacity={active ? 0.78 : 0.34}
                    strokeWidth={active ? 1.1 : 0.7}
                  />
                ))}
                {c.stars.map(([x, y, r], idx) => (
                  <circle
                    key={idx}
                    cx={x}
                    cy={y}
                    r={active ? r * 1.25 : r}
                    fill={active ? '#F2DCA8' : '#E8C47A'}
                    opacity={active ? 1 : 0.86}
                    className={idleEnhanced ? 'animate-twinkle' : ''}
                    style={idleEnhanced ? { animationDelay: `${(idx * 0.55) % 3.2}s` } : undefined}
                  />
                ))}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Lower 50% Sea Hemisphere (Art-pack Sea Gradient + Static Poster Iceberg Layers) */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 overflow-hidden"
        style={{ background: 'var(--bg-sea-gradient)' }}
      >
        {/* Static Poster First — Sea Iceberg Backdrop */}
        {seaWallpaper && (
          <img
            src={seaWallpaper}
            alt=""
            aria-hidden="true"
            className="h-full w-full object-cover object-center opacity-30 transition-transform duration-300 ease-[var(--ease-standard)]"
            style={{
              transform: idleEnhanced
                ? `scale(1.03) translate3d(${-pointerOffset.x * 0.7}px, ${-pointerOffset.y * 0.5}px, 0)`
                : undefined,
              maskImage:
                'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.75) 28%, rgba(0,0,0,0.55) 100%)',
              WebkitMaskImage:
                'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.75) 28%, rgba(0,0,0,0.55) 100%)',
            }}
          />
        )}

        {/* Three Subtle Bathymetric Depth Contours */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-[26%] border-t border-dashed border-[var(--gold-hairline)] opacity-50"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-[56%] border-t border-dashed border-[var(--gold-hairline)] opacity-40"
        />
      </div>

      {/* Unified Engraving + Film Grain Overlay (DESIGN.md 4.2) */}
      <div className="wallpaper-engraving-overlay z-[5]" aria-hidden="true" />
      <div className="wallpaper-grain-overlay z-[5]" aria-hidden="true" />

      {/* 1px Luminous Horizon Waterline at Exact 50% */}
      <div
        data-testid="cover-horizon-line"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 z-10 h-px -translate-y-1/2"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(217,164,65,0.35) 22%, rgba(242,220,168,0.85) 50%, rgba(217,164,65,0.35) 78%, transparent 100%)',
          boxShadow: '0 0 18px rgba(217, 164, 65, 0.28)',
        }}
      />

      {/* Brand Title Strictly ABOVE the Horizon Line (>= 48px clear gap even on 1366x768) */}
      <section
        data-testid="cover-hero-header"
        className="pointer-events-none absolute inset-x-0 top-[8.5%] z-20 flex flex-col items-center px-6 text-center"
      >
        <EmblemDraw ismId="mark" size={40} duration={900} stagger={140} className="mb-1.5 opacity-90" />
        {/* The ONE and ONLY English Eyebrow permitted across the entire site (Project Book §3.4) */}
        <div className="font-mono text-[14px] uppercase tracking-[0.26em] text-[var(--accent-gold-light)]">
          STARLIGHT MIND · AN ATLAS OF THOUGHT
        </div>
        <h1
          data-testid="cover-title"
          className="font-serif-display mt-2 pl-[0.24em] text-[clamp(44px,4.8vw,72px)] font-bold leading-none tracking-[0.24em] text-[var(--text-ivory)]"
        >
          星空心灵
        </h1>
        <p className="mt-2.5 text-[15px] text-[var(--text-secondary)]">
          哲学在星空，心理学在深海 · 用 10 分钟读懂一个主义
        </p>
      </section>

      {/* Upper Sky 3-Column Equal-Spaced Interactive Constellation Hotspots (22% / 50% / 78%) */}
      <nav
        aria-label="哲学星空三个主义"
        className="absolute inset-x-0 bottom-[52.5%] z-20 mx-auto grid max-w-[1200px] grid-cols-3 items-end gap-4 px-8"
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
                className="group inline-flex cursor-pointer flex-col items-center gap-1 rounded-[var(--radius-control)] px-4 py-2 transition duration-200 hover:bg-[var(--gold-veil)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
              >
                {art && (
                  <img
                    src={art.emblemUrl}
                    alt=""
                    aria-hidden="true"
                    className="h-6 w-6 opacity-85 transition group-hover:opacity-100"
                  />
                )}
                <span className="font-serif-display text-[20px] font-semibold tracking-[0.12em] text-[var(--text-primary)] transition group-hover:text-[var(--gold-bright)]">
                  {c.title}
                </span>
                <span className="text-[14px] text-[var(--text-muted)]">哲学星空</span>
              </button>
            </div>
          );
        })}
      </nav>

      {/* Lower Sea 3-Column Equal-Spaced Interactive Depth Anchors (22% / 50% / 78%) */}
      <nav
        aria-label="心理学深海三个主义"
        className="absolute inset-x-0 top-[53.5%] z-20 mx-auto grid max-w-[1200px] grid-cols-3 items-start gap-4 px-8"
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
                className="group inline-flex cursor-pointer flex-col items-center gap-1 rounded-[var(--radius-control)] px-4 py-2 transition duration-200 hover:bg-[var(--gold-veil)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
              >
                {art && (
                  <img
                    src={art.emblemUrl}
                    alt=""
                    aria-hidden="true"
                    className="h-6 w-6 opacity-85 transition group-hover:opacity-100"
                  />
                )}
                <span className="font-serif-display text-[20px] font-semibold tracking-[0.12em] text-[var(--text-primary)] transition group-hover:text-[var(--gold-bright)]">
                  {s.title}
                </span>
                <span className="text-[14px] text-[var(--text-muted)]">{s.depthLabel}</span>
              </button>
            </div>
          );
        })}
      </nav>

      {/* Calm Floating Hover Preview Strip (Summary + Estimated Reading Time, zero vertical collision) */}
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
            className="pointer-events-none absolute inset-x-0 bottom-24 z-20 flex justify-center px-6"
          >
            <div className="folio-card max-w-[640px] rounded-[var(--radius-control)] px-5 py-2.5 text-center text-[14px] text-[var(--text-primary)]">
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

      {/* Bottom Single Primary CTA («开始阅读») + Optional Resume Last Read Link + Static Fallback Notice */}
      <div className="absolute inset-x-0 bottom-8 z-20 flex flex-col items-center gap-3 px-6">
        <div className="flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            data-testid="cover-primary-cta"
            onClick={() => navigate('/sky/existentialism')}
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-8 text-[15px] font-semibold text-[var(--text-on-accent)] transition duration-200 ease-[var(--ease-standard)] hover:bg-[var(--accent-gold-light)] glow-cta-hover active:scale-[0.98]"
          >
            <span>开始阅读</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </button>

          {lastRead && (
            <button
              type="button"
              data-testid="cover-continue-reading-btn"
              onClick={() => navigate(lastRead.path)}
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--bg-panel)] px-5 text-[14px] text-[var(--text-primary)] backdrop-blur-md transition hover:border-[var(--accent-gold)] hover:bg-[var(--gold-veil)]"
            >
              <BookOpen className="h-4 w-4 text-[var(--accent-gold-light)]" strokeWidth={1.5} />
              <span>继续上次阅读：{lastRead.title}</span>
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
      </main>
    </>
  );
}
