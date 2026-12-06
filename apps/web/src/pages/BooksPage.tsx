import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock, ExternalLink } from 'lucide-react';
import type { Manifest } from '@starlight/schema';
import { TopHudBar } from '../components/TopHudBar';
import { BOOKS_META, type BookDifficulty } from '../data/booksMeta';
import { Card, SearchBox, Tabs, Tag } from '../ui';

interface BooksPageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

const ISM_FILTER_ITEMS = [
  { id: 'all', label: '全部流派' },
  { id: 'existentialism', label: '存在主义' },
  { id: 'stoicism', label: '斯多葛主义' },
  { id: 'nihilism', label: '虚无主义' },
  { id: 'psychoanalysis', label: '精神分析' },
  { id: 'positive-psychology', label: '积极心理学' },
  { id: 'behaviorism', label: '行为主义' },
] as const;

const DIFFICULTY_TONE: Record<BookDifficulty, 'success' | 'sky' | 'warning'> = {
  入门: 'success',
  进阶: 'sky',
  硬核: 'warning',
};

export function BooksPage({ onOpenSearch }: BooksPageProps) {
  const navigate = useNavigate();
  const [ismFilter, setIsmFilter] = useState<string>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | BookDifficulty>('all');
  const [query, setQuery] = useState('');

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BOOKS_META.filter((b) => {
      if (ismFilter !== 'all' && b.ismId !== ismFilter) return false;
      if (difficultyFilter !== 'all' && b.difficulty !== difficultyFilter) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.enTitle.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.ismTitle.toLowerCase().includes(q)
      );
    });
  }, [ismFilter, difficultyFilter, query]);

  return (
    <div className="min-h-screen w-full bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <TopHudBar mode="subpage" onOpenSearch={onOpenSearch} />

      <main className="mx-auto w-full max-w-[1280px] px-5 pb-20 pt-24 md:px-10 md:pt-28">
        <header className="mb-8 border-b border-[var(--border-subtle)] pb-6">
          <div className="flex flex-wrap items-center gap-2 text-[14px] text-[var(--text-muted)]">
            <BookOpen className="h-4 w-4 text-[var(--accent-sky)]" />
            <span>原典书架与阅读阶梯</span>
          </div>
          <h1 className="font-serif-display mt-2 text-[32px] font-bold text-[var(--text-primary)] md:text-[40px]">
            六大主义核心原典书架
          </h1>
          <p className="mt-2 max-w-[42em] text-[15px] leading-[1.7] text-[var(--text-secondary)]">
            每本典籍均附带难度分级、参考阅读时长、中文常见译本线索及阅读切入建议，点击书卡即可直达对应图谱节点。
          </p>
        </header>

        {/* Filter & Search Toolbar */}
        <section className="mb-8 space-y-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="overflow-x-auto pb-1">
              <Tabs<string>
                value={ismFilter}
                onChange={setIsmFilter}
                items={ISM_FILTER_ITEMS.map((item) => ({
                  id: item.id,
                  label: item.label,
                }))}
              />
            </div>
            <div className="w-full lg:w-72">
              <SearchBox
                value={query}
                onChange={setQuery}
                placeholder="筛选书名、作者或英文原名…"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[14px] text-[var(--text-muted)]">阅读难度：</span>
            {(['all', '入门', '进阶', '硬核'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setDifficultyFilter(lvl)}
                className={`cursor-pointer rounded-[var(--radius-control)] border px-3.5 py-1 text-[14px] transition ${
                  difficultyFilter === lvl
                    ? 'border-[var(--accent-sky-border)] bg-[var(--accent-sky-soft)] font-medium text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {lvl === 'all' ? '全部级别' : lvl}
              </button>
            ))}
            <span className="ml-auto text-[14px] text-[var(--text-muted)]">
              共 {filteredBooks.length} 部典籍
            </span>
          </div>
        </section>

        {/* Books Grid */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredBooks.map((book) => {
            const doubanUrl = `https://search.douban.com/book/subject_search?search_text=${encodeURIComponent(
              book.title.replace(/[《》]/g, '') + ' ' + book.author,
            )}`;
            return (
              <Card
                key={book.nodeId}
                world={book.world}
                className="flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Tag tone={book.world}>{book.ismTitle}</Tag>
                      <Tag tone={DIFFICULTY_TONE[book.difficulty]}>{book.difficulty}</Tag>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-[14px] text-[var(--text-muted)]">
                      <Clock className="h-3.5 w-3.5" />
                      <span>约 {book.estimatedHours} 小时</span>
                    </span>
                  </div>

                  <h2 className="font-serif-display mt-3.5 text-[20px] font-bold text-[var(--text-primary)]">
                    {book.title}
                  </h2>
                  <p className="mt-0.5 text-[14px] text-[var(--text-muted)]">
                    {book.author} · {book.year} · <span className="font-mono text-[14px]">{book.enTitle}</span>
                  </p>

                  <p className="mt-3 text-[14px] leading-[1.65] text-[var(--text-secondary)]">
                    {book.readingAdvice}
                  </p>

                  <div className="mt-3 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px] text-[var(--text-secondary)]">
                    <span className="text-[var(--text-muted)]">常见中文版参考：</span>
                    {book.recommendedEdition}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-[14px]">
                  <button
                    type="button"
                    onClick={() => navigate(`/${book.world}/${book.ismId}/node/${book.slug}`)}
                    className="inline-flex cursor-pointer items-center gap-1 font-medium text-[var(--accent-sky)] hover:underline"
                  >
                    <span>在星图中阅读节点</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <a
                    href={doubanUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <span>豆瓣书目检索</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </Card>
            );
          })}
        </section>
      </main>
    </div>
  );
}
