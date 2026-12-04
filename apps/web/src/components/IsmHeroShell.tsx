import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Network,
  Sparkles,
  Star,
  User,
  Waves,
} from 'lucide-react';
import type { IsmData, KnowledgeNode, Manifest, WorldId } from '@starlight/schema';
import { Button, Card, ProgressBar, Tabs, Tag } from '../ui';
import { TopHudBar } from './TopHudBar';
import { WallpaperStage } from './WallpaperStage';
import { useUserStore } from '../store/useUserStore';
import { READING_PATHS_V2 } from '../data/readingPathsV2';
import { pickTenMinutePrimer } from '../utils/ismHelpers';

interface IsmHeroShellProps {
  world: WorldId;
  ism: IsmData | null;
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

const WORLD_ORDER: Record<WorldId, Record<string, number>> = {
  sky: { existentialism: 1, stoicism: 2, nihilism: 3 },
  sea: { behaviorism: 1, 'positive-psychology': 2, psychoanalysis: 3 },
};

export function IsmHeroShell({ world, ism, manifest, onOpenSearch }: IsmHeroShellProps) {
  const navigate = useNavigate();
  const [bursting, setBursting] = useState(false);
  const [pathLevel, setPathLevel] = useState<'beginner' | 'intermediate' | 'primary'>('beginner');
  const visitedNodeIds = useUserStore((s) => s.visitedNodeIds);

  const worldIsms = useMemo(() => {
    const order = WORLD_ORDER[world];
    return (manifest?.isms.filter((m) => m.world === world) ?? []).sort(
      (a, b) => (order[a.id] ?? 9) - (order[b.id] ?? 9),
    );
  }, [manifest, world]);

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
      <main className="grid min-h-screen w-full place-items-center bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
        <div className="flex items-center gap-2.5 text-[15px]">
          {isSea ? <Waves className="h-4 w-4 text-[var(--accent-sea)]" /> : <Sparkles className="h-4 w-4 text-[var(--accent-sky)]" />}
          <span>{isSea ? '正在潜入深海世界…' : '正在前往星空坐标…'}</span>
        </div>
      </main>
    );
  }

  const litCount = ism.nodes.filter((n) => Boolean(visitedNodeIds[n.id])).length;
  const starterNode = readingNodes[0] ?? primer?.concepts[0] ?? ism.nodes[0];

  const handleEnterGraph = () => {
    if (ism.status !== 'ready') return;
    setBursting(true);
    window.setTimeout(() => {
      navigate(`/${world}/${ism.id}/graph`);
    }, 380);
  };

  const handleStartReading = () => {
    if (!starterNode) {
      handleEnterGraph();
      return;
    }
    navigate(`/${world}/${ism.id}/node/${starterNode.slug}`);
  };

  const handleQuickScroll = () => {
    const target = document.getElementById('primer-section');
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen w-full bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <TopHudBar mode="hero" activeWorld={world} onOpenSearch={onOpenSearch} />

      <main className="mx-auto w-full max-w-[1380px] px-5 pb-20 pt-24 md:px-10 md:pt-28">
        {/* World & Ism Axis Switcher */}
        <nav
          aria-label={isSea ? '深海心理学流派切换' : '星空哲学流派切换'}
          className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4"
        >
          <div className="flex flex-wrap items-center gap-2">
            {worldIsms.map((item) => {
              const active = item.id === ism.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(`/${world}/${item.id}`)}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-1.5 text-[14px] transition ${
                    active
                      ? isSea
                        ? 'border-[var(--accent-sea-border)] bg-[var(--accent-sea-soft)] font-medium text-[var(--text-primary)]'
                        : 'border-[var(--accent-sky-border)] bg-[var(--accent-sky-soft)] font-medium text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>{item.title}</span>
                  {item.visual.depthMeters && (
                    <span className="font-mono text-[12px] text-[var(--text-muted)]">
                      {item.visual.depthMeters}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => navigate(isSea ? '/sky/existentialism' : '/sea/psychoanalysis')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-1.5 text-[13px] text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            {isSea ? (
              <>
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent-sky)]" />
                <span>切换至哲学星空</span>
              </>
            ) : (
              <>
                <Waves className="h-3.5 w-3.5 text-[var(--accent-sea)]" />
                <span>潜入心理学深海</span>
              </>
            )}
          </button>
        </nav>

        {/* Split Editorial Fold: Left Copy & Actions / Right Ambient Wallpaper */}
        <section
          className={`grid grid-cols-1 items-center gap-8 transition-all duration-300 lg:grid-cols-12 lg:gap-12 ${
            bursting ? 'scale-[1.03] opacity-0' : 'scale-100 opacity-100'
          }`}
        >
          <div className="lg:col-span-6">
            <div className="mb-3 flex flex-wrap items-center gap-2.5">
              <Tag tone={isSea ? 'sea' : 'sky'}>
                {isSea ? '心理学 · 深海世界' : '哲学 · 星空世界'}
              </Tag>
              <span className="font-mono text-[12px] tracking-[0.06em] text-[var(--text-muted)]">
                {ism.enTitle}
              </span>
            </div>

            <h1 className="font-serif-display text-[clamp(40px,5.2vw,72px)] font-bold leading-[1.08] tracking-[0.04em] text-[var(--text-primary)]">
              {ism.title}
            </h1>

            <p className="mt-5 max-w-[34em] text-[17px] leading-[1.75] text-[var(--text-secondary)]">
              {ism.epigraph}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-4 text-[14px] text-[var(--text-muted)]">
              <span>{ism.nodes.length} 个精校节点</span>
              <span aria-hidden="true">·</span>
              <span>约 {ism.estimatedMinutes ?? 25} 分钟阅读</span>
              <span aria-hidden="true">·</span>
              <span className={isSea ? 'text-[var(--accent-sea)]' : 'text-[var(--accent-sky)]'}>
                已点亮 {litCount}/{ism.nodes.length}
              </span>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                world={world}
                size="lg"
                onClick={handleStartReading}
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                从这里开始
              </Button>

              <Button
                variant="secondary"
                world={world}
                size="lg"
                data-testid={isSea ? 'burst-sea-graph-btn' : 'enter-sky-graph-btn'}
                onClick={handleEnterGraph}
                leftIcon={<Network className="h-4 w-4" />}
              >
                进入网络图
              </Button>

              <Button
                variant="text"
                world={world}
                size="lg"
                onClick={() => {
                  if (document.getElementById('primer-section')) {
                    handleQuickScroll();
                  } else {
                    navigate(`/quick/${ism.id}`);
                  }
                }}
                leftIcon={<Compass className="h-4 w-4" />}
              >
                10 分钟速览
              </Button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div
              className={`relative aspect-[16/10] w-full overflow-hidden rounded-[24px] border bg-[var(--bg-panel)] shadow-2xl ${
                isSea ? 'border-[var(--accent-sea-border)]' : 'border-[var(--accent-sky-border)]'
              }`}
            >
              <WallpaperStage visual={ism.visual} variant="contained" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-black/75 via-black/30 to-transparent px-5 pb-4 pt-12">
                <div>
                  <div className="text-[13px] font-medium text-white/90">
                    {ism.visual.video?.caption ?? `${ism.title}意象画卷`}
                  </div>
                  <div className="mt-0.5 text-[12px] text-white/65">
                    {ism.visual.depthMeters ? `深度层级 · ${ism.visual.depthMeters}` : ism.enTitle}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* "10 分钟读懂" Module: 3 Core Concepts + 1 Key Figure + 1 Starter Book */}
        {primer && (
          <section id="primer-section" className="mt-16 border-t border-[var(--border-subtle)] pt-12">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-[13px] font-medium tracking-[0.06em] text-[var(--text-muted)]">
                  初学者 10 分钟入口
                </div>
                <h2 className="font-serif-display mt-1 text-[28px] font-bold text-[var(--text-primary)]">
                  10 分钟读懂「{ism.title}」
                </h2>
              </div>
              <Button
                variant="secondary"
                world={world}
                size="sm"
                onClick={handleEnterGraph}
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
              >
                查看全部 {ism.nodes.length} 个节点
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {primer.concepts.map((node, index) => {
                const lit = Boolean(visitedNodeIds[node.id]);
                return (
                  <Card
                    key={node.id}
                    interactive
                    world={world}
                    onClick={() => navigate(`/${world}/${ism.id}/node/${node.slug}`)}
                    className="flex flex-col justify-between p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Tag tone={isSea ? 'sea' : 'sky'}>核心概念 0{index + 1}</Tag>
                        {lit && (
                          <span className="inline-flex items-center gap-1 text-[13px] text-[var(--status-success)]">
                            <Star className="h-3.5 w-3.5 fill-current" />
                            <span>已点亮</span>
                          </span>
                        )}
                      </div>
                      <h3 className="font-serif-display mt-3 text-[20px] font-bold text-[var(--text-primary)]">
                        {node.title}
                      </h3>
                      <p className="mt-2 line-clamp-3 text-[15px] leading-[1.65] text-[var(--text-secondary)]">
                        {node.definition}
                      </p>
                    </div>
                    <div className="mt-4 inline-flex items-center gap-1 text-[13px] text-[var(--text-muted)]">
                      <span>阅读节点详情</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </div>
                  </Card>
                );
              })}

              {primer.figure && (
                <Card
                  interactive
                  world={world}
                  onClick={() => navigate(`/${world}/${ism.id}/node/${primer.figure!.slug}`)}
                  className="flex flex-col justify-between p-5 md:col-span-1"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Tag tone="neutral">
                        <User className="mr-1 inline h-3 w-3" />
                        代表人物
                      </Tag>
                      {visitedNodeIds[primer.figure.id] && (
                        <Star className="h-3.5 w-3.5 fill-current text-[var(--status-success)]" />
                      )}
                    </div>
                    <h3 className="font-serif-display mt-3 text-[20px] font-bold text-[var(--text-primary)]">
                      {primer.figure.title}
                    </h3>
                    <p className="mt-2 line-clamp-3 text-[15px] leading-[1.65] text-[var(--text-secondary)]">
                      {primer.figure.definition}
                    </p>
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1 text-[13px] text-[var(--text-muted)]">
                    <span>了解思想脉络</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </Card>
              )}

              {primer.book && (
                <Card
                  interactive
                  world={world}
                  onClick={() => navigate(`/${world}/${ism.id}/node/${primer.book!.slug}`)}
                  className="flex flex-col justify-between p-5 md:col-span-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Tag tone="neutral">
                        <BookOpen className="mr-1 inline h-3 w-3" />
                        必读原典
                      </Tag>
                      {visitedNodeIds[primer.book.id] && (
                        <Star className="h-3.5 w-3.5 fill-current text-[var(--status-success)]" />
                      )}
                    </div>
                    <h3 className="font-serif-display mt-3 text-[20px] font-bold text-[var(--text-primary)]">
                      {primer.book.title}
                    </h3>
                    <p className="mt-2 line-clamp-3 text-[15px] leading-[1.65] text-[var(--text-secondary)]">
                      {primer.book.definition}
                    </p>
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1 text-[13px] text-[var(--text-muted)]">
                    <span>查看原典导读与引用</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </Card>
              )}
            </div>
          </section>
        )}

        {/* Bottom Reading Path 2.0 Progress (Beginner / Intermediate / Primary Tiers) */}
        {(() => {
          const v2Paths = READING_PATHS_V2[ism.id] ?? [];
          const activePathObj =
            v2Paths.find((p) => p.level === pathLevel) ?? v2Paths[0];
          const byId = new Map(ism.nodes.map((n) => [n.id, n]));
          const activeStepNodes = activePathObj
            ? activePathObj.stepIds
                .map((id) => byId.get(id))
                .filter((n): n is KnowledgeNode => Boolean(n))
            : readingNodes;

          return (
            <section className="mt-14 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-serif-display text-[20px] font-bold text-[var(--text-primary)]">
                    分阶阅读路径与探索进度
                  </h2>
                  <p className="mt-1 text-[14px] text-[var(--text-muted)]">
                    {activePathObj
                      ? `${activePathObj.title} · ${activePathObj.subtitle}`
                      : '按顺序阅读核心节点，实时同步点亮你的星图。'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    variant="secondary"
                    world={world}
                    size="sm"
                    onClick={() => navigate(`/quick/${ism.id}`)}
                    rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                  >
                    10 分钟长图页
                  </Button>
                  <div className="w-full sm:w-56">
                    <ProgressBar
                      value={litCount}
                      max={ism.nodes.length}
                      world={world}
                      label={`已点亮 ${litCount} / ${ism.nodes.length}`}
                    />
                  </div>
                </div>
              </div>

              {v2Paths.length > 0 && (
                <div className="mt-4">
                  <Tabs<'beginner' | 'intermediate' | 'primary'>
                    world={world}
                    value={pathLevel}
                    onChange={setPathLevel}
                    items={v2Paths.map((p) => ({
                      id: p.level,
                      label: p.levelLabel,
                      count: p.stepIds.length,
                    }))}
                  />
                </div>
              )}

              {activeStepNodes.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-2.5">
                  {activeStepNodes.map((node, idx) => {
                    const lit = Boolean(visitedNodeIds[node.id]);
                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => navigate(`/${world}/${ism.id}/node/${node.slug}`)}
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-[8px] border px-3 py-2 text-[14px] transition ${
                          lit
                            ? isSea
                              ? 'border-[var(--accent-sea-border)] bg-[var(--accent-sea-soft)] text-[var(--text-primary)]'
                              : 'border-[var(--accent-sky-border)] bg-[var(--accent-sky-soft)] text-[var(--text-primary)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span className="font-mono text-[12px] text-[var(--text-muted)]">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span>{node.title}</span>
                        {lit && <Star className="h-3.5 w-3.5 fill-current text-[var(--status-success)]" />}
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
