import type { ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  GitCompare,
  MoreHorizontal,
  Play,
  Sparkles,
  Square,
  Star,
  Volume2,
} from 'lucide-react';
import type {
  IsmData,
  KnowledgeNode,
  RelatedNodeSummary,
  ResolvedVideoResult,
  VideoAttachment,
} from '@starlight/schema';
import { ambientAudio } from '../audio/ambientAudio';
import { CINEMA_ENTRIES } from '../data/cinemaData';
import { dataProvider } from '../data/provider';
import { useUserStore } from '../store/useUserStore';
import { Drawer, useToastStore } from '../ui';
import { assetUrl } from '../utils/assetUrl';
import {
  buildAnkiCsv,
  buildObsidianMarkdownBundle,
  triggerFileDownload,
} from '../utils/exportNotes';
import { StarCardModal } from './StarCardModal';

interface NodeCardDrawerProps {
  ism: IsmData;
  node: KnowledgeNode | null;
  compact?: boolean;
  topOffsetClass?: string;
  extraActionBar?: ReactNode;
  onClose: () => void;
  onNavigateNode: (node: KnowledgeNode) => void;
}

const TYPE_CN: Record<KnowledgeNode['type'], string> = {
  concept: '核心概念',
  figure: '代表人物',
  book: '经典著作',
  article: '学术文献',
};

function CollapsibleDrawerSection({
  title,
  meta,
  defaultOpen = false,
  resetKey,
  testId,
  children,
}: {
  title: string;
  meta?: string;
  defaultOpen?: boolean;
  resetKey: string;
  testId?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  useEffect(() => {
    setOpen(defaultOpen);
  }, [resetKey, defaultOpen]);

  return (
    <section className="border-t border-[var(--border-subtle)] pt-3">
      <button
        type="button"
        data-testid={testId}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-[var(--radius-control)] py-1.5 text-left transition hover:text-[var(--text-primary)]"
      >
        <span className="flex items-center gap-2 text-[15px] font-medium text-[var(--text-primary)]">
          <span>{title}</span>
          {meta && <span className="text-[14px] font-normal text-[var(--text-muted)]">{meta}</span>}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--accent-gold-light)] transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
          strokeWidth={1.5}
        />
      </button>
      {open && <div className="mt-3">{children}</div>}
    </section>
  );
}

const CHANNEL_BADGE: Record<'university' | 'public_media' | 'education_nonprofit', string> = {
  university: '高校公开课',
  public_media: '公共媒体',
  education_nonprofit: '教育公益',
};

