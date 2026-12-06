import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Download,
  Network,
  Sparkles,
  Square,
  User,
  Volume2,
} from 'lucide-react';
import type { IsmData, KnowledgeNode, Manifest } from '@starlight/schema';
import { TopHudBar } from '../components/TopHudBar';
import { dataProvider } from '../data/provider';
import { READING_PATHS_V2 } from '../data/readingPathsV2';
import { Button, Card, Tag, useToastStore } from '../ui';
import { pickTenMinutePrimer } from '../utils/ismHelpers';

interface QuickGuidePageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

const ALL_ISMS = [
  { id: 'existentialism', label: '存在主义', world: 'sky' as const },
  { id: 'stoicism', label: '斯多葛主义', world: 'sky' as const },
  { id: 'nihilism', label: '虚无主义', world: 'sky' as const },
  { id: 'psychoanalysis', label: '精神分析', world: 'sea' as const },
  { id: 'positive-psychology', label: '积极心理学', world: 'sea' as const },
  { id: 'behaviorism', label: '行为主义', world: 'sea' as const },
];

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const ch of text) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      lines.push(line);
      line = ch;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function renderQuickGuidePng(ism: IsmData, concepts: KnowledgeNode[], figure: KnowledgeNode | null, book: KnowledgeNode | null): string {
  const W = 1080;
  const H = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const isSea = ism.world === 'sea';
  const accent = isSea ? '#D9A441' : '#D9A441';

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, isSea ? '#04131c' : '#070b1a');
  bg.addColorStop(1, '#050812');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  ctx.fillStyle = accent;
  ctx.font = '600 22px "Noto Sans SC", sans-serif';
  ctx.fillText(`星空心灵 · 10 分钟读懂「${ism.title}」`, 76, 102);

  ctx.fillStyle = '#f6f3ec';
  ctx.font = '700 64px "Noto Serif SC", serif';
  ctx.fillText(ism.title, 76, 186);

  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '400 24px "Noto Sans SC", sans-serif';
  let y = 244;
  for (const ln of wrapLines(ctx, ism.epigraph, W - 152).slice(0, 2)) {
    ctx.fillText(ln, 76, y);
    y += 38;
  }

  y = 350;
  concepts.forEach((c, idx) => {
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(72, y, W - 144, 210, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(`CONCEPT 0${idx + 1}`, 104, y + 44);

    ctx.fillStyle = '#f6f3ec';
    ctx.font = '700 30px "Noto Serif SC", serif';
    ctx.fillText(c.title, 104, y + 88);

    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '400 22px "Noto Sans SC", sans-serif';
    let cy = y + 130;
    for (const ln of wrapLines(ctx, c.definition, W - 210).slice(0, 2)) {
      ctx.fillText(ln, 104, cy);
      cy += 34;
    }
    y += 234;
  });

  if (figure) {
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.beginPath();
    ctx.roundRect(72, y, W - 144, 156, 16);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.font = '600 19px "Noto Sans SC", sans-serif';
    ctx.fillText('核心代表人物', 104, y + 40);
    ctx.fillStyle = '#f6f3ec';
    ctx.font = '700 28px "Noto Serif SC", serif';
    ctx.fillText(figure.title, 104, y + 80);
    ctx.fillStyle = 'rgba(255,255,255,0.74)';
    ctx.font = '400 20px "Noto Sans SC", sans-serif';
    ctx.fillText(wrapLines(ctx, figure.definition, W - 210)[0] ?? '', 104, y + 122);
    y += 178;
  }

  if (book) {
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.beginPath();
    ctx.roundRect(72, y, W - 144, 156, 16);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.font = '600 19px "Noto Sans SC", sans-serif';
    ctx.fillText('必读第一本原典', 104, y + 40);
    ctx.fillStyle = '#f6f3ec';
    ctx.font = '700 28px "Noto Serif SC", serif';
    ctx.fillText(book.title, 104, y + 80);
    ctx.fillStyle = 'rgba(255,255,255,0.74)';
    ctx.font = '400 20px "Noto Sans SC", sans-serif';
    ctx.fillText(wrapLines(ctx, book.definition, W - 210)[0] ?? '', 104, y + 122);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '400 20px "Noto Sans SC", sans-serif';
  ctx.fillText('星空心灵 Starlight Mind · 哲学在星空 · 心理学在深海', W / 2, H - 72);

  return canvas.toDataURL('image/png');
}

export function QuickGuidePage({ onOpenSearch }: QuickGuidePageProps) {
  const { ismId = 'existentialism' } = useParams();
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);
  const [ism, setIsm] = useState<IsmData | null>(null);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    let cancelled = false;
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    void dataProvider.getIsm(ismId).then((data) => {
      if (!cancelled) setIsm(data);
    });
    return () => {
      cancelled = true;
      window.speechSynthesis?.cancel();
    };
  }, [ismId]);

  const primer = useMemo(() => (ism ? pickTenMinutePrimer(ism) : null), [ism]);
  const paths = READING_PATHS_V2[ismId] ?? [];

  const handleToggleSpeech = () => {
    if (!ism || !primer) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      pushToast('当前浏览器不支持语音朗读', 'warning');
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const script = [
      `10 分钟读懂${ism.title}。${ism.epigraph}`,
      ...primer.concepts.map((c, i) => `第${i + 1}个核心概念：${c.title}。${c.definition}`),
      primer.figure ? `核心人物：${primer.figure.title}。${primer.figure.definition}` : '',
      primer.book ? `建议从${primer.book.title}读起。${primer.book.definition}` : '',
    ]
      .filter(Boolean)
      .join(' ');
    const utt = new SpeechSynthesisUtterance(script);
    utt.lang = 'zh-CN';
    utt.rate = 0.98;
    utt.onend = () => setSpeaking(false);
    utt.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utt);
  };

  const handleDownloadPoster = () => {
    if (!ism || !primer) return;
    const url = renderQuickGuidePng(ism, primer.concepts, primer.figure, primer.book);
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `10min-${ism.id}.png`;
    a.click();
    pushToast('10 分钟速览长图 PNG 已保存', 'success');
  };

  return (
    <div className="min-h-screen w-full bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <TopHudBar
        mode="subpage"
        activeWorld={ism?.world ?? 'sky'}
        onOpenSearch={onOpenSearch}
      />

      <main className="mx-auto w-full max-w-[1100px] px-5 pb-20 pt-24 md:px-10 md:pt-28">
        {/* Top Ism Selector */}
        <nav className="mb-8 flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-4">
          {ALL_ISMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(`/quick/${item.id}`)}
              className={`cursor-pointer rounded-[var(--radius-control)] border px-4 py-1.5 text-[14px] transition ${
                item.id === ismId
                  ? item.world === 'sea'
                    ? 'border-[var(--accent-sea-border)] bg-[var(--accent-sea-soft)] font-medium text-[var(--text-primary)]'
                    : 'border-[var(--accent-sky-border)] bg-[var(--accent-sky-soft)] font-medium text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {!ism || !primer ? (
          <div className="py-16 text-center text-[15px] text-[var(--text-secondary)]">
            正在整理「{ismId}」速览长图…
          </div>
        ) : (
          <div className="space-y-8">
            <header className="flex flex-col justify-between gap-6 rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 md:flex-row md:items-center md:p-8">
              <div className="max-w-[38em]">
                <Tag tone={ism.world}>{ism.world === 'sky' ? '哲学星空 · 速览长图' : '心理深海 · 速览长图'}</Tag>
                <h1 className="font-serif-display mt-3 text-[34px] font-bold text-[var(--text-primary)] md:text-[44px]">
                  10 分钟读懂「{ism.title}」
                </h1>
                <p className="mt-3 text-[16px] leading-[1.7] text-[var(--text-secondary)]">
                  {ism.epigraph}
                </p>
              </div>
              <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row md:flex-col">
                <Button
                  variant="primary"
                  world={ism.world}
                  onClick={handleDownloadPoster}
                  leftIcon={<Download className="h-4 w-4" />}
                >
                  导出速览长图 PNG
                </Button>
                <Button
                  variant="secondary"
                  world="neutral"
                  onClick={handleToggleSpeech}
                  leftIcon={speaking ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                >
                  {speaking ? '停止有声导读' : '朗读 10 分钟速览'}
                </Button>
                <Button
                  variant="text"
                  onClick={() => navigate(`/${ism.world}/${ism.id}/graph`)}
                  leftIcon={<Network className="h-4 w-4" />}
                >
                  进入 2D 星图
                </Button>
              </div>
            </header>

            {/* 3 Concepts */}
            <section className="space-y-4">
              <h2 className="font-serif-display flex items-center gap-2 text-[22px] font-bold text-[var(--text-primary)]">
                <Sparkles className="h-5 w-5 text-[var(--accent-sky)]" />
                <span>三枚核心概念支柱</span>
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {primer.concepts.map((c, idx) => (
                  <Card
                    key={c.id}
                    interactive
                    world={ism.world}
                    onClick={() => navigate(`/${ism.world}/${ism.id}/node/${c.slug}`)}
                    className="flex flex-col justify-between p-5"
                  >
                    <div>
                      <Tag tone={ism.world}>概念 0{idx + 1}</Tag>
                      <h3 className="font-serif-display mt-3 text-[20px] font-bold text-[var(--text-primary)]">
                        {c.title}
                      </h3>
                      <p className="mt-2 text-[14px] leading-[1.7] text-[var(--text-secondary)]">
                        {c.definition}
                      </p>
                      <ul className="mt-3 space-y-1 text-[14px] text-[var(--text-muted)]">
                        {c.points.slice(0, 2).map((pt, pIdx) => (
                          <li key={pIdx}>· {pt}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="mt-4 inline-flex items-center gap-1 text-[14px] text-[var(--accent-sky)]">
                      <span>阅读完整卡片</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </div>
                  </Card>
                ))}
              </div>
            </section>

            {/* 1 Figure + 1 Book */}
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {primer.figure && (
                <Card
                  interactive
                  world={ism.world}
                  onClick={() => navigate(`/${ism.world}/${ism.id}/node/${primer.figure!.slug}`)}
                  className="p-5"
                >
                  <Tag tone="neutral">
                    <User className="mr-1 inline h-3.5 w-3.5" />
                    核心代表人物
                  </Tag>
                  <h3 className="font-serif-display mt-3 text-[22px] font-bold text-[var(--text-primary)]">
                    {primer.figure.title}
                  </h3>
                  <p className="mt-2 text-[14px] leading-[1.7] text-[var(--text-secondary)]">
                    {primer.figure.definition}
                  </p>
                  <blockquote className="mt-3 border-l-2 border-[var(--border-subtle)] pl-3 text-[14px] italic text-[var(--text-muted)]">
                    “{primer.figure.quote.text}”
                  </blockquote>
                </Card>
              )}

              {primer.book && (
                <Card
                  interactive
                  world={ism.world}
                  onClick={() => navigate(`/${ism.world}/${ism.id}/node/${primer.book!.slug}`)}
                  className="p-5"
                >
                  <Tag tone="neutral">
                    <BookOpen className="mr-1 inline h-3.5 w-3.5" />
                    推荐第一本原典
                  </Tag>
                  <h3 className="font-serif-display mt-3 text-[22px] font-bold text-[var(--text-primary)]">
                    {primer.book.title}
                  </h3>
                  <p className="mt-2 text-[14px] leading-[1.7] text-[var(--text-secondary)]">
                    {primer.book.definition}
                  </p>
                  <blockquote className="mt-3 border-l-2 border-[var(--border-subtle)] pl-3 text-[14px] italic text-[var(--text-muted)]">
                    “{primer.book.quote.text}”
                  </blockquote>
                </Card>
              )}
            </section>

            {/* 3 Curated Paths */}
            {paths.length > 0 && (
              <section className="rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6">
                <h2 className="font-serif-display text-[20px] font-bold text-[var(--text-primary)]">
                  接下来可以按这 3 条路径深入探索
                </h2>
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                  {paths.map((p) => {
                    const firstSlug = p.stepIds[0]?.split(':').pop() ?? '';
                    return (
                      <div
                        key={p.id}
                        className="flex flex-col justify-between rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
                      >
                        <div>
                          <Tag tone={ism.world}>{p.levelLabel}</Tag>
                          <h3 className="mt-2.5 text-[16px] font-semibold text-[var(--text-primary)]">
                            {p.title}
                          </h3>
                          <p className="mt-1 text-[14px] text-[var(--text-muted)]">{p.subtitle}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate(`/${ism.world}/${ism.id}/node/${firstSlug}`)}
                          className="mt-4 inline-flex cursor-pointer items-center gap-1 text-[14px] font-medium text-[var(--accent-sky)] hover:underline"
                        >
                          <span>从第一站读起</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
