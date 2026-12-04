import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { IsmData, KnowledgeNode, Manifest, WorldId } from '@starlight/schema';
import { loadIsmCached, preloadGraphChunk } from '../data/provider';
import { READING_PATHS_V2 } from '../data/readingPathsV2';
import { useUserStore } from '../store/useUserStore';
import { recordHeroBurst } from '../utils/burstBridge';
import { pickTenMinutePrimer } from '../utils/ismHelpers';
import { HeroPageSkeleton } from './PageSkeletons';
import { TopHudBar } from './TopHudBar';
import { WallpaperStage } from './WallpaperStage';

interface IsmHeroShellProps {
  world: WorldId;
  ism: IsmData | null;
  activeIsmId?: string;
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

const WORLD_ORDER: Record<WorldId, Record<string, number>> = {
  sky: { existentialism: 1, stoicism: 2, nihilism: 3 },
  sea: { psychoanalysis: 1, 'positive-psychology': 2, behaviorism: 3 },
};

const TITLE_LINES: Record<string, [string, string]> = {
  existentialism: ['存在', '主义'],
  stoicism: ['斯多葛', '主义'],
  nihilism: ['虚无', '主义'],
  psychoanalysis: ['精神', '分析'],
  'positive-psychology': ['积极', '心理学'],
  behaviorism: ['行为', '主义'],
};

const BURST_SPARKS = Array.from({ length: 24 }, (_, i) => {
  const angleDeg = Math.round((360 / 24) * i + (i % 2 === 0 ? 5 : -5));
  const distPx = 150 + (i % 3) * 115;
  return {
    angleDeg,
    angle: `${angleDeg}deg`,
    distPx,
    dist: `${distPx}px`,
    size: i % 3 === 0 ? 5 : 3.5,
  };
});

export function IsmHeroShell({
  world,
  ism,
  activeIsmId,
  manifest,
  onOpenSearch,
}: IsmHeroShellProps) {
  const navigate = useNavigate();
  const [bursting, setBursting] = useState(false);
  const [pathLevel, setPathLevel] = useState<'beginner' | 'intermediate' | 'primary'>('beginner');
  const burstTimerRef = useRef<number | null>(null);
  const visitedNodeIds = useUserStore((s) => s.visitedNodeIds);

  useEffect(() => {
    setBursting(false);
    return () => {
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
        burstTimerRef.current = null;
      }
    };
  }, [world, ism?.id]);

  const worldIsms = useMemo(() => {
    const order = WORLD_ORDER[world];
    return (manifest?.isms.filter((m) => m.world === world) ?? []).sort(
      (a, b) => (order[a.id] ?? 9) - (order[b.id] ?? 9),
    );
  }, [manifest, world]);

  const otherIsms = useMemo(
    () => (ism ? worldIsms.filter((m) => m.id !== ism.id) : []),
    [worldIsms, ism],
  );

  const primer = useMemo(() => (ism ? pickTenMinutePrimer(ism) : null), [ism]);

  const readingNodes = useMemo(() => {
    if (!ism) return [];
    const byId = new Map(ism.nodes.map((n) => [n.id, n]));
    return (ism.readingPath?.steps ?? [])
      .map((id: string) => byId.get(id))
      .filter((n): n is KnowledgeNode => Boolean(n));
  }, [ism]);

  const isSea = world === 'sea';
  const accentText = isSea ? 'text-[var(--accent-sea)]' : 'text-[var(--star)]';

  if (!ism) {
    return (
      <HeroPageSkeleton
        world={world}
        manifest={manifest}
        activeIsmId={activeIsmId}
        onOpenSearch={onOpenSearch}
      />
    );
  }

  const litCount = ism.nodes.filter((n) => Boolean(visitedNodeIds[n.id])).length;
  const splitLines = TITLE_LINES[ism.id] ?? [ism.title.slice(0, 2), ism.title.slice(2)];

