import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookMarked, Quote } from 'lucide-react';
import type { KnowledgeNode, Manifest, UniverseBundle, WorldId } from '@starlight/schema';
import { TopHudBar } from '../components/TopHudBar';
import { dataProvider } from '../data/provider';
import { Card, SearchBox, Tabs, Tag } from '../ui';
import { toPinyinInitials } from '../utils/pinyinSearch';

interface GlossaryPageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

interface GlossaryEntry {
  node: KnowledgeNode;
  ismId: string;
  ismTitle: string;
  world: WorldId;
  initial: string;
}

export function GlossaryPage({ onOpenSearch }: GlossaryPageProps) {
  const navigate = useNavigate();
  const [bundle, setBundle] = useState<UniverseBundle | null>(null);
  const [ismFilter, setIsmFilter] = useState('all');
  const [letterFilter, setLetterFilter] = useState('ALL');
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    void dataProvider.getUniverse().then((res) => {
      if (!cancelled) setBundle(res);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const entries = useMemo<GlossaryEntry[]>(() => {
    if (!bundle) return [];
    const list: GlossaryEntry[] = [];
    for (const ism of bundle.isms) {
      for (const node of ism.nodes) {
        if (node.type !== 'concept') continue;
        const init = (toPinyinInitials(node.title)[0] ?? '#').toUpperCase();
        list.push({
          node,
          ismId: ism.id,
          ismTitle: ism.title,
          world: ism.world,
          initial: /[A-Z]/.test(init) ? init : '#',
        });
      }
    }
    return list.sort((a, b) => a.initial.localeCompare(b.initial) || a.node.title.localeCompare(b.node.title, 'zh-CN'));
  }, [bundle]);

  const letters = useMemo(() => {
    const set = new Set(entries.map((e) => e.initial));
    return ['ALL', ...Array.from(set).sort()];
  }, [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (ismFilter !== 'all' && e.ismId !== ismFilter) return false;
      if (letterFilter !== 'ALL' && e.initial !== letterFilter) return false;
      if (!q) return true;
      return (
        e.node.title.toLowerCase().includes(q) ||
        e.node.enTitle.toLowerCase().includes(q) ||
        e.node.definition.toLowerCase().includes(q)
      );
    });
  }, [entries, ismFilter, letterFilter, query]);

  return (
    <div className="min-h-screen w-full bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <TopHudBar mode="subpage" onOpenSearch={onOpenSearch} />

      <main className="mx-auto w-full max-w-[1280px] px-5 pb-20 pt-24 md:px-10 md:pt-28">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
          <div>
            <div className="flex items-center gap-2 text-[14px] text-[var(--text-muted)]">
              <BookMarked className="h-4 w-4 text-[var(--accent-sea)]" />
              <span>核心概念术语索引（A–Z 拼音排序）</span>
            </div>
            <h1 className="font-serif-display mt-2 text-[32px] font-bold text-[var(--text-primary)] md:text-[40px]">
              哲学与心理学核心术语词典
            </h1>
            <p className="mt-2 text-[15px] text-[var(--text-secondary)]">
              汇集 48 个高密度核心概念，提供精简定义、双语术语及概念对照入口。
            </p>
          </div>
          <Link
            to="/quotes"
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-2 text-[14px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <Quote className="h-4 w-4 text-[var(--accent-sky)]" />
            <span>查看名句墙</span>
          </Link>
        </header>

        <section className="mb-6 space-y-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="overflow-x-auto pb-1">
              <Tabs<string>
                value={ismFilter}
                onChange={setIsmFilter}
                items={[
                  { id: 'all', label: '全部概念', count: entries.length },
                  { id: 'existentialism', label: '存在主义' },
                  { id: 'stoicism', label: '斯多葛主义' },
                  { id: 'nihilism', label: '虚无主义' },
                  { id: 'psychoanalysis', label: '精神分析' },
                  { id: 'positive-psychology', label: '积极心理学' },
                  { id: 'behaviorism', label: '行为主义' },
                ]}
              />
            </div>
            <div className="w-full lg:w-72">
              <SearchBox value={query} onChange={setQuery} placeholder="检索术语中英文或释义…" />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {letters.map((lt) => (
              <button
                key={lt}
                type="button"
                onClick={() => setLetterFilter(lt)}
                className={`min-w-[34px] cursor-pointer rounded-[8px] border px-2 py-1 font-mono text-[14px] transition ${
                  letterFilter === lt
                    ? 'border-[var(--accent-sky-border)] bg-[var(--accent-sky-soft)] font-semibold text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {lt === 'ALL' ? '全部' : lt}
              </button>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((item) => (
            <Card key={item.node.id} world={item.world} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-grid h-6 w-6 place-items-center rounded-[4px] bg-[var(--bg-hover)] font-mono text-[14px] font-bold text-[var(--text-primary)]">
                    {item.initial}
                  </span>
                  <Tag tone={item.world}>{item.ismTitle}</Tag>
                </div>
                <span className="font-mono text-[14px] text-[var(--text-muted)]">
                  {item.node.enTitle}
                </span>
              </div>

              <h2 className="font-serif-display mt-3 text-[20px] font-bold text-[var(--text-primary)]">
                {item.node.title}
              </h2>
              <p className="mt-2 text-[14px] leading-[1.7] text-[var(--text-secondary)]">
                {item.node.definition}
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-[14px]">
                <button
                  type="button"
                  onClick={() => navigate(`/compare?a=${encodeURIComponent(item.node.id)}`)}
                  className="cursor-pointer text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
                >
                  加入概念对照 →
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/${item.world}/${item.ismId}/node/${item.node.slug}`)}
                  className="inline-flex cursor-pointer items-center gap-1 font-medium text-[var(--accent-sky)] hover:underline"
                >
                  <span>打开完整节点</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </Card>
          ))}
        </section>
      </main>
    </div>
  );
}