export function NodeCardDrawer({
  ism,
  node,
  compact = false,
  topOffsetClass = 'md:top-0',
  extraActionBar,
  onClose,
  onNavigateNode,
}: NodeCardDrawerProps) {
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);

  const [related, setRelated] = useState<RelatedNodeSummary[]>([]);
  const [activeVideoIdx, setActiveVideoIdx] = useState(0);
  const [playingVideoIdx, setPlayingVideoIdx] = useState<number | null>(null);
  const [resolvingVideoIdx, setResolvingVideoIdx] = useState<number | null>(null);
  const [resolvedVideo, setResolvedVideo] = useState<ResolvedVideoResult | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [starCardOpen, setStarCardOpen] = useState(false);
  const resolveSeqRef = useRef(0);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const nodeId = node?.id ?? '';
  const visited = useUserStore((s) => (nodeId ? Boolean(s.visitedNodeIds[nodeId]) : false));
  const isFav = useUserStore((s) => (nodeId ? s.favorites.includes(nodeId) : false));
  const toggleFavorite = useUserStore((s) => s.toggleFavorite);
  const savedNote = useUserStore((s) => (nodeId ? s.notes[nodeId]?.text ?? '' : ''));
  const savedAt = useUserStore((s) => (nodeId ? s.notes[nodeId]?.updatedAt : undefined));
  const saveNote = useUserStore((s) => s.saveNote);
  const notesMap = useUserStore((s) => s.notes);

  const [draftNote, setDraftNote] = useState(savedNote);

  useEffect(() => {
    setDraftNote(savedNote);
  }, [nodeId, savedNote]);

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  useEffect(() => {
    stopSpeech();
    setMenuOpen(false);
    setStarCardOpen(false);
    if (!node) {
      setRelated([]);
      return;
    }

    resolveSeqRef.current += 1;
    setActiveVideoIdx(0);
    setPlayingVideoIdx(null);
    setResolvingVideoIdx(null);
    setResolvedVideo(null);
    ambientAudio.duckForVideo(false);

    let cancelled = false;
    void dataProvider.getRelatedNodes(ism.id, node.id).then((list) => {
      if (!cancelled) setRelated(list);
    });
    return () => {
      cancelled = true;
      ambientAudio.duckForVideo(false);
      stopSpeech();
    };
  }, [ism.id, node, stopSpeech]);

  // Close overflow menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const onDocDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDocDown);
    return () => window.removeEventListener('mousedown', onDocDown);
  }, [menuOpen]);

  const handleToggleSpeech = useCallback(() => {
    if (!node) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      pushToast('当前浏览器不支持语音朗读', 'warning');
      return;
    }
    if (speaking) {
      stopSpeech();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      `${node.title}。${node.definition} 核心观点：${node.points.join('。')} 原话摘录：${node.quote.text}`,
    );
    utterance.lang = 'zh-CN';
    utterance.rate = 0.98;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }, [node, pushToast, speaking, stopSpeech]);

  // Keyboard shortcuts F (favorite) / R (read aloud) / C (compare)
  useEffect(() => {
    if (!node) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement | null)?.isContentEditable) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'f') {
        e.preventDefault();
        toggleFavorite(node.id);
        pushToast(isFav ? '已取消收藏' : '已收藏节点卡片', 'success');
      } else if (key === 'r') {
        e.preventDefault();
        handleToggleSpeech();
      } else if (key === 'c') {
        e.preventDefault();
        navigate(`/compare?a=${encodeURIComponent(node.id)}`);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleToggleSpeech, isFav, navigate, node, pushToast, toggleFavorite]);

  const nodesLookup = useMemo(() => {
    const map = new Map<string, { ismTitle: string; node: KnowledgeNode }>();
    for (const n of ism.nodes) {
      map.set(n.id, { ismTitle: ism.title, node: n });
    }
    return map;
  }, [ism.nodes, ism.title]);

  const handlePlayVideo = async (videoIdx: number, video: VideoAttachment) => {
    const provider = video.bilibiliBvid ? 'bilibili' : video.youtubeId ? 'youtube' : null;
    const id = video.bilibiliBvid ?? video.youtubeId;
    if (!provider || !id) return;

    const seq = ++resolveSeqRef.current;
    setPlayingVideoIdx(videoIdx);
    setResolvingVideoIdx(videoIdx);
    setResolvedVideo(null);

    const res = await dataProvider.resolveVideo(
      provider,
      id,
      provider === 'bilibili' ? video.bilibiliPage : undefined,
    );
    if (seq !== resolveSeqRef.current) return;

    setResolvingVideoIdx(null);
    setResolvedVideo(res);
    ambientAudio.duckForVideo(res.status === 'ok' && Boolean(res.embedUrl));
  };

  if (!node) {
    return (
      <Drawer open={false} onClose={onClose} world={ism.world} testId="node-card-drawer">
        <div />
      </Drawer>
    );
  }

  const isSea = ism.world === 'sea';
  const accentText = isSea ? 'text-[var(--accent-sea)]' : 'text-[var(--star)]';
  const stepIndex = ism.readingPath?.steps.indexOf(node.id) ?? -1;
  const nodeIndexInIsm = ism.nodes.findIndex((n) => n.id === node.id);
  const catalogNum =
    stepIndex >= 0
      ? String(stepIndex + 1).padStart(2, '0')
      : String(Math.max(1, nodeIndexInIsm + 1)).padStart(2, '0');
  const currentVideo = node.videos[activeVideoIdx] ?? null;
  const biliWatchUrl = currentVideo?.bilibiliBvid
    ? `https://www.bilibili.com/video/${currentVideo.bilibiliBvid}${currentVideo.bilibiliPage && currentVideo.bilibiliPage > 1 ? `?p=${currentVideo.bilibiliPage}` : ''}`
    : null;
  const quoteExtra = node.quote;
  const gov = node.review;
  const isReviewed = gov?.status === 'human_reviewed';
  const linkedCinemaEntries = CINEMA_ENTRIES.filter(
    (film) =>
      node.relatedFilms?.includes(film.id) ||
      film.sceneCard.linkedNodeIds.some((ln) => ln.nodeId === node.id),
  );

  const handleNoteChange = (val: string) => {
    setDraftNote(val);
    saveNote({
      nodeId: node.id,
      slug: node.slug,
      ismId: ism.id,
      ismTitle: ism.title,
      world: ism.world,
      nodeTitle: node.title,
      text: val,
    });
  };

  const handleDownloadObsidian = () => {
    const targetNotes = notesMap[node.id]
      ? [notesMap[node.id]]
      : [
          {
            nodeId: node.id,
            slug: node.slug,
            ismId: ism.id,
            ismTitle: ism.title,
            world: ism.world,
            nodeTitle: node.title,
            text: draftNote.trim() || `> ${node.definition}`,
            updatedAt: new Date().toISOString(),
          },
        ];
    const md = buildObsidianMarkdownBundle(targetNotes, nodesLookup);
    triggerFileDownload(`${node.slug}-obsidian.md`, md, 'text/markdown;charset=utf-8');
    pushToast('已导出 Obsidian 双链笔记', 'success');
  };

  const handleDownloadAnki = () => {
    const csv = buildAnkiCsv([{ ismId: ism.id, ismTitle: ism.title, node }], notesMap);
    triggerFileDownload(`${node.slug}-anki.csv`, csv, 'text/csv;charset=utf-8');
    pushToast('已导出 Anki 记忆卡片 CSV', 'success');
  };

  const issueReportUrl = `https://github.com/clei34866-art/starlight-mind/issues/new?template=content-error.yml&node_id=${encodeURIComponent(node.id)}&title=${encodeURIComponent(`[内容纠错] ${ism.title} · ${node.title}`)}`;

  const headerTitle = (
    <div>
      <div className="text-[14px] text-[var(--accent-gold-light)]">
        {TYPE_CN[node.type]} · <span className="num">{catalogNum}</span>
      </div>
      <div className="mt-1 flex items-center gap-2.5">
        <h2 className="font-serif-display text-[24px] font-bold leading-snug text-[var(--text-primary)]">
          {node.title}
        </h2>
        {visited && (
          <span
            title="已点亮"
            role="img"
            aria-label="已点亮"
            className="inline-block h-2 w-2 shrink-0 rounded-full bg-[var(--accent-gold)] glow-star"
          />
        )}
      </div>
      {node.enTitle && (
        <p className="mt-0.5 text-[14px] text-[var(--text-muted)]">
          {node.enTitle}
        </p>
      )}
      <div className="mt-2 flex items-center gap-2">
        <span
          data-testid="node-review-badge"
          className={`inline-flex items-center rounded-[var(--radius-tag)] border px-2 py-0.5 text-[14px] ${
            isReviewed
              ? 'border-[var(--status-success)]/40 bg-[var(--status-success)]/10 text-[var(--status-success)]'
              : 'border-[var(--border-subtle)] bg-[var(--gold-veil)] text-[var(--text-secondary)]'
          }`}
        >
          {isReviewed
            ? `已人工审核${gov?.date ?? gov?.reviewedAt ? ` · ${gov?.date ?? gov?.reviewedAt}` : ''}`
            : 'AI 初稿 · 待人工校订'}
        </span>
      </div>
    </div>
  );

  const headerActions = (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        data-testid="drawer-more-actions-btn"
        aria-label="更多操作"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((o) => !o)}
        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
      >
        <MoreHorizontal className="h-4 w-4" strokeWidth={1.5} />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 top-10 z-50 w-48 border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/96 py-1.5 shadow-2xl backdrop-blur-xl"
        >
          <button
            type="button"
            role="menuitem"
            data-testid="drawer-favorite-btn"
            onClick={() => {
              toggleFavorite(node.id);
              setMenuOpen(false);
            }}
            className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2 text-left text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <span className="inline-flex items-center gap-2">
              <Star
                className={`h-3.5 w-3.5 ${isFav ? `fill-current ${accentText}` : 'text-[var(--text-muted)]'}`}
              />
              <span>{isFav ? '取消收藏' : '收藏卡片'}</span>
            </span>
            <kbd className="num text-[11px] text-[var(--text-muted)]">F</kbd>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              handleToggleSpeech();
              setMenuOpen(false);
            }}
            className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2 text-left text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <span className="inline-flex items-center gap-2">
              {speaking ? (
                <Square className="h-3.5 w-3.5 text-[var(--status-success)]" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              )}
              <span>{speaking ? '停止朗读' : '朗读卡片'}</span>
            </span>
            <kbd className="num text-[11px] text-[var(--text-muted)]">R</kbd>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              navigate(`/compare?a=${encodeURIComponent(node.id)}`);
            }}
            className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2 text-left text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <span className="inline-flex items-center gap-2">
              <GitCompare className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <span>概念对照</span>
            </span>
            <kbd className="num text-[11px] text-[var(--text-muted)]">C</kbd>
          </button>

          <div className="my-1 h-px bg-[var(--border-subtle)]" />

          <button
            type="button"
            role="menuitem"
            data-testid="drawer-starcard-btn"
            onClick={() => {
              setMenuOpen(false);
              setStarCardOpen(true);
            }}
            className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2 text-left text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <span className="inline-flex items-center gap-2">
              <Sparkles className={`h-3.5 w-3.5 ${accentText}`} />
              <span>生成星卡</span>
            </span>
            <span className="label-mono text-[9px] text-[var(--text-muted)]">PNG</span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      <Drawer
        open={Boolean(node)}
        onClose={() => {
          stopSpeech();
          onClose();
        }}
        title={headerTitle}
        headerActions={headerActions}
        headerExtra={extraActionBar}
        world={ism.world}
        desktopWidthPx={compact ? 404 : 464}
        topOffsetClass={topOffsetClass}
        scrollKey={node.id}
        testId="node-card-drawer"
      >
        <div className="space-y-4 pb-10">
          {/* 1. 核心定义（默认展开） */}
          <section>
            <h3 className="mb-2 text-[14px] font-medium text-[var(--accent-gold-light)]">核心定义</h3>
            <p className="text-[16px] leading-[1.7] text-[var(--text-primary)]">{node.definition}</p>
          </section>

          {/* 2. 核心观点（默认展开） */}
          <section className="border-t border-[var(--border-subtle)] pt-4">
            <h3 className="mb-2.5 text-[14px] font-medium text-[var(--accent-gold-light)]">核心观点</h3>
            <ol className="space-y-2.5">
              {node.points.map((pt, idx) => (
                <li
                  key={idx}
                  className="flex gap-3 text-[15px] leading-[1.7] text-[var(--text-secondary)]"
                >
                  <span className="num mt-0.5 shrink-0 text-[14px] text-[var(--accent-gold-light)]">
                    0{idx + 1}
                  </span>
                  <span>{pt}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* 3. 原话引文（默认折叠 — Project Book §4.2） */}
          <CollapsibleDrawerSection
            title="原话引文"
            meta={quoteExtra.paraphrase ? '意译归整' : undefined}
            resetKey={node.id}
            testId="drawer-section-quote"
          >
            <blockquote className="border-l-2 border-[var(--accent-gold)] py-1 pl-4">
              <p className="font-serif-display text-[17px] leading-[1.7] text-[var(--text-primary)]">
                “{node.quote.text}”
              </p>
              <footer className="mt-2 space-y-1 text-[14px] text-[var(--text-muted)]">
                <div>— {node.quote.attribution}</div>
                {(quoteExtra.translator || quoteExtra.edition || quoteExtra.page) && (
                  <div>
                    {[
                      quoteExtra.translator ? `译者：${quoteExtra.translator}` : '',
                      quoteExtra.edition ? `版本：${quoteExtra.edition}` : '',
                      quoteExtra.page ? `页码：${quoteExtra.page}` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                )}
              </footer>
            </blockquote>
          </CollapsibleDrawerSection>

          {/* 4. 精选学习视频（默认折叠 — 点击展开） */}
          <CollapsibleDrawerSection
            title="精选视频"
            meta={node.videos.length > 0 ? `${node.videos.length} 条` : '暂无'}
            resetKey={node.id}
            testId="drawer-section-video"
          >
            {node.videos.length > 1 && (
              <div className="mb-2 flex gap-3">
                {node.videos.map((v, i) => (
                  <button
                    key={v.title}
                    type="button"
                    onClick={() => {
                      resolveSeqRef.current += 1;
                      setActiveVideoIdx(i);
                      setPlayingVideoIdx(null);
                      setResolvingVideoIdx(null);
                      setResolvedVideo(null);
                      ambientAudio.duckForVideo(false);
                    }}
                    className={`num cursor-pointer text-[14px] transition ${
                      i === activeVideoIdx
                        ? 'text-[var(--accent-gold-light)] underline underline-offset-4'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    视频 0{i + 1}
                  </button>
                ))}
              </div>
            )}

            {currentVideo ? (
              <div>
                <div className="overflow-hidden rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-nihilism)]">
                  {playingVideoIdx === activeVideoIdx ? (
                    resolvingVideoIdx === activeVideoIdx ? (
                      <div className="flex aspect-video w-full items-center justify-center text-[14px] text-[var(--text-secondary)]">
                        正在校验并解析官方播放器…
                      </div>
                    ) : resolvedVideo?.status === 'ok' && resolvedVideo.embedUrl ? (
                      <div className="aspect-video w-full bg-black">
                        <iframe
                          data-testid="youtube-embed-iframe"
                          src={resolvedVideo.embedUrl}
                          title={resolvedVideo.title ?? currentVideo.title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="h-full w-full border-0"
                        />
                      </div>
                    ) : (
                      <div
                        data-testid="video-fallback-panel"
                        className="flex aspect-video w-full flex-col items-center justify-center gap-2 px-4 text-center"
                      >
                        <p className="text-[14px] text-[var(--text-primary)]">
                          内嵌播放器暂时不可用，请前往原站观看
                        </p>
                        {resolvedVideo?.reason && (
                          <p className="line-clamp-2 text-[14px] text-[var(--text-muted)]">
                            {resolvedVideo.reason}
                          </p>
                        )}
                        {(biliWatchUrl || resolvedVideo?.watchUrl || currentVideo.youtubeId) && (
                          <a
                            href={
                              resolvedVideo?.watchUrl ??
                              biliWatchUrl ??
                              `https://www.youtube.com/watch?v=${currentVideo.youtubeId}`
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-flex items-center gap-1 text-[14px] text-[var(--accent-gold-light)] underline underline-offset-4"
                          >
                            <span>{biliWatchUrl ? '前往 B 站观看' : '前往原站播放'}</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    )
                  ) : (
                    <button
                      type="button"
                      data-testid="video-facade-play-btn"
                      onClick={() => void handlePlayVideo(activeVideoIdx, currentVideo)}
                      className="group relative flex h-[120px] w-full cursor-pointer flex-col justify-between overflow-hidden bg-[var(--bg-sky-deep)] p-3 text-left"
                    >
                      {ism.visual.video?.poster && (
                        <img
                          src={assetUrl(ism.visual.video.poster)}
                          alt={currentVideo.title}
                          className="absolute inset-0 h-full w-full object-cover opacity-30 transition duration-500 group-hover:scale-105 group-hover:opacity-45"
                        />
                      )}
                      <div className="relative z-10 flex w-full items-center justify-end">
                        {currentVideo.duration && (
                          <span className="num rounded-[var(--radius-tag)] bg-black/75 px-2 py-0.5 text-[14px] text-[var(--text-primary)]">
                            {currentVideo.duration}
                          </span>
                        )}
                      </div>

                      <div className="relative z-10 grid h-10 w-10 place-items-center self-center rounded-[var(--radius-control)] border border-[var(--accent-gold)] bg-[var(--bg-canvas)]/70 text-[var(--gold-bright)] backdrop-blur transition group-hover:scale-105">
                        <Play className="ml-0.5 h-4 w-4 fill-current" />
                      </div>

                      <div className="relative z-10 line-clamp-1 text-[14px] font-medium text-[var(--text-ivory)] drop-shadow">
                        {currentVideo.title}
                      </div>
                    </button>
                  )}
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[14px] text-[var(--text-muted)]">
                  <span>
                    {CHANNEL_BADGE[currentVideo.channelType]} · {currentVideo.channel}
                  </span>
                  <div className="flex items-center gap-3">
                    {biliWatchUrl && (
                      <a
                        href={biliWatchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="bili-direct-link"
                        className="inline-flex items-center gap-1 font-medium text-[var(--accent-gold-light)] transition hover:underline"
                      >
                        <span>B站直达播放</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {currentVideo.youtubeId && (
                      <a
                        href={`https://www.youtube.com/watch?v=${currentVideo.youtubeId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
                      >
                        <span>YouTube</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-[14px] text-[var(--text-muted)]">
                该节点暂未收录公开课视频，请参考权威出处与原典书目。
              </p>
            )}
          </CollapsibleDrawerSection>

          {/* 5. 权威出处（默认折叠） */}
          <CollapsibleDrawerSection
            title="权威出处"
            meta={`${node.sources.length} 条`}
            resetKey={node.id}
            testId="drawer-section-sources"
          >
            <ul className="space-y-2 text-[14px] leading-[1.7] text-[var(--text-secondary)]">
              {node.sources.map((src, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="num text-[14px] text-[var(--text-muted)]">0{i + 1}</span>
                  {src.url ? (
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--text-secondary)] underline decoration-[var(--border-subtle)] underline-offset-4 hover:text-[var(--text-primary)]"
                    >
                      <span>{src.citation}</span>
                      <ExternalLink className="ml-1 inline h-3.5 w-3.5 shrink-0 align-text-bottom" />
                    </a>
                  ) : (
                    <span>{src.citation}</span>
                  )}
                </li>
              ))}
            </ul>
          </CollapsibleDrawerSection>

          {/* 6. 相关节点与银幕对照（默认折叠） */}
          {related.length > 0 && (
            <CollapsibleDrawerSection
              title="相关节点"
              meta={`${related.length} 个`}
              resetKey={node.id}
              testId="drawer-section-related"
            >
              <div className="mb-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => navigate(`/compare?a=${encodeURIComponent(node.id)}`)}
                  className="cursor-pointer text-[14px] text-[var(--accent-gold-light)] transition hover:underline"
                >
                  双栏对照 →
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {related.map(({ node: rNode }) => (
                  <button
                    key={rNode.id}
                    type="button"
                    onClick={() => onNavigateNode(rNode)}
                    className="cursor-pointer rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--gold-veil)] px-3 py-1.5 text-[14px] text-[var(--text-primary)] transition hover:border-[var(--accent-gold)]"
                  >
                    {rNode.title}
                  </button>
                ))}
              </div>
              {linkedCinemaEntries.length > 0 && (
                <div className="mt-3 text-[14px] leading-[1.7] text-[var(--text-secondary)]">
                  想结合电影理解这一概念？可以在主义影单中对照观看
                  {linkedCinemaEntries.map((f) => f.title).join('、')}的场景解析。
                  <button
                    type="button"
                    onClick={() => navigate('/cinema')}
                    className="ml-1.5 cursor-pointer font-medium text-[var(--accent-gold-light)] hover:underline"
                  >
                    前往影单查看 →
                  </button>
                </div>
              )}
            </CollapsibleDrawerSection>
          )}

          {/* 7. 个人笔记（默认折叠） */}
          <CollapsibleDrawerSection
            title="个人笔记"
            meta={savedNote.trim() ? '已记录' : undefined}
            resetKey={node.id}
            testId="drawer-section-notes"
          >
            <div className="mb-2 flex items-center justify-end gap-4 text-[14px]">
              <button
                type="button"
                onClick={handleDownloadObsidian}
                className="inline-flex cursor-pointer items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>导出 Obsidian</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadAnki}
                className="inline-flex cursor-pointer items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>导出 Anki</span>
              </button>
            </div>

            <div className="rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-3">
              <textarea
                data-testid="node-note-input"
                value={draftNote}
                onChange={(e) => handleNoteChange(e.target.value)}
                rows={3}
                placeholder="写下你的疑问、生活联想或对原话的批注…"
                className="w-full resize-none bg-transparent text-[15px] leading-[1.7] text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none"
              />
              <div className="mt-1.5 flex items-center gap-1.5 text-[14px] text-[var(--text-muted)]">
                <Check className="h-3.5 w-3.5 text-[var(--accent-gold-light)]" />
                <span>
                  {savedAt
                    ? `已本地保存 · ${new Date(savedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`
                    : '内容自动保存至本地'}
                </span>
              </div>
            </div>
          </CollapsibleDrawerSection>

          {/* 8. 底部纠错栏 */}
          <footer className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-[14px] text-[var(--text-muted)]">
            <span>
              {isReviewed
                ? `审核状态：已人工审核${gov?.date ?? gov?.reviewedAt ? `（${gov?.date ?? gov?.reviewedAt}）` : ''}`
                : '审核状态：AI 初稿，欢迎指正'}
            </span>
            <a
              href={issueReportUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
            >
              <AlertCircle className="h-4 w-4" />
              <span>报告错误</span>
            </a>
          </footer>
        </div>
      </Drawer>

      {starCardOpen && (
        <StarCardModal
          ism={ism}
          node={node}
          related={related}
          catalogNum={catalogNum}
          onClose={() => setStarCardOpen(false)}
        />
      )}
    </>
  );
}
