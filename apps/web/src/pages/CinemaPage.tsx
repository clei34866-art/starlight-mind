import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Clapperboard,
  ExternalLink,
  Film,
  NotebookPen,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { Manifest } from '@starlight/schema';
import { TopHudBar } from '../components/TopHudBar';
import {
  CINEMA_ENTRIES,
  ISM_TITLE_SHORTS,
  VIEWING_PATHS,
  type CinemaEntry,
} from '../data/cinemaData';
import { useUserStore } from '../store/useUserStore';
import { Button, Card, Drawer, Tabs, Tag, useToastStore } from '../ui';

interface CinemaPageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

export function CinemaPage({ onOpenSearch }: CinemaPageProps) {
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);

  const filmNotes = useUserStore((s) => s.filmNotes);
  const saveFilmNote = useUserStore((s) => s.saveFilmNote);

  const [cinemaMode, setCinemaMode] = useState(false);
  const [tab, setTab] = useState<'films' | 'paths' | 'shorts'>('films');
  const [ismFilter, setIsmFilter] = useState('all');
  const [selectedFilm, setSelectedFilm] = useState<CinemaEntry | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // Title Short Animation Preview
  const [activeShortIdx, setActiveShortIdx] = useState(0);
  const [shortBeat, setShortBeat] = useState<1 | 2 | 3>(1);
  const [playingShort, setPlayingShort] = useState(false);

  const filteredFilms = useMemo(() => {
    if (ismFilter === 'all') return CINEMA_ENTRIES;
    return CINEMA_ENTRIES.filter((f) => f.ismId === ismFilter);
  }, [ismFilter]);

  const handleSelectFilm = (film: CinemaEntry) => {
    setSelectedFilm(film);
    setNoteDraft(filmNotes[film.id]?.text ?? '');
  };

  const handleSaveFilmNote = (text: string) => {
    setNoteDraft(text);
    if (!selectedFilm) return;
    saveFilmNote({
      filmId: selectedFilm.id,
      filmTitle: selectedFilm.title,
      ismId: selectedFilm.ismId,
      nodeIds: selectedFilm.sceneCard.linkedNodeIds.map((n) => n.nodeId),
      text,
    });
  };

  const playTitleShort = (idx: number) => {
    setActiveShortIdx(idx);
    setShortBeat(1);
    setPlayingShort(true);
    window.setTimeout(() => setShortBeat(2), 1600);
    window.setTimeout(() => {
      setShortBeat(3);
      setPlayingShort(false);
    }, 3400);
  };

  const activeShort = ISM_TITLE_SHORTS[activeShortIdx] ?? ISM_TITLE_SHORTS[0];

  return (
    <div
      className={`min-h-screen w-full transition-colors duration-300 ${
        cinemaMode
          ? 'bg-[#03050a] text-[#f5f2eb]'
          : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
      }`}
    >
      {/* Optional Widescreen Letterbox Bars in Cinema Mode */}
      {cinemaMode && (
        <>
          <div className="pointer-events-none fixed inset-x-0 top-0 z-10 h-3 bg-black" />
          <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 h-3 bg-black" />
        </>
      )}

      <TopHudBar mode="subpage" onOpenSearch={onOpenSearch} />

      <main className="mx-auto w-full max-w-[1280px] px-5 pb-20 pt-24 md:px-10 md:pt-28">
        <header className="mb-8 border-b border-[var(--border-subtle)] pb-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[13px] text-[var(--text-muted)]">
                <Film className="h-4 w-4 text-[var(--accent-sky)]" />
                <span>银幕意象 × 哲学心理学对照导览（纯文本场景解析，不含侵权片段与截图）</span>
              </div>
              <h1 className="font-serif-display mt-2 text-[32px] font-bold md:text-[40px]">
                主义影单与银幕场景解读
              </h1>
              <p className="mt-2 max-w-[44em] text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                挑选 24 部跨越六大流派的高分经典影片，附可点选的场景哲学解析卡、观影顺读三节点与私人观后感笔记。
              </p>
            </div>

            <Button
              variant={cinemaMode ? 'primary' : 'secondary'}
              world="sky"
              data-testid="cinema-mode-toggle"
              leftIcon={<Clapperboard className="h-4 w-4" />}
              onClick={() => {
                setCinemaMode((v) => !v);
                pushToast(cinemaMode ? '已退出沉浸影院模式' : '已切换沉浸暗调影院模式', 'info');
              }}
            >
              {cinemaMode ? '影院模式：开' : '开启影院模式'}
            </Button>
          </div>

          <div className="mt-6">
            <Tabs<'films' | 'paths' | 'shorts'>
              value={tab}
              onChange={setTab}
              items={[
                { id: 'films', label: '主义影单', count: CINEMA_ENTRIES.length },
                { id: 'paths', label: '看电影读三节点', count: VIEWING_PATHS.length },
                { id: 'shorts', label: '片头字幕短片', count: ISM_TITLE_SHORTS.length },
              ]}
            />
          </div>
        </header>

        {/* Tab 1: Curated Film List */}
        {tab === 'films' && (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['all', '全部 24 部'],
                  ['existentialism', '存在主义'],
                  ['stoicism', '斯多葛主义'],
                  ['nihilism', '虚无主义'],
                  ['behaviorism', '行为主义'],
                  ['positive-psychology', '积极心理学'],
                  ['psychoanalysis', '精神分析'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setIsmFilter(id)}
                  className={`cursor-pointer rounded-full border px-3.5 py-1 text-[13px] transition ${
                    ismFilter === id
                      ? 'border-[var(--accent-sky-border)] bg-[var(--accent-sky-soft)] font-medium text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredFilms.map((film) => {
                const hasNote = Boolean(filmNotes[film.id]?.text?.trim());
                return (
                  <Card
                    key={film.id}
                    interactive
                    world={film.world}
                    onClick={() => handleSelectFilm(film)}
                    className={`flex flex-col justify-between p-5 ${
                      cinemaMode ? 'border-white/12 bg-[#070b14]' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Tag tone={film.world}>{film.ismTitle}</Tag>
                        <span className="font-mono text-[12px] text-[var(--text-muted)]">
                          {film.year} · {film.director}
                        </span>
                      </div>
                      <h2 className="font-serif-display mt-3 text-[21px] font-bold text-[var(--text-primary)]">
                        {film.title}
                      </h2>
                      <div className="font-mono text-[12px] text-[var(--text-muted)]">
                        {film.enTitle}
                      </div>
                      <p className="mt-2.5 text-[14px] leading-[1.65] text-[var(--text-secondary)]">
                        {film.tagline}
                      </p>

                      <blockquote className="mt-3 rounded-[10px] border border-[var(--border-subtle)] bg-black/20 px-3 py-2 text-[13px] italic text-[var(--text-secondary)]">
                        {film.sceneCard.quoteLine}
                      </blockquote>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-[13px]">
                      <span className="text-[var(--accent-sky)]">打开场景解读卡 →</span>
                      {hasNote && (
                        <span className="inline-flex items-center gap-1 text-[var(--status-success)]">
                          <NotebookPen className="h-3.5 w-3.5" />
                          <span>已记影评</span>
                        </span>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 2: Curated Film -> 3 Nodes Viewing Paths */}
        {tab === 'paths' && (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {VIEWING_PATHS.map((vp) => (
              <Card key={vp.id} world={vp.world} className="space-y-4 p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Tag tone={vp.world}>{vp.ismTitle}</Tag>
                  <span className="text-[13px] font-medium text-[var(--accent-sky)]">
                    代表影片 · {vp.filmTitle}
                  </span>
                </div>
                <p className="text-[15px] font-medium text-[var(--text-primary)]">{vp.summary}</p>

                <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                  {vp.nodes.map((n, idx) => (
                    <button
                      key={n.nodeId}
                      type="button"
                      onClick={() => navigate(`/${vp.world}/${vp.ismId}/node/${n.slug}`)}
                      className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-left transition hover:border-[var(--accent-sky-border)]"
                    >
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                          0{idx + 1}. {n.title}
                        </div>
                        <div className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
                          {n.angle}
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                    </button>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Tab 3: Animated Kinetic Typography Title Shorts */}
        {tab === 'shorts' && (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2">
              {ISM_TITLE_SHORTS.map((s, idx) => (
                <button
                  key={s.ismId}
                  type="button"
                  onClick={() => playTitleShort(idx)}
                  className={`cursor-pointer rounded-full border px-4 py-1.5 text-[13px] transition ${
                    activeShortIdx === idx
                      ? 'border-[var(--accent-sky-border)] bg-[var(--accent-sky-soft)] font-medium text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                  }`}
                >
                  {s.title}片头短片
                </button>
              ))}
            </div>

            <div className="relative overflow-hidden rounded-[24px] border border-[var(--border-subtle)] bg-[#03050a] px-6 py-16 text-center shadow-2xl md:px-14 md:py-24">
              {/* Letterbox 2.39:1 framing bars */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-black" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-black" />

              <div className="relative z-10 mx-auto max-w-2xl space-y-6">
                <div className="font-mono text-[12px] tracking-[0.26em] text-[#e4b363]">
                  {activeShort.enTitle}
                </div>
                <h2 className="font-serif-display text-[38px] font-bold tracking-[0.14em] text-[#f6f3ec] md:text-[52px]">
                  {activeShort.title}
                </h2>
                <p className="text-[18px] leading-[1.8] text-[#dce3ef] transition-opacity duration-500">
                  {shortBeat === 1
                    ? activeShort.openingLine
                    : shortBeat === 2
                      ? activeShort.coreTension
                      : activeShort.epigraph}
                </p>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
                  <Button
                    variant="primary"
                    world={activeShort.world}
                    onClick={() => playTitleShort(activeShortIdx)}
                    leftIcon={playingShort ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  >
                    {playingShort ? '重播三幕片头字幕' : '播放三幕片头字幕'}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => navigate(`/${activeShort.world}/${activeShort.ismId}`)}
                    leftIcon={<Sparkles className="h-4 w-4" />}
                  >
                    进入「{activeShort.title}」主视界
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Scene Analysis + Film Notes Drawer */}
      <Drawer
        open={Boolean(selectedFilm)}
        onClose={() => setSelectedFilm(null)}
        world={selectedFilm?.world ?? 'sky'}
        desktopWidthPx={480}
        title={
          selectedFilm ? (
            <div>
              <Tag tone={selectedFilm.world}>{selectedFilm.ismTitle}</Tag>
              <h2 className="font-serif-display mt-2 text-[24px] font-bold text-[var(--text-primary)]">
                {selectedFilm.title}
              </h2>
              <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
                {selectedFilm.director} · {selectedFilm.year} ·{' '}
                <span className="font-mono text-[12px]">{selectedFilm.enTitle}</span>
              </p>
            </div>
          ) : null
        }
      >
        {selectedFilm && (
          <div className="space-y-6 pb-4">
            <section>
              <div className="mb-1.5 text-[13px] font-medium text-[var(--text-muted)]">
                银幕经典场景解读卡 · {selectedFilm.sceneCard.sceneTitle}
              </div>
              <blockquote className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 font-serif-display text-[15px] italic text-[var(--text-primary)]">
                {selectedFilm.sceneCard.quoteLine}
              </blockquote>
              <p className="mt-3 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                {selectedFilm.sceneCard.analysis}
              </p>
            </section>

            <section>
              <div className="mb-2 text-[13px] font-medium text-[var(--text-muted)]">
                对应图谱核心概念节点
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedFilm.sceneCard.linkedNodeIds.map((ln) => (
                  <button
                    key={ln.nodeId}
                    type="button"
                    onClick={() => navigate(`/${ln.world}/${ln.ismId}/node/${ln.slug}`)}
                    className="cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-[13px] text-[var(--text-primary)] hover:border-[var(--accent-sky-border)]"
                  >
                    {ln.title} →
                  </button>
                ))}
              </div>
            </section>

            <section>
              <div className="mb-1.5 text-[13px] font-medium text-[var(--text-muted)]">
                我的观后感与思考笔记（本地自动保存）
              </div>
              <textarea
                value={noteDraft}
                onChange={(e) => handleSaveFilmNote(e.target.value)}
                rows={4}
                placeholder="看完这部电影的这一幕，你联想到了哪条概念或个人经历？"
                className="w-full resize-none rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-[14px] leading-[1.65] text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none focus:border-[var(--ring)]"
              />
              <div className="mt-1.5 flex items-center gap-1.5 text-[13px] text-[var(--text-muted)]">
                <Check className="h-3.5 w-3.5 text-[var(--status-success)]" />
                <span>影评与关联节点已自动持久化到本地档案</span>
              </div>
            </section>

            <div className="flex justify-end border-t border-[var(--border-subtle)] pt-3">
              <a
                href={`https://search.douban.com/movie/subject_search?search_text=${encodeURIComponent(
                  selectedFilm.title.replace(/[《》]/g, ''),
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
              >
                <span>在豆瓣查看完整电影条目</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
