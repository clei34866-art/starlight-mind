import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookMarked, Copy, Download, Quote } from 'lucide-react';
import type { KnowledgeNode, Manifest, UniverseBundle, WorldId } from '@starlight/schema';
import { TopHudBar } from '../components/TopHudBar';
import { dataProvider } from '../data/provider';
import { Card, SearchBox, Tabs, Tag, useToastStore } from '../ui';

interface QuotesPageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

interface QuoteItem {
  node: KnowledgeNode;
  ismId: string;
  ismTitle: string;
  world: WorldId;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const ch of text) {
    const t = cur + ch;
    if (ctx.measureText(t).width > maxW && cur.length > 0) {
      lines.push(cur);
      cur = ch;
    } else {
      cur = t;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function exportQuoteCardPng(item: QuoteItem): string {
  const W = 900;
  const H = 1200;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const isSea = item.world === 'sea';
  const accent = isSea ? '#D9A441' : '#D9A441';
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, isSea ? '#04131c' : '#070b1a');
  g.addColorStop(1, '#040812');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, W - 84, H - 84);

  ctx.fillStyle = accent;
  ctx.font = '600 22px "Noto Sans SC", sans-serif';
  ctx.fillText(`${item.ismTitle} · ${item.node.title}`, 90, 126);

  ctx.fillStyle = '#f6f3ec';
  ctx.font = '700 44px "Noto Serif SC", serif';
  let y = 320;
  for (const ln of wrapLines(ctx, `“${item.node.quote.text}”`, W - 180).slice(0, 8)) {
    ctx.fillText(ln, 90, y);
    y += 72;
  }

  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '400 24px "Noto Sans SC", sans-serif';
  ctx.fillText(`—— ${item.node.quote.attribution}`, 90, Math.min(H - 220, y + 60));

  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '400 20px "Noto Sans SC", sans-serif';
  ctx.fillText('星空心灵 Starlight Mind · 原话名句卡片', 90, H - 94);

  return canvas.toDataURL('image/png');
}

export function QuotesPage({ onOpenSearch }: QuotesPageProps) {
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);
  const [bundle, setBundle] = useState<UniverseBundle | null>(null);
  const [ismFilter, setIsmFilter] = useState('all');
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

  const allQuotes = useMemo<QuoteItem[]>(() => {
    if (!bundle) return [];
    const list: QuoteItem[] = [];
    for (const ism of bundle.isms) {
      for (const node of ism.nodes) {
        list.push({ node, ismId: ism.id, ismTitle: ism.title, world: ism.world });
      }
    }
    return list;
  }, [bundle]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allQuotes.filter((item) => {
      if (ismFilter !== 'all' && item.ismId !== ismFilter) return false;
      if (!q) return true;
      return (
        item.node.quote.text.toLowerCase().includes(q) ||
        item.node.quote.attribution.toLowerCase().includes(q) ||
        item.node.title.toLowerCase().includes(q)
      );
    });
  }, [allQuotes, ismFilter, query]);

  const handleCopy = async (item: QuoteItem) => {
    try {
      await navigator.clipboard.writeText(
        `“${item.node.quote.text}” —— ${item.node.quote.attribution}（摘自 星空心灵 · ${item.ismTitle}）`,
      );
      pushToast('名句与出处已复制', 'success');
    } catch {
      pushToast('复制失败，请手动选中复制', 'warning');
    }
  };

  const handleDownloadCard = (item: QuoteItem) => {
    const dataUrl = exportQuoteCardPng(item);
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `quote-${item.node.slug}.png`;
    a.click();
    pushToast('名句分享卡已下载', 'success');
  };

  return (
    <div className="min-h-screen w-full bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <TopHudBar mode="subpage" onOpenSearch={onOpenSearch} />

      <main className="mx-auto w-full max-w-[1280px] px-5 pb-20 pt-24 md:px-10 md:pt-28">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
          <div>
            <div className="flex items-center gap-2 text-[14px] text-[var(--text-muted)]">
              <Quote className="h-4 w-4 text-[var(--accent-sky)]" />
              <span>双界 144 节点引文墙</span>
            </div>
            <h1 className="font-serif-display mt-2 text-[32px] font-bold text-[var(--text-primary)] md:text-[40px]">
              思想名句墙
            </h1>
            <p className="mt-2 text-[15px] text-[var(--text-secondary)]">
              收录全站 144 个节点的代表引文与思想格言，支持一键复制与高清分享卡导出。
            </p>
          </div>
          <Link
            to="/glossary"
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-2 text-[14px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <BookMarked className="h-4 w-4 text-[var(--accent-sea)]" />
            <span>前往术语词典</span>
          </Link>
        </header>

        <section className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="overflow-x-auto pb-1">
            <Tabs<string>
              value={ismFilter}
              onChange={setIsmFilter}
              items={[
                { id: 'all', label: '全部', count: allQuotes.length },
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
            <SearchBox value={query} onChange={setQuery} placeholder="搜索名句、作者或概念…" />
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.slice(0, 60).map((item) => (
            <Card key={item.node.id} world={item.world} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Tag tone={item.world}>{item.ismTitle}</Tag>
                  <span className="text-[14px] text-[var(--text-muted)]">{item.node.title}</span>
                </div>
                <blockquote className="mt-4">
                  <p className="font-serif-display text-[17px] leading-[1.7] text-[var(--text-primary)]">
                    “{item.node.quote.text}”
                  </p>
                  <footer className="mt-2.5 text-[14px] text-[var(--text-muted)]">
                    —— {item.node.quote.attribution}
                  </footer>
                </blockquote>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-[14px]">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleCopy(item)}
                    className="inline-flex cursor-pointer items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>复制</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadCard(item)}
                    className="inline-flex cursor-pointer items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>出图</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/${item.world}/${item.ismId}/node/${item.node.slug}`)}
                  className="inline-flex cursor-pointer items-center gap-1 text-[var(--accent-sky)] hover:underline"
                >
                  <span>溯源节点</span>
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
