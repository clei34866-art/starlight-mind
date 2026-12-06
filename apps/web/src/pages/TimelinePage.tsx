import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, History, Network } from 'lucide-react';
import type { Manifest, WorldId } from '@starlight/schema';
import { TopHudBar } from '../components/TopHudBar';
import {
  LINEAGE_RELATIONS,
  LINEAGE_THINKERS,
  type LineageThinker,
} from '../data/lineageData';
import { Card, Tabs, Tag } from '../ui';

interface TimelinePageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

const ERA_LABELS: Record<LineageThinker['era'], string> = {
  ancient: '古希腊与罗马古典时代',
  nineteenth: '19 世纪哲学心理学奠基',
  'early-20th': '20 世纪前半叶典范确立',
  'late-20th': '20 世纪后期至今实证拓展',
};

export function TimelinePage({ onOpenSearch }: TimelinePageProps) {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'timeline' | 'lineage'>('timeline');
  const [worldFilter, setWorldFilter] = useState<'all' | WorldId>('all');
  const [activeId, setActiveId] = useState<string>('sartre');

  const thinkersSorted = useMemo(
    () =>
      [...LINEAGE_THINKERS]
        .filter((t) => worldFilter === 'all' || t.world === worldFilter)
        .sort((a, b) => a.birthYear - b.birthYear),
    [worldFilter],
  );

  const byId = useMemo(
    () => new Map(LINEAGE_THINKERS.map((t) => [t.id, t])),
    [],
  );

  const activeThinker = byId.get(activeId) ?? LINEAGE_THINKERS[0];
  const connectedRelations = LINEAGE_RELATIONS.filter(
    (r) => r.from === activeThinker.id || r.to === activeThinker.id,
  );

  const nodePos = (t: LineageThinker) => ({
    x: 110 + t.col * 205,
    y: 72 + t.row * 105,
  });

  return (
    <div className="min-h-screen w-full bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <TopHudBar mode="subpage" onOpenSearch={onOpenSearch} />

      <main className="mx-auto w-full max-w-[1280px] px-5 pb-20 pt-24 md:px-10 md:pt-28">
        <header className="mb-8 border-b border-[var(--border-subtle)] pb-6">
          <div className="flex items-center gap-2 text-[14px] text-[var(--text-muted)]">
            <History className="h-4 w-4 text-[var(--accent-sky)]" />
            <span>人物年表与代际影响谱系</span>
          </div>
          <h1 className="font-serif-display mt-2 text-[32px] font-bold text-[var(--text-primary)] md:text-[40px]">
            思想者时间线与谱系图
          </h1>
          <p className="mt-2 max-w-[44em] text-[15px] leading-[1.7] text-[var(--text-secondary)]">
            从公元前雅典彩绘柱廊到当代认知实验室，梳理 20 位核心思想者在师承、反叛与演化中的脉络坐标。
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <Tabs<'timeline' | 'lineage'>
              value={tab}
              onChange={setTab}
              items={[
                { id: 'timeline', label: '人物时间线' },
                { id: 'lineage', label: '思想谱系图' },
              ]}
            />

            {tab === 'timeline' && (
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['all', '全部思想者'],
                    ['sky', '哲学星空'],
                    ['sea', '心理深海'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setWorldFilter(id)}
                    className={`cursor-pointer rounded-[var(--radius-control)] border px-3.5 py-1 text-[14px] transition ${
                      worldFilter === id
                        ? 'border-[var(--accent-sky-border)] bg-[var(--accent-sky-soft)] text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </header>

        {/* Tab 1: Chronological Timeline */}
        {tab === 'timeline' && (
          <div className="relative space-y-6 pl-6 before:absolute before:bottom-2 before:left-[9px] before:top-2 before:w-px before:bg-[var(--border-subtle)]">
            {thinkersSorted.map((t) => {
              const primaryIsm = t.ismId.split('/')[0].trim();
              return (
                <div key={t.id} className="relative">
                  <span
                    className={`absolute -left-6 top-5 h-3 w-3 rounded-full border-2 border-[var(--bg-canvas)] ${
                      t.world === 'sea' ? 'bg-[var(--accent-sea)]' : 'bg-[var(--accent-sky)]'
                    }`}
                  />
                  <Card
                    interactive
                    world={t.world}
                    onClick={() => navigate(`/${t.world}/${primaryIsm}/node/${t.slug}`)}
                    className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[14px] font-semibold text-[var(--accent-sky)]">
                          {t.years}
                        </span>
                        <Tag tone={t.world}>{t.ismTitle}</Tag>
                        <span className="text-[14px] text-[var(--text-muted)]">
                          {ERA_LABELS[t.era]}
                        </span>
                      </div>
                      <h2 className="font-serif-display mt-2 text-[22px] font-bold text-[var(--text-primary)]">
                        {t.name}
                      </h2>
                      <p className="mt-1 text-[14px] text-[var(--text-secondary)]">{t.headline}</p>
                    </div>
                    <div className="inline-flex shrink-0 items-center gap-1 text-[14px] font-medium text-[var(--accent-sky)]">
                      <span>打开人物卡片</span>
                      <ArrowRight className="h-4 w-4" />
                    </div>
                  </Card>
                </div>
              );
            })}
          </div>
        )}

        {/* Tab 2: Interactive SVG Lineage Graph */}
        {tab === 'lineage' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="overflow-x-auto rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 lg:col-span-8">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[14px] text-[var(--text-muted)]">
                <span>点击人物节点查看上下游「师承 / 批判 / 演化」脉络</span>
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-4 bg-[#34d399]" /> 师承继承
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-4 border-t border-dashed border-[#f87171]" /> 批判反叛
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-4 bg-[var(--accent-gold)]" /> 演化融合
                  </span>
                </div>
              </div>

              <svg viewBox="0 0 1050 560" className="h-auto min-w-[680px] w-full select-none">
                {/* Edges */}
                {LINEAGE_RELATIONS.map((rel) => {
                  const f = byId.get(rel.from);
                  const t = byId.get(rel.to);
                  if (!f || !t) return null;
                  const p1 = nodePos(f);
                  const p2 = nodePos(t);
                  const isConnected = rel.from === activeThinker.id || rel.to === activeThinker.id;
                  const strokeCol =
                    rel.kind === '师承/继承'
                      ? '#34d399'
                      : rel.kind === '批判/反叛'
                        ? '#f87171'
                        : '#D9A441';
                  return (
                    <line
                      key={`${rel.from}-${rel.to}`}
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={strokeCol}
                      strokeWidth={isConnected ? 2.8 : 1.3}
                      strokeOpacity={isConnected ? 0.95 : 0.28}
                      strokeDasharray={rel.kind === '批判/反叛' ? '6 4' : undefined}
                    />
                  );
                })}

                {/* Nodes */}
                {LINEAGE_THINKERS.map((t) => {
                  const { x, y } = nodePos(t);
                  const selected = t.id === activeThinker.id;
                  const fill = t.world === 'sea' ? '#0b2b3b' : '#1b1d33';
                  const stroke = t.world === 'sea' ? '#D9A441' : '#D9A441';
                  return (
                    <g
                      key={t.id}
                      onClick={() => setActiveId(t.id)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={x - 68}
                        y={y - 24}
                        width={136}
                        height={48}
                        rx={12}
                        fill={fill}
                        stroke={selected ? '#ffffff' : stroke}
                        strokeWidth={selected ? 2.5 : 1.2}
                      />
                      <text
                        x={x}
                        y={y - 3}
                        fill="#f6f3ec"
                        fontSize="14"
                        fontWeight="700"
                        textAnchor="middle"
                      >
                        {t.name}
                      </text>
                      <text
                        x={x}
                        y={y + 15}
                        fill="rgba(255,255,255,0.68)"
                        fontSize="11"
                        textAnchor="middle"
                      >
                        {t.years}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Detail Inspector Sidebar */}
            <aside className="lg:col-span-4">
              <Card world={activeThinker.world} className="space-y-4 p-6">
                <div>
                  <div className="flex items-center justify-between">
                    <Tag tone={activeThinker.world}>{activeThinker.ismTitle}</Tag>
                    <span className="font-mono text-[14px] text-[var(--text-muted)]">
                      {activeThinker.years}
                    </span>
                  </div>
                  <h2 className="font-serif-display mt-3 text-[24px] font-bold text-[var(--text-primary)]">
                    {activeThinker.name}
                  </h2>
                  <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
                    {activeThinker.headline}
                  </p>
                </div>

                <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                  <div className="text-[14px] font-medium text-[var(--text-muted)]">
                    直接思想脉络（{connectedRelations.length}）
                  </div>
                  {connectedRelations.map((rel) => {
                    const otherId = rel.from === activeThinker.id ? rel.to : rel.from;
                    const other = byId.get(otherId);
                    if (!other) return null;
                    const direction = rel.from === activeThinker.id ? `影响 → ${other.name}` : `承自 ${other.name} →`;
                    return (
                      <button
                        key={`${rel.from}-${rel.to}`}
                        type="button"
                        onClick={() => setActiveId(other.id)}
                        className="w-full cursor-pointer rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-left transition hover:border-[var(--accent-sky-border)]"
                      >
                        <div className="flex items-center justify-between text-[14px]">
                          <span className="font-semibold text-[var(--text-primary)]">{direction}</span>
                          <span className="text-[var(--accent-sky)]">{rel.kind}</span>
                        </div>
                        <p className="mt-1 text-[14px] text-[var(--text-secondary)]">{rel.note}</p>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    navigate(`/${activeThinker.world}/${activeThinker.ismId}/node/${activeThinker.slug}`)
                  }
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2.5 text-[14px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <Network className="h-4 w-4 text-[var(--accent-sky)]" />
                  <span>打开「{activeThinker.name}」完整节点卡片</span>
                </button>
              </Card>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