  const handleEnterGraph = () => {
    if (ism.status !== 'ready' || bursting) return;
    void preloadGraphChunk();
    void loadIsmCached(ism.id);

    const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
    const ox = vw * 0.5;
    const oy = vh * 0.5;
    recordHeroBurst({
      ismId: ism.id,
      timestamp: performance.now(),
      originX: ox,
      originY: oy,
      points: BURST_SPARKS.map((sp) => {
        const rad = (sp.angleDeg * Math.PI) / 180;
        return {
          x: ox + Math.cos(rad) * sp.distPx,
          y: oy + Math.sin(rad) * sp.distPx,
        };
      }),
    });

    setBursting(true);
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reduced ? 160 : 680;
    burstTimerRef.current = window.setTimeout(() => {
      navigate(`/${world}/${ism.id}/graph`);
    }, duration);
  };

  const handleQuickScroll = () => {
    const target = document.getElementById('primer-section');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      navigate(`/quick/${ism.id}`);
    }
  };

  // Build unified numbered primer entries (3 concepts + 1 figure + 1 book)
  const primerEntries: { num: string; kind: string; node: KnowledgeNode }[] = [];
  if (primer) {
    primer.concepts.forEach((n, idx) => {
      primerEntries.push({ num: `0${idx + 1}`, kind: 'CONCEPT', node: n });
    });
    if (primer.figure) {
      primerEntries.push({
        num: `0${primerEntries.length + 1}`,
        kind: 'FIGURE',
        node: primer.figure,
      });
    }
    if (primer.book) {
      primerEntries.push({
        num: `0${primerEntries.length + 1}`,
        kind: 'BOOK',
        node: primer.book,
      });
    }
  }

  return (
    <div className="min-h-screen w-full bg-[var(--bg-canvas)] pb-20 text-[var(--text-primary)] md:pb-12">
      <TopHudBar mode="hero" activeWorld={world} onOpenSearch={onOpenSearch} />

      {/* 0.68s Radial Star Burst Transition Overlay */}
      {bursting && (
        <div
          data-testid="hero-burst-overlay"
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 overflow-hidden bg-[#05070f]/92 backdrop-blur-[2px]"
        >
          <div
            className={`animate-star-burst-ring absolute left-1/2 top-1/2 h-[420px] w-[420px] rounded-full border ${
              isSea ? 'border-[#6fd6d2]/65' : 'border-[#f2c46d]/65'
            }`}
          />
          <div
            className={`animate-star-burst-ring absolute left-1/2 top-1/2 h-[220px] w-[220px] rounded-full border-2 ${
              isSea ? 'border-[#bff6fa]/85' : 'border-[#fae0aa]/85'
            }`}
          />
          {BURST_SPARKS.map((sp, idx) => (
            <span
              key={idx}
              className={`animate-star-burst-particle absolute left-1/2 top-1/2 rounded-full ${
                isSea
                  ? 'bg-[#6fd6d2] shadow-[0_0_16px_rgba(111,214,210,0.9)]'
                  : 'bg-[#f2c46d] shadow-[0_0_16px_rgba(242,196,109,0.9)]'
              }`}
              style={
                {
                  width: sp.size,
                  height: sp.size,
                  '--burst-angle': sp.angle,
                  '--burst-dist': sp.dist,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Full-Bleed Editorial Atlas Fold */}
      <section className="relative flex min-h-[88vh] w-full flex-col justify-center overflow-hidden">
        <WallpaperStage
          visual={ism.visual}
          variant="contained"
          mode="fullbleed"
          className="!absolute inset-0 z-0"
        />

        {/* Scattered Distant Stars for Other Isms (Desktop Right Open Field) */}
        {otherIsms.map((other, idx) => {
          const posClass =
            idx === 0 ? 'lg:right-[10vw] lg:top-[22%]' : 'lg:right-[18vw] lg:bottom-[20%]';
          return (
            <button
              key={other.id}
              type="button"
              data-testid={`scattered-ism-${other.id}`}
              onMouseEnter={() => void loadIsmCached(other.id)}
              onClick={() => navigate(`/${world}/${other.id}`)}
              className={`group hidden cursor-pointer items-center gap-3 text-left opacity-60 transition duration-300 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none lg:absolute lg:z-20 lg:flex ${posClass}`}
            >
              <span
                className={`block h-1.5 w-1.5 rounded-full transition duration-300 ${
                  isSea
                    ? 'bg-[var(--accent-sea)] group-hover:scale-125 group-hover:shadow-[0_0_16px_rgba(111,214,210,0.95)]'
                    : 'bg-[var(--star)] group-hover:scale-125 group-hover:shadow-[0_0_16px_rgba(242,196,109,0.95)]'
                }`}
              />
              <span className="flex flex-col">
                <span className="font-serif-display text-[18px] tracking-[0.08em] text-[var(--text-primary)]">
                  {other.title}
                </span>
                <span className="label-mono mt-0.5 text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]">
                  {other.enTitle}
                </span>
              </span>
            </button>
          );
        })}

        {/* Main Left-Aligned Editorial Stack (8vw margin, single focal light CTA) */}
        <div
          className={`relative z-10 w-full px-6 pb-16 pt-28 transition-all duration-[680ms] ease-[cubic-bezier(0.22,1,0.36,1)] md:pl-[8vw] md:pr-12 ${
            bursting ? 'scale-[1.05] opacity-0 blur-[4px]' : 'scale-100 opacity-100'
          }`}
        >
          <div className="max-w-[600px]">
            <div className="label-mono text-[var(--text-muted)]">
              <span className={accentText}>{isSea ? '心理学 · 深海世界' : '哲学 · 星空世界'}</span>
              <span className="mx-2 opacity-40">/</span>
              <span>{ism.enTitle}</span>
            </div>

            <h1 className="font-serif-display mt-5 text-[clamp(56px,7vw,96px)] font-bold leading-[1.03] tracking-[0.04em] text-[var(--text-primary)]">
              <button
                type="button"
                data-testid="hero-giant-title-btn"
                aria-label={`点击巨字「${ism.title}」炸开并进入知识星图`}
                onMouseEnter={() => {
                  void preloadGraphChunk();
                  void loadIsmCached(ism.id);
                }}
                onClick={handleEnterGraph}
                className={`group inline-flex cursor-pointer flex-col text-left transition duration-300 focus-visible:outline-none ${
                  isSea
                    ? 'hover:text-[#e6feff] hover:drop-shadow-[0_0_28px_rgba(111,214,210,0.45)]'
                    : 'hover:text-[#fff7e2] hover:drop-shadow-[0_0_28px_rgba(242,196,109,0.45)]'
                }`}
              >
                <span>{splitLines[0]}</span>
                {splitLines[1] && <span>{splitLines[1]}</span>}
              </button>
            </h1>

            <p className="font-serif-display mt-6 max-w-[28em] text-[17px] leading-[1.78] text-[var(--text-secondary)]">
              {ism.epigraph}
            </p>

            {/* Mono Metrics Row */}
            <div className="num label-mono mt-6 flex flex-wrap items-center gap-2 text-[var(--text-muted)]">
              <span>{ism.nodes.length} NODES</span>
              <span aria-hidden="true">·</span>
              <span>{ism.estimatedMinutes ?? 25} MIN</span>
              <span aria-hidden="true">·</span>
              <span className={accentText}>
                {litCount}/{ism.nodes.length} LIT
              </span>
              {ism.visual.depthMeters && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{ism.visual.depthMeters}</span>
                </>
              )}
            </div>

            {/* Single Primary CTA + Inline Secondary Text Link */}
            <div className="mt-9 flex flex-wrap items-center gap-6">
              <button
                type="button"
                data-testid={isSea ? 'burst-sea-graph-btn' : 'enter-sky-graph-btn'}
                onMouseEnter={() => {
                  void preloadGraphChunk();
                  void loadIsmCached(ism.id);
                }}
                onClick={handleEnterGraph}
                className={`inline-flex h-10 cursor-pointer items-center gap-2.5 rounded-full px-6 text-[14px] font-semibold transition duration-200 hover:brightness-105 active:scale-[0.98] ${
                  isSea
                    ? 'bg-[var(--accent-sea)] text-[#020d14] glow-sea-star'
                    : 'bg-[var(--star)] text-[var(--text-on-accent)] glow-star'
                }`}
              >
                <span>进入星图</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </button>

              <button
                type="button"
                onClick={handleQuickScroll}
                className="cursor-pointer border-b border-[var(--border-subtle)] pb-0.5 text-[14px] text-[var(--text-secondary)] transition hover:border-[var(--text-primary)] hover:text-[var(--text-primary)]"
              >
                或先读 10 分钟速览
              </button>
            </div>

            {/* Mobile Distant Isms Strip */}
            {otherIsms.length > 0 && (
              <div className="mt-8 flex flex-wrap items-center gap-5 lg:hidden">
                {otherIsms.map((other) => (
                  <button
                    key={other.id}
                    type="button"
                    onClick={() => navigate(`/${world}/${other.id}`)}
                    className="inline-flex cursor-pointer items-center gap-2 text-[15px] text-[var(--text-secondary)] opacity-75 transition hover:opacity-100"
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSea ? 'bg-[var(--accent-sea)]' : 'bg-[var(--star)]'
                      }`}
                    />
                    <span className="font-serif-display">{other.title}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Bottom-right Subtle Wallpaper Caption */}
        <div className="label-mono pointer-events-none absolute bottom-6 right-6 z-10 hidden text-[var(--text-muted)] md:block md:right-10">
          {ism.visual.video?.caption ?? `${ism.title} · 全屏动态意象`}
        </div>
      </section>

      {/* Below-the-fold Ledger Content (Hairline Lists, Zero Box Clutter) */}
      <main className="mx-auto w-full max-w-[1280px] px-6 md:px-[8vw]">
        {/* 10 分钟读懂 — Numbered Hairline Ledger */}
        {primerEntries.length > 0 && (
          <section id="primer-section" className="pt-14 md:pt-20">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="label-mono text-[var(--text-muted)]">PRIMER · 10 分钟读懂</div>
                <h2 className="font-serif-display mt-2 text-[24px] font-semibold text-[var(--text-primary)]">
                  进入「{ism.title}」的五个坐标
                </h2>
              </div>
              <button
                type="button"
                onClick={handleEnterGraph}
                className={`inline-flex cursor-pointer items-center gap-1.5 text-[13px] transition hover:underline ${accentText}`}
              >
                <span>查看全部 {ism.nodes.length} 个节点</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>

            <div className="border-t border-[var(--border-subtle)]">
              {primerEntries.map(({ num, kind, node }) => {
                const lit = Boolean(visitedNodeIds[node.id]);
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => navigate(`/${world}/${ism.id}/node/${node.slug}`)}
                    className="group grid w-full cursor-pointer grid-cols-1 items-baseline gap-2 border-b border-[var(--border-subtle)] py-5 text-left transition hover:bg-[var(--bg-hover)] md:grid-cols-[52px_220px_1fr_32px] md:items-center md:gap-6 md:px-3"
                  >
                    <span className={`num text-[13px] ${accentText}`}>{num}</span>

                    <div className="flex items-center gap-2.5">
                      <span className="font-serif-display text-[18px] font-semibold text-[var(--text-primary)] transition group-hover:text-[var(--star)]">
                        {node.title}
                      </span>
                      {lit && (
                        <span
                          title="已点亮"
                          className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${
                            isSea ? 'bg-[var(--accent-sea)]' : 'bg-[var(--star)]'
                          }`}
                        />
                      )}
                    </div>

                    <div className="flex flex-col gap-1 md:flex-row md:items-center md:gap-4">
                      <span className="label-mono shrink-0 text-[var(--text-muted)]">{kind}</span>
                      <span className="line-clamp-1 text-[14px] text-[var(--text-secondary)]">
                        {node.definition}
                      </span>
                    </div>

                    <ArrowRight
                      className="hidden h-4 w-4 justify-self-end text-[var(--text-muted)] transition group-hover:translate-x-1 group-hover:text-[var(--text-primary)] md:block"
                      strokeWidth={1.5}
                    />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Reading Path 2.0 — Hairline Ledger List */}
        {(() => {
          const v2Paths = READING_PATHS_V2[ism.id] ?? [];
          const activePathObj = v2Paths.find((p) => p.level === pathLevel) ?? v2Paths[0];
          const byId = new Map(ism.nodes.map((n) => [n.id, n]));
          const activeStepNodes = activePathObj
            ? activePathObj.stepIds
                .map((id) => byId.get(id))
                .filter((n): n is KnowledgeNode => Boolean(n))
            : readingNodes;

          const progressPct = ism.nodes.length > 0 ? Math.round((litCount / ism.nodes.length) * 100) : 0;

          return (
            <section className="mt-20 pb-12">
              <div className="flex flex-wrap items-end justify-between gap-6">
                <div>
                  <div className="label-mono text-[var(--text-muted)]">
                    READING PATH · 分阶阅读路径
                  </div>
                  <h2 className="font-serif-display mt-2 text-[24px] font-semibold text-[var(--text-primary)]">
                    {activePathObj ? activePathObj.title : '按顺序点亮你的星图'}
                  </h2>
                  {activePathObj && (
                    <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
                      {activePathObj.subtitle}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-6">
                  <button
                    type="button"
                    onClick={() => navigate(`/quick/${ism.id}`)}
                    className="cursor-pointer border-b border-[var(--border-subtle)] pb-0.5 text-[13px] text-[var(--text-secondary)] transition hover:border-[var(--text-primary)] hover:text-[var(--text-primary)]"
                  >
                    10 分钟长图页 →
                  </button>

                  <div className="flex items-center gap-3">
                    <div className="h-[2px] w-32 overflow-hidden bg-[var(--border-subtle)]">
                      <div
                        className={`h-full transition-[width] duration-300 ${
                          isSea ? 'bg-[var(--accent-sea)]' : 'bg-[var(--star)]'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <span className="num text-[12px] text-[var(--text-muted)]">
                      {litCount}/{ism.nodes.length}
                    </span>
                  </div>
                </div>
              </div>

              {/* Minimal Underline Level Switcher */}
              {v2Paths.length > 0 && (
                <div
                  role="tablist"
                  aria-label="分阶阅读路径级别"
                  className="mt-7 flex flex-wrap gap-6 border-b border-[var(--border-subtle)]"
                >
                  {v2Paths.map((p) => {
                    const active = p.level === (activePathObj?.level ?? pathLevel);
                    return (
                      <button
                        key={p.level}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setPathLevel(p.level)}
                        className={`-mb-px inline-flex cursor-pointer items-center gap-2 border-b-2 pb-3 text-[14px] transition ${
                          active
                            ? isSea
                              ? 'border-[var(--accent-sea)] text-[var(--text-primary)]'
                              : 'border-[var(--star)] text-[var(--text-primary)]'
                            : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                        }`}
                      >
                        <span>{p.levelLabel}</span>
                        <span className="num text-[11px] opacity-70">{p.stepIds.length}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Numbered Step Rows */}
              {activeStepNodes.length > 0 && (
                <div>
                  {activeStepNodes.map((node, idx) => {
                    const lit = Boolean(visitedNodeIds[node.id]);
                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => navigate(`/${world}/${ism.id}/node/${node.slug}`)}
                        className="group grid w-full cursor-pointer grid-cols-[44px_1fr_auto] items-center gap-4 border-b border-[var(--border-subtle)] py-4 text-left transition hover:bg-[var(--bg-hover)] md:px-3"
                      >
                        <span className="num text-[12px] text-[var(--text-muted)]">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="flex flex-col gap-0.5 md:flex-row md:items-baseline md:gap-5">
                          <span className="font-serif-display text-[16px] font-medium text-[var(--text-primary)]">
                            {node.title}
                          </span>
                          <span className="line-clamp-1 text-[13px] text-[var(--text-muted)]">
                            {node.definition}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-2">
                          {lit && (
                            <span
                              title="已点亮"
                              className={`h-1.5 w-1.5 rounded-full ${
                                isSea ? 'bg-[var(--accent-sea)] glow-sea-star' : 'bg-[var(--star)] glow-star'
                              }`}
                            />
                          )}
                          <ArrowRight
                            className="h-3.5 w-3.5 text-[var(--text-muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--text-primary)]"
                            strokeWidth={1.5}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })()}
      </main>
    </div>
  );
}
