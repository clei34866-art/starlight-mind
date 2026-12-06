import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Compass, GitCompare, HeartHandshake } from 'lucide-react';
import type { KnowledgeNode, Manifest, UniverseBundle, WorldId } from '@starlight/schema';
import { TopHudBar } from '../components/TopHudBar';
import {
  COMPARE_PRESETS,
  ISM_COMPARISON_MATRIX,
  LIFE_DILEMMAS,
} from '../data/comparisonData';
import { dataProvider } from '../data/provider';
import { Card, Tabs, Tag } from '../ui';

interface ComparePageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

interface IndexedNode {
  node: KnowledgeNode;
  ismId: string;
  ismTitle: string;
  world: WorldId;
}

export function ComparePage({ onOpenSearch }: ComparePageProps) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [bundle, setBundle] = useState<UniverseBundle | null>(null);
  const [tab, setTab] = useState<'concepts' | 'matrix' | 'dilemmas'>('concepts');

  const paramA = searchParams.get('a') || 'existentialism:concept:angst';
  const paramB = searchParams.get('b') || 'psychoanalysis:concept:anxiety';

  useEffect(() => {
    let cancelled = false;
    void dataProvider.getUniverse().then((res) => {
      if (!cancelled) setBundle(res);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const nodeMap = useMemo(() => {
    const map = new Map<string, IndexedNode>();
    if (!bundle) return map;
    for (const ism of bundle.isms) {
      for (const n of ism.nodes) {
        map.set(n.id, { node: n, ismId: ism.id, ismTitle: ism.title, world: ism.world });
      }
    }
    return map;
  }, [bundle]);

  const entryA = nodeMap.get(paramA) ?? (bundle ? Array.from(nodeMap.values())[0] : undefined);
  const entryB = nodeMap.get(paramB) ?? (bundle ? Array.from(nodeMap.values())[24] : undefined);

  const setPair = (nextA: string, nextB: string) => {
    setSearchParams({ a: nextA, b: nextB }, { replace: true });
    setTab('concepts');
  };

  return (
    <div className="min-h-screen w-full bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <TopHudBar mode="subpage" onOpenSearch={onOpenSearch} />

      <main className="mx-auto w-full max-w-[1280px] px-5 pb-20 pt-24 md:px-10 md:pt-28">
        <header className="mb-8 border-b border-[var(--border-subtle)] pb-6">
          <div className="flex items-center gap-2 text-[14px] text-[var(--text-muted)]">
            <GitCompare className="h-4 w-4 text-[var(--accent-sky)]" />
            <span>双界对比与日常问题入口</span>
          </div>
          <h1 className="font-serif-display mt-2 text-[32px] font-bold text-[var(--text-primary)] md:text-[40px]">
            概念对照 · 主义矩阵 · 问题切入
          </h1>
          <p className="mt-2 max-w-[44em] text-[15px] leading-[1.7] text-[var(--text-secondary)]">
            将不同学派对同一问题的回答放在同一视野下对照，分辨它们的理论分界，或从现实困惑直接切入。
          </p>

          <div className="mt-6">
            <Tabs<'concepts' | 'matrix' | 'dilemmas'>
              value={tab}
              onChange={setTab}
              items={[
                { id: 'concepts', label: '概念双栏对照' },
                { id: 'matrix', label: '六大主义对照表' },
                { id: 'dilemmas', label: '生活问题入口', count: LIFE_DILEMMAS.length },
              ]}
            />
          </div>
        </header>

        {/* Tab 1: Concept Dual Comparison */}
        {tab === 'concepts' && (
          <div className="space-y-6">
            {/* Curated Cross-World Presets */}
            <div className="flex flex-wrap gap-2">
              {COMPARE_PRESETS.map((p) => {
                const active = entryA?.node.id === p.aId && entryB?.node.id === p.bId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPair(p.aId, p.bId)}
                    className={`cursor-pointer rounded-[var(--radius-control)] border px-3.5 py-1.5 text-[14px] transition ${
                      active
                        ? 'border-[var(--accent-sky-border)] bg-[var(--accent-sky-soft)] font-medium text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {p.title}
                  </button>
                );
              })}
            </div>

            {bundle && entryA && entryB && (
              <>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {[
                    { side: '左侧节点 A', entry: entryA, isA: true },
                    { side: '右侧节点 B', entry: entryB, isA: false },
                  ].map(({ side, entry, isA }) => (
                    <Card key={side} world={entry.world} className="flex flex-col justify-between p-6">
                      <div>
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <label className="text-[14px] font-medium text-[var(--text-muted)]">
                            {side}
                          </label>
                          <Tag tone={entry.world}>{entry.ismTitle}</Tag>
                        </div>

                        <select
                          aria-label={`选择${side}`}
                          value={entry.node.id}
                          onChange={(e) =>
                            isA
                              ? setPair(e.target.value, entryB.node.id)
                              : setPair(entryA.node.id, e.target.value)
                          }
                          className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--ring)]"
                        >
                          {bundle.isms.map((ism) => (
                            <optgroup key={ism.id} label={`${ism.world === 'sky' ? '星空' : '深海'} · ${ism.title}`}>
                              {ism.nodes.map((n) => (
                                <option key={n.id} value={n.id}>
                                  {n.title}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>

                        <h2 className="font-serif-display mt-5 text-[24px] font-bold text-[var(--text-primary)]">
                          {entry.node.title}
                        </h2>
                        <div className="mt-0.5 font-mono text-[14px] text-[var(--text-muted)]">
                          {entry.node.enTitle}
                        </div>

                        <div className="mt-4 space-y-3">
                          <p className="text-[15px] leading-[1.7] text-[var(--text-primary)]">
                            {entry.node.definition}
                          </p>
                          <ol className="space-y-1.5 text-[14px] leading-[1.65] text-[var(--text-secondary)]">
                            {entry.node.points.map((pt, i) => (
                              <li key={i} className="flex gap-2">
                                <span className="font-mono text-[14px] text-[var(--text-muted)]">
                                  0{i + 1}
                                </span>
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ol>
                          <blockquote className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-[14px] italic text-[var(--text-secondary)]">
                            “{entry.node.quote.text}”
                            <footer className="mt-1 text-right text-[14px] not-italic text-[var(--text-muted)]">
                              —— {entry.node.quote.attribution}
                            </footer>
                          </blockquote>
                        </div>
                      </div>

                      <div className="mt-5 flex justify-end border-t border-[var(--border-subtle)] pt-3">
                        <button
                          type="button"
                          onClick={() =>
                            navigate(`/${entry.world}/${entry.ismId}/node/${entry.node.slug}`)
                          }
                          className="inline-flex cursor-pointer items-center gap-1 text-[14px] font-medium text-[var(--accent-sky)] hover:underline"
                        >
                          <span>在图谱中精读完整卡片</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </Card>
                  ))}
                </div>

                {/* Comparison Summary Strip */}
                <Card className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-[14px] text-[var(--text-secondary)]">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {entryA.ismTitle}「{entryA.node.title}」
                      </span>
                      <span className="mx-2 text-[var(--text-muted)]">⇄</span>
                      <span className="font-semibold text-[var(--text-primary)]">
                        {entryB.ismTitle}「{entryB.node.title}」
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/universe')}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-[14px] text-[var(--accent-sea)] hover:underline"
                    >
                      <Compass className="h-3.5 w-3.5" />
                      <span>在 3D 星海中观察两极位置</span>
                    </button>
                  </div>
                </Card>
              </>
            )}
          </div>
        )}

        {/* Tab 2: 6-Ism Comparison Matrix */}
        {tab === 'matrix' && (
          <div className="space-y-4">
            <div className="hidden overflow-x-auto rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] lg:block">
              <table className="w-full border-collapse text-left text-[14px]">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[14px] text-[var(--text-muted)]">
                    <th className="p-4">流派</th>
                    <th className="p-4">核心追问</th>
                    <th className="p-4">对人的基本看法</th>
                    <th className="p-4">代表人物与典籍</th>
                    <th className="p-4">当代应用与常见误区</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {ISM_COMPARISON_MATRIX.map((row) => (
                    <tr key={row.ismId} className="align-top transition hover:bg-[var(--bg-hover)]/40">
                      <td className="p-4 whitespace-nowrap">
                        <Tag tone={row.world}>{row.title}</Tag>
                        <button
                          type="button"
                          onClick={() => navigate(`/${row.world}/${row.ismId}`)}
                          className="mt-2 block cursor-pointer text-[14px] text-[var(--text-secondary)] hover:underline"
                        >
                          进入主视界 →
                        </button>
                      </td>
                      <td className="p-4 font-medium text-[var(--text-primary)]">{row.coreQuestion}</td>
                      <td className="p-4 text-[var(--text-secondary)]">{row.humanNature}</td>
                      <td className="p-4 text-[14px] text-[var(--text-secondary)]">
                        <div>{row.keyFigures}</div>
                        <div className="mt-1 text-[var(--text-muted)]">{row.classicBook}</div>
                      </td>
                      <td className="p-4 text-[14px]">
                        <div className="text-[var(--text-primary)]">应用：{row.modernUse}</div>
                        <div className="mt-1 text-[var(--text-muted)]">误区：{row.misconception}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile/Tablet Stacked Cards */}
            <div className="grid grid-cols-1 gap-4 lg:hidden">
              {ISM_COMPARISON_MATRIX.map((row) => (
                <Card key={row.ismId} world={row.world} className="space-y-2.5 p-5 text-[14px]">
                  <div className="flex items-center justify-between">
                    <Tag tone={row.world}>{row.title}</Tag>
                    <button
                      type="button"
                      onClick={() => navigate(`/${row.world}/${row.ismId}`)}
                      className="cursor-pointer text-[14px] text-[var(--accent-sky)]"
                    >
                      进入主视界 →
                    </button>
                  </div>
                  <p className="font-semibold text-[var(--text-primary)]">{row.coreQuestion}</p>
                  <p className="text-[var(--text-secondary)]">人性观：{row.humanNature}</p>
                  <p className="text-[14px] text-[var(--text-secondary)]">人物：{row.keyFigures}</p>
                  <p className="text-[14px] text-[var(--text-muted)]">常见误区：{row.misconception}</p>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Life Dilemmas Entry */}
        {tab === 'dilemmas' && (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {LIFE_DILEMMAS.map((item) => (
              <Card key={item.id} className="space-y-4 p-6">
                <div className="flex items-start gap-2.5">
                  <HeartHandshake className="mt-1 h-5 w-5 shrink-0 text-[var(--accent-sea)]" />
                  <div>
                    <h2 className="font-serif-display text-[20px] font-bold text-[var(--text-primary)]">
                      {item.title}
                    </h2>
                    <p className="mt-1 text-[14px] text-[var(--text-secondary)]">{item.prompt}</p>
                  </div>
                </div>

                <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
                  {item.lenses.map((lens) => (
                    <div
                      key={lens.nodeId}
                      className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Tag tone={lens.world}>{lens.ismTitle}</Tag>
                        <button
                          type="button"
                          onClick={() => navigate(`/${lens.world}/${lens.ismId}/node/${lens.slug}`)}
                          className="inline-flex cursor-pointer items-center gap-1 text-[14px] font-medium text-[var(--accent-sky)] hover:underline"
                        >
                          <span>读「{lens.nodeTitle}」</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-2 text-[14px] leading-[1.65] text-[var(--text-secondary)]">
                        {lens.angle}
                      </p>
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
