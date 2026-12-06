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

const TYPE_LABEL_CN: Record<KnowledgeNode['type'], string> = {
  concept: '核心概念',
  figure: '代表人物',
  book: '入门著作',
  article: '学术文献',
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
  const [pathLevel, setPathLevel] = useState<'primer' | 'beginner' | 'intermediate' | 'primary'>('primer');
  const burstTimerRef = useRef<number | null>(null);
  const visitedNodeIds = useUserStore((s) => s.visitedNodeIds);

  useEffect(() => {
    setBursting(false);
    setPathLevel('primer');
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
  const progressPct = ism.nodes.length > 0 ? Math.round((litCount / ism.nodes.length) * 100) : 0;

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
    const duration = reduced ? 160 : 600;
    burstTimerRef.current = window.setTimeout(() => {
      navigate(`/${world}/${ism.id}/graph`);
    }, duration);
  };

  // Unified primer + reading paths (Project Book §4.2: merge PRIMER and READING PATH into one cohesive 12-col block)
  const primerNodes: KnowledgeNode[] = [];
  if (primer) {
    primerNodes.push(...primer.concepts);
    if (primer.figure) primerNodes.push(primer.figure);
    if (primer.book) primerNodes.push(primer.book);
  }

  const v2Paths = READING_PATHS_V2[ism.id] ?? [];
  const byId = new Map(ism.nodes.map((n) => [n.id, n]));
  const activeStepNodes: KnowledgeNode[] =
    pathLevel === 'primer'
      ? primerNodes.length > 0
        ? primerNodes
        : readingNodes
      : (v2Paths.find((p) => p.level === pathLevel)?.stepIds ?? [])
          .map((id) => byId.get(id))
          .filter((n): n is KnowledgeNode => Boolean(n));

  const activePathSubtitle =
    pathLevel === 'primer'
      ? `先读懂 3 个核心概念、1 位代表人物与 1 本入门著作，约 10 分钟建立整体坐标系。`
      : v2Paths.find((p) => p.level === pathLevel)?.subtitle ?? ism.summary;

  return (
    <div
      className="min-h-screen w-full pb-16 text-[var(--text-primary)]"
      style={{ background: 'var(--bg-canvas-gradient)' }}
    >
      <TopHudBar mode="hero" activeWorld={world} onOpenSearch={onOpenSearch} />

      {/* Radial Star Burst Overlay */}
      {bursting && (
        <div
          data-testid="hero-burst-overlay"
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 overflow-hidden bg-[var(--bg-canvas)]/92 backdrop-blur-[2px]"
        >
          <div className="animate-star-burst-ring absolute left-1/2 top-1/2 h-[420px] w-[420px] rounded-full border border-[var(--accent-gold)]/65" />
          <div className="animate-star-burst-ring absolute left-1/2 top-1/2 h-[220px] w-[220px] rounded-full border-2 border-[var(--gold-bright)]/85" />
          {BURST_SPARKS.map((sp, idx) => (
            <span
              key={idx}
              className="animate-star-burst-particle absolute left-1/2 top-1/2 rounded-full bg-[var(--accent-gold)] shadow-[0_0_16px_var(--accent-gold-glow)]"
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

      {/* Hero Fold — Full-Bleed Art-Pack Wallpaper with Left Safe-Zone Dark Area & Right Visual Subject */}
      <section className="relative flex min-h-[78vh] w-full flex-col justify-center overflow-hidden">
        <WallpaperStage
          visual={ism.visual}
          ismId={ism.id}
          variant="contained"
          mode="fullbleed"
          className="!absolute inset-0 z-0"
        />

        {/* Scattered Distant Stars for Sibling Isms */}
        {otherIsms.map((other, idx) => {
          const posClass =
            idx === 0 ? 'lg:right-[9vw] lg:top-[22%]' : 'lg:right-[15vw] lg:bottom-[22%]';
          return (
            <button
              key={other.id}
              type="button"
              data-testid={`scattered-ism-${other.id}`}
              onMouseEnter={() => void loadIsmCached(other.id)}
              onClick={() => navigate(`/${world}/${other.id}`)}
              className={`group hidden cursor-pointer items-center gap-3 rounded-[var(--radius-control)] px-3 py-2 text-left transition duration-200 hover:bg-[var(--gold-veil)] focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] lg:absolute lg:z-20 lg:flex ${posClass}`}
            >
              <span className="block h-2 w-2 rounded-full bg-[var(--accent-gold)] transition group-hover:bg-[var(--gold-bright)] glow-star" />
              <span className="font-serif-display text-[20px] tracking-[0.08em] text-[var(--text-primary)] transition group-hover:text-[var(--gold-bright)]">
                {other.title}
              </span>
            </button>
          );
        })}

        {/* 12-Column Foreground Grid */}
        <div
          className={`relative z-10 mx-auto grid w-full max-w-[1360px] grid-cols-12 items-center gap-6 px-6 pb-16 pt-28 transition-all duration-600 ease-[var(--ease-standard)] md:px-10 ${
            bursting ? 'scale-[1.04] opacity-0 blur-[4px]' : 'scale-100 opacity-100'
          }`}
        >
          <div className="col-span-12 lg:col-span-6">
            {/* Breadcrumb (Project Book §5.2) */}
            <nav aria-label="面包屑导航" className="mb-4 flex items-center gap-2 text-[14px] text-[var(--text-muted)]">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="cursor-pointer hover:text-[var(--text-primary)]"
              >
                {isSea ? '深海' : '星空'}
              </button>
              <span aria-hidden="true">›</span>
              <span className="text-[var(--accent-gold-light)]">{ism.title}</span>
            </nav>

            {/* H1 Accessible Name is strictly the Ism Title (Project Book §4.2) */}
            <h1
              data-testid="hero-ism-heading"
              className="font-serif-display text-[clamp(48px,6vw,72px)] font-bold leading-[1.08] tracking-[0.06em] text-[var(--text-ivory)]"
            >
              <button
                type="button"
                data-testid="hero-giant-title-btn"
                onMouseEnter={() => {
                  void preloadGraphChunk();
                  void loadIsmCached(ism.id);
                }}
                onClick={handleEnterGraph}
                className="cursor-pointer text-left transition duration-200 hover:text-[var(--gold-bright)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-gold)]"
              >
                {ism.title}
              </button>
            </h1>

            <p className="mt-5 max-w-[34em] text-[17px] leading-[1.7] text-[var(--text-secondary)]">
              {ism.epigraph}
            </p>

            {/* Clean Metrics Row (NO duplicated litCount/24 here — kept strictly once in the path bar below!) */}
            <div className="mt-5 flex flex-wrap items-center gap-3 text-[14px] text-[var(--text-muted)]">
              <span>
                共 <span className="num text-[var(--text-primary)]">{ism.nodes.length}</span> 个节点
              </span>
              <span aria-hidden="true">·</span>
              <span>
                预计阅读 <span className="num text-[var(--text-primary)]">{ism.estimatedMinutes ?? 25}</span> 分钟
              </span>
              {ism.visual.depthMeters && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>深度 {ism.visual.depthMeters}</span>
                </>
              )}
            </div>

            {/* Primary CTA («从这里开始») + Secondary Action */}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                data-testid={isSea ? 'burst-sea-graph-btn' : 'enter-sky-graph-btn'}
                onMouseEnter={() => {
                  void preloadGraphChunk();
                  void loadIsmCached(ism.id);
                }}
                onClick={handleEnterGraph}
                className="inline-flex h-11 cursor-pointer items-center gap-2.5 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-7 text-[15px] font-semibold text-[var(--text-on-accent)] transition duration-200 ease-[var(--ease-standard)] hover:bg-[var(--accent-gold-light)] glow-cta-hover active:scale-[0.98]"
              >
                <span>从这里开始</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </button>

              <button
                type="button"
                onClick={() => {
                  document.getElementById('unified-reading-section')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--bg-panel)] px-5 text-[15px] text-[var(--text-primary)] transition hover:border-[var(--accent-gold)] hover:bg-[var(--gold-veil)]"
              >
                <span>10 分钟读懂</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Unified 12-Column Editorial Section: Merged PRIMER + READING PATH (Zero Empty Gulf — Project Book §4.2) */}
      <main
        id="unified-reading-section"
        className="mx-auto w-full max-w-[1360px] px-6 pt-12 md:px-10 md:pt-16"
      >
        <section className="grid grid-cols-12 gap-8 border-t border-[var(--border-subtle)] pt-10">
          {/* Left 4 Columns: Title, Level Switcher & Single Progress Bar */}
          <div className="col-span-12 space-y-6 lg:col-span-4">
            <div>
              <h2 className="font-serif-display text-[24px] font-bold text-[var(--text-primary)] md:text-[32px]">
                10 分钟读懂与阅读路径
              </h2>
              <p className="mt-2 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                {activePathSubtitle}
              </p>
            </div>

            {/* Unified Path Level Selector */}
            <div
              role="tablist"
              aria-label="阅读路径阶段"
              className="flex flex-wrap gap-2"
            >
              {(
                [
                  { id: 'primer', label: '10 分钟速览', count: primerNodes.length || readingNodes.length },
                  ...v2Paths.map((p) => ({
                    id: p.level,
                    label: p.levelLabel,
                    count: p.stepIds.length,
                  })),
                ] as Array<{ id: 'primer' | 'beginner' | 'intermediate' | 'primary'; label: string; count: number }>
              ).map((tab) => {
                const active = pathLevel === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPathLevel(tab.id)}
                    className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border px-3.5 text-[14px] transition ${
                      active
                        ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="num text-[14px] text-[var(--text-muted)]">{tab.count}</span>
                  </button>
                );
              })}
            </div>

            {/* Single Canonical Progress Bar for this Ism (Project Book §4.3 — no duplication!) */}
            <div
              data-testid="ism-progress-single"
              className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5"
            >
              <div className="flex items-center justify-between text-[14px]">
                <span className="text-[var(--text-secondary)]">当前主义点亮进度</span>
                <span className="num font-medium text-[var(--accent-gold-light)]">
                  {litCount} / {ism.nodes.length}
                </span>
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-[var(--radius-tag)] bg-[var(--border-subtle)]">
                <div
                  className="h-full bg-[var(--accent-gold)] transition-[width] duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="mt-4 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleEnterGraph}
                  className="cursor-pointer text-[14px] font-medium text-[var(--accent-gold-light)] hover:underline"
                >
                  打开全部 24 节点星图 →
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/quick/${ism.id}`)}
                  className="cursor-pointer text-[14px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  长图速览 →
                </button>
              </div>
            </div>
          </div>

          {/* Right 8 Columns: Unified Numbered Step Cards (Zero Wasted Space) */}
          <div className="col-span-12 lg:col-span-8">
            <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
              {activeStepNodes.map((node, idx) => {
                const lit = Boolean(visitedNodeIds[node.id]);
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => navigate(`/${world}/${ism.id}/node/${node.slug}`)}
                    className="group grid w-full cursor-pointer grid-cols-[44px_1fr_auto] items-center gap-4 py-4 text-left transition hover:bg-[var(--gold-veil)] md:px-4"
                  >
                    <span className="num text-[14px] text-[var(--accent-gold-light)]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-serif-display text-[17px] font-semibold text-[var(--text-primary)] transition group-hover:text-[var(--gold-bright)]">
                          {node.title}
                        </span>
                        <span className="rounded-[var(--radius-tag)] border border-[var(--border-subtle)] px-2 py-0.5 text-[14px] text-[var(--text-muted)]">
                          {TYPE_LABEL_CN[node.type]}
                        </span>
                        {lit && (
                          <span
                            title="已点亮"
                            className="inline-block h-2 w-2 rounded-full bg-[var(--accent-gold)] glow-star"
                          />
                        )}
                      </div>
                      <p className="mt-1 line-clamp-2 max-w-[36em] text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                        {node.definition}
                      </p>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition group-hover:translate-x-1 group-hover:text-[var(--accent-gold-light)]"
                      strokeWidth={1.5}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
