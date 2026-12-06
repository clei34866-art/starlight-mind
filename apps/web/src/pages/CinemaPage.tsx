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
          ? 'bg-[#03050a] text-[var(--text-primary)]'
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
              <div className="flex items-center gap-2 text-[14px] text-[var(--text-muted)]">
                <Film className="h-4 w-4 text-[var(--accent-gold)]" />
                <span>银幕对照导览（纯文本场景解析，不含侵权片段与截图）</span>
              </div>
              <h1 className="font-serif-display mt-2 text-[32px] font-bold md:text-[48px]">
                主义影单与银幕场景解读
              </h1>
              <p className="mt-2 max-w-[36em] text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                挑选 24 部跨越六大流派的经典影片，区分已核实的原片台词与场景概述，附对应节点与观后感笔记。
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
                { id: 'shorts', label: '主义导语短幕', count: ISM_TITLE_SHORTS.length },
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
                  className={`cursor-pointer rounded-[var(--radius-control)] border px-4 py-1.5 text-[14px] transition ${
                    ismFilter === id
                      ? 'border-[var(--accent-gold-border)] bg-[var(--gold-veil)] font-medium text-[var(--text-primary)]'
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
                const isDialogue = film.sceneCard.quoteType === 'dialogue';
                return (
                  <Card
                    key={film.id}
                    interactive
                    world={film.world}
                    onClick={() => handleSelectFilm(film)}
                    className={`flex flex-col justify-between p-6 ${
                      cinemaMode ? 'border-[var(--accent-gold-border)] bg-[var(--bg-nihilism)]' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Tag tone={film.world}>{film.ismTitle}</Tag>
                        <span className="text-[14px] text-[var(--text-muted)]">
                          <span className="num">{film.year}</span> · {film.director}
                        </span>
                      </div>
                      <h2 className="font-serif-display mt-3 text-[24px] font-bold text-[var(--text-primary)]">
                        {film.title}
                      </h2>
                      <div className="mt-0.5 text-[14px] text-[var(--text-muted)]">
                        {film.enTitle}
                      </div>
                      <p className="mt-3 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                        {film.tagline}
                      </p>

                      {isDialogue ? (
                        <blockquote className="mt-4 rounded-[var(--radius-control)] border-l-2 border-[var(--accent-gold)] bg-[var(--gold-veil)] px-4 py-3 text-[14px] leading-[1.7] text-[var(--text-primary)]">
                          <p>{film.sceneCard.quoteLine}</p>
                          {film.sceneCard.speaker && (
                            <footer className="mt-1 text-[14px] text-[var(--text-muted)]">
                              — {film.sceneCard.speaker}
                            </footer>
                          )}
                        </blockquote>
                      ) : (
                        <div className="mt-4 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-4 py-3 text-[14px] leading-[1.7] text-[var(--text-secondary)]">
                          <span className="mr-1.5 font-medium text-[var(--accent-gold-light)]">场景概述：</span>
                          {film.sceneCard.quoteLine}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-[14px]">
                      <span className="text-[var(--accent-gold-light)]">打开场景解读卡 →</span>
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
                  <span className="text-[14px] font-medium text-[var(--accent-gold-light)]">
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
                      className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-left transition hover:border-[var(--accent-gold-border)]"
                    >
                      <div>
                        <div className="text-[15px] font-semibold text-[var(--text-primary)]">
                          <span className="num mr-1.5 text-[var(--accent-gold-light)]">0{idx + 1}.</span>
                          {n.title}
                        </div>
                        <div className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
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
                  className={`cursor-pointer rounded-[var(--radius-control)] border px-4 py-1.5 text-[14px] transition ${
                    activeShortIdx === idx
                      ? 'border-[var(--accent-gold-border)] bg-[var(--gold-veil)] font-medium text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                  }`}
                >
                  {s.title}导语短幕
                </button>
              ))}
            </div>

            <div className="folio-card relative overflow-hidden px-6 py-16 text-center md:px-14 md:py-24">
              <div className="relative z-10 mx-auto max-w-2xl space-y-6">
                <h2 className="font-serif-display text-[32px] font-bold tracking-[0.14em] text-[var(--text-primary)] md:text-[48px]">
                  {activeShort.title}
                </h2>
                <p className="text-[17px] leading-[1.8] text-[var(--text-secondary)] transition-opacity duration-500">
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
                    {playingShort ? '重播三幕导语' : '播放三幕导语'}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => navigate(`/${activeShort.world}/${activeShort.ismId}`)}
                    leftIcon={<Sparkles className="h-4 w-4" />}
                  >
                    进入「{activeShort.title}」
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
              <p className="mt-0.5 text-[14px] text-[var(--text-muted)]">
                {selectedFilm.director} · {selectedFilm.year} ·{' '}
                <span className="font-mono text-[14px]">{selectedFilm.enTitle}</span>
              </p>
            </div>
          ) : null
        }
      >
        {selectedFilm && (
          <div className="space-y-6 pb-4">
            <section>
              <div className="mb-2 text-[14px] font-medium text-[var(--text-muted)]">
                {selectedFilm.sceneCard.quoteType === 'dialogue' ? '原片台词与场景解读' : '场景概述与思想解读'} ·{' '}
                {selectedFilm.sceneCard.sceneTitle}
              </div>
              {selectedFilm.sceneCard.quoteType === 'dialogue' ? (
                <blockquote className="rounded-[var(--radius-control)] border-l-2 border-[var(--accent-gold)] bg-[var(--gold-veil)] px-4 py-3 font-serif-display text-[17px] leading-[1.7] text-[var(--text-primary)]">
                  <p>{selectedFilm.sceneCard.quoteLine}</p>
                  {selectedFilm.sceneCard.speaker && (
                    <footer className="mt-1.5 font-sans text-[14px] text-[var(--text-muted)]">
                      — {selectedFilm.sceneCard.speaker}
                    </footer>
                  )}
                </blockquote>
              ) : (
                <div className="rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-[15px] leading-[1.7] text-[var(--text-primary)]">
                  <span className="mr-1.5 font-medium text-[var(--accent-gold-light)]">场景概述：</span>
                  {selectedFilm.sceneCard.quoteLine}
                </div>
              )}
              <p className="mt-3 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                {selectedFilm.sceneCard.analysis}
              </p>
            </section>

            <section>
              <div className="mb-2 text-[14px] font-medium text-[var(--text-muted)]">
                对应图谱核心概念节点
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedFilm.sceneCard.linkedNodeIds.map((ln) => (
                  <button
                    key={ln.nodeId}
                    type="button"
                    onClick={() => navigate(`/${ln.world}/${ln.ismId}/node/${ln.slug}`)}
                    className="cursor-pointer rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-[14px] text-[var(--text-primary)] hover:border-[var(--accent-gold-border)]"
                  >
                    {ln.title} →
                  </button>
                ))}
              </div>
            </section>

            <section>
              <div className="mb-1.5 text-[14px] font-medium text-[var(--text-muted)]">
                我的观后感与思考笔记（本地自动保存）
              </div>
              <textarea
                value={noteDraft}
                onChange={(e) => handleSaveFilmNote(e.target.value)}
                rows={4}
                placeholder="看完这部电影的这一幕，你联想到了哪条概念或个人经历？"
                className="w-full resize-none rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-[15px] leading-[1.7] text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none focus:border-[var(--accent-gold)]"
              />
              <div className="mt-1.5 flex items-center gap-1.5 text-[14px] text-[var(--text-muted)]">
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
                className="inline-flex items-center gap-1.5 text-[14px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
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
