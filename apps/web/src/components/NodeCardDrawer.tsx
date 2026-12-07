import type { ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  GitCompare,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Play,
  Sparkles,
  Square,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import type {
  IsmData,
  KnowledgeNode,
  RelatedNodeSummary,
  ResolvedVideoResult,
  SearchEntry,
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
import { Divider, NodeTypeIcon, PortraitFrame, Quote } from './art';
import { RichNodeText } from './RichNodeText';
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

let cachedNodeIndexPromise: Promise<Map<string, SearchEntry>> | null = null;

function loadCrossNodeMap(): Promise<Map<string, SearchEntry>> {
  if (!cachedNodeIndexPromise) {
    cachedNodeIndexPromise = fetch(assetUrl('/data/search-index.json'))
      .then((res) => (res.ok ? (res.json() as Promise<SearchEntry[]>) : []))
      .then((entries) => {
        const map = new Map<string, SearchEntry>();
        for (const item of entries) {
          map.set(item.id, item);
        }
        return map;
      })
      .catch(() => new Map<string, SearchEntry>());
  }
  return cachedNodeIndexPromise;
}

function formatReadingTitle(title: string): string {
  if (/[\u4e00-\u9fa5]/.test(title) && !title.startsWith('《')) {
    return `《${title}》`;
  }
  return title;
}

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
  const [crossNodeMap, setCrossNodeMap] = useState<Map<string, SearchEntry>>(() => new Map());
  const [activeVideoIdx, setActiveVideoIdx] = useState(0);
  const [playingVideoIdx, setPlayingVideoIdx] = useState<number | null>(null);
  const [resolvingVideoIdx, setResolvingVideoIdx] = useState<number | null>(null);
  const [resolvedVideo, setResolvedVideo] = useState<ResolvedVideoResult | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [starCardOpen, setStarCardOpen] = useState(false);
  const [longReadMode, setLongReadMode] = useState(false);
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
      setLongReadMode(false);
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
    if (node.body?.counterpart?.nodeIds?.length) {
      void loadCrossNodeMap().then((map) => {
        if (!cancelled) setCrossNodeMap(map);
      });
    }
    return () => {
      cancelled = true;
      ambientAudio.duckForVideo(false);
      stopSpeech();
    };
  }, [ism.id, node, stopSpeech]);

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

  // Keyboard shortcuts: L (long-read toggle) / F (favorite) / R (read aloud) / C (compare) / Esc (exit long-read first)
  useEffect(() => {
    if (!node) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        (e.target as HTMLElement | null)?.isContentEditable
      ) {
        return;
      }
      if (e.key === 'Escape' && longReadMode) {
        e.preventDefault();
        e.stopPropagation();
        setLongReadMode(false);
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'l') {
        e.preventDefault();
        setLongReadMode((prev) => !prev);
      } else if (key === 'f') {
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
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [handleToggleSpeech, isFav, longReadMode, navigate, node, pushToast, toggleFavorite]);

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

  const quoteMetaText = [
    quoteExtra.translator ? `译者：${quoteExtra.translator}` : '',
    quoteExtra.edition ? `版本：${quoteExtra.edition}` : '',
    quoteExtra.page ? `页码：${quoteExtra.page}` : '',
    quoteExtra.paraphrase ? '意译归整' : '',
  ]
    .filter(Boolean)
    .join(' · ');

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

  // Shared Video Block Renderer
  const renderVideoContent = () => (
    <>
      {node.videos.length > 1 && (
        <div className="mb-2.5 flex gap-3">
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
                className="group relative flex h-[132px] w-full cursor-pointer flex-col justify-between overflow-hidden bg-[var(--bg-sky-deep)] p-3.5 text-left"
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
    </>
  );

  const renderSourcesContent = () => (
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
  );

  const renderRelatedContent = () => (
    <>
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
    </>
  );

  const renderNotesContent = () => (
    <>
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
    </>
  );

  const headerTitle = (
    <div>
      <div className="inline-flex items-center gap-1.5 text-[14px] text-[var(--accent-gold-light)]">
        <NodeTypeIcon type={node.type} className="h-4 w-4 text-[var(--accent-gold)]" />
        <span>
          {TYPE_CN[node.type]} · <span className="num">{catalogNum}</span>
        </span>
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
        <p className="mt-0.5 text-[14px] text-[var(--text-muted)]">{node.enTitle}</p>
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
    <div ref={menuRef} className="relative flex items-center gap-1">
      <button
        type="button"
        data-testid="drawer-expand-longread-btn"
        aria-label="展开整页长文模式"
        title="展开整页长文阅读（快捷键 L）"
        onClick={() => setLongReadMode(true)}
        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-subtle)] px-2.5 text-[14px] text-[var(--text-secondary)] transition hover:border-[var(--accent-gold-border)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
      >
        <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
        <span className="hidden sm:inline">整页</span>
      </button>

      <button
        type="button"
        data-testid="drawer-more-actions-btn"
        aria-label="更多操作"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((o) => !o)}
        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[var(--radius-control)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
      >
        <MoreHorizontal className="h-4 w-4" strokeWidth={1.5} />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 top-10 z-50 w-52 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--bg-panel-solid)]/96 py-1.5 shadow-2xl backdrop-blur-xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              setLongReadMode(true);
            }}
            className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2 text-left text-[14px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <span className="inline-flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.5} />
              <span>整页长文模式</span>
            </span>
            <kbd className="num text-[14px] text-[var(--text-muted)]">L</kbd>
          </button>

          <button
            type="button"
            role="menuitem"
            data-testid="drawer-favorite-btn"
            onClick={() => {
              toggleFavorite(node.id);
              setMenuOpen(false);
            }}
            className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2 text-left text-[14px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <span className="inline-flex items-center gap-2">
              <Star
                className={`h-4 w-4 ${
                  isFav ? 'fill-[var(--accent-gold)] text-[var(--accent-gold)]' : 'text-[var(--text-muted)]'
                }`}
                strokeWidth={1.5}
              />
              <span>{isFav ? '取消收藏' : '收藏卡片'}</span>
            </span>
            <kbd className="num text-[14px] text-[var(--text-muted)]">F</kbd>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              handleToggleSpeech();
              setMenuOpen(false);
            }}
            className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2 text-left text-[14px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <span className="inline-flex items-center gap-2">
              {speaking ? (
                <Square className="h-4 w-4 text-[var(--status-success)]" strokeWidth={1.5} />
              ) : (
                <Volume2 className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
              )}
              <span>{speaking ? '停止朗读' : '朗读卡片'}</span>
            </span>
            <kbd className="num text-[14px] text-[var(--text-muted)]">R</kbd>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              navigate(`/compare?a=${encodeURIComponent(node.id)}`);
            }}
            className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2 text-left text-[14px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <span className="inline-flex items-center gap-2">
              <GitCompare className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
              <span>概念对照</span>
            </span>
            <kbd className="num text-[14px] text-[var(--text-muted)]">C</kbd>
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
            className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2 text-left text-[14px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <span className="inline-flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.5} />
              <span>生成星卡</span>
            </span>
            <span className="text-[14px] text-[var(--text-muted)]">PNG</span>
          </button>
        </div>
      )}
    </div>
  );

  // Table of Contents items for Full-Page Long-Read Mode (§5.4 & §8.5)
  const tocItems: Array<{ id: string; label: string }> = [
    { id: 'lr-definition', label: '核心定义' },
    { id: 'lr-points', label: node.body?.explain ? '展开讲解' : '核心观点' },
    ...(node.body?.context ? [{ id: 'lr-context', label: '来龙去脉' }] : []),
    ...(node.body?.example ? [{ id: 'lr-example', label: '具体例子' }] : []),
    ...(node.body?.misconceptions?.length
      ? [{ id: 'lr-misconceptions', label: '常见误解' }]
      : []),
    ...(node.body?.counterpart ? [{ id: 'lr-counterpart', label: '对岸视角' }] : []),
    { id: 'lr-quote', label: '原话引文' },
    ...(node.reading?.length ? [{ id: 'lr-reading', label: '延伸阅读' }] : []),
    ...(related.length > 0 ? [{ id: 'lr-related', label: '相关节点' }] : []),
    { id: 'lr-video', label: '精选视频' },
    { id: 'lr-sources', label: '权威出处' },
    { id: 'lr-notes', label: '个人笔记' },
    { id: 'lr-review', label: '审核与纠错' },
  ];

  return (
    <>
      {/* Full-Page Academic Long-Read Mode (§5.4 & §8.5: ~36 chars/line, all sections expanded, right sticky TOC) */}
      {longReadMode ? (
        <div
          data-testid="node-long-read-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`${node.title} 整页长文阅读`}
          className="fixed inset-0 z-50 overflow-y-auto text-[var(--text-primary)]"
          style={{ background: 'var(--bg-canvas-gradient)' }}
        >
          {/* Sticky Top Reading Bar */}
          <div className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/92 backdrop-blur-md">
            <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-4 px-6 md:px-10">
              <div className="flex min-w-0 items-center gap-2 text-[14px] text-[var(--text-muted)]">
                <span>{ism.world === 'sea' ? '深海' : '星空'}</span>
                <span aria-hidden="true">›</span>
                <span>{ism.title}</span>
                <span aria-hidden="true">›</span>
                <span className="truncate text-[var(--accent-gold-light)]">{node.title}</span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  data-testid="longread-collapse-btn"
                  onClick={() => setLongReadMode(false)}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-3.5 text-[14px] text-[var(--accent-gold-light)] transition hover:border-[var(--accent-gold)]"
                >
                  <Minimize2 className="h-4 w-4" strokeWidth={1.5} />
                  <span>收起为抽屉</span>
                </button>
                <button
                  type="button"
                  aria-label="关闭阅读页"
                  onClick={() => {
                    setLongReadMode(false);
                    stopSpeech();
                    onClose();
                  }}
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          </div>

          {/* 12-Column Editorial Long-Read Grid: Left ~36em Column + Right Sticky TOC */}
          <div className="mx-auto grid max-w-[1200px] grid-cols-12 gap-10 px-6 py-12 md:px-10">
            <article className="col-span-12 lg:col-span-9">
              <div className="max-w-[36em] space-y-10 text-[16.5px] leading-[1.7]">
                {/* Header + Optional Copperplate Portrait for Figures */}
                <header className="flex flex-col gap-6 border-b border-[var(--border-subtle)] pb-8 sm:flex-row sm:items-start">
                  {node.type === 'figure' && (
                    <PortraitFrame
                      slug={node.slug}
                      ismId={ism.id}
                      name={node.title}
                      enName={node.enTitle}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] text-[var(--accent-gold-light)]">
                      {ism.title} · {TYPE_CN[node.type]} · <span className="num">{catalogNum}</span>
                    </div>
                    <h1 className="font-serif-display mt-2 text-[36px] font-bold leading-tight text-[var(--text-ivory)] md:text-[44px]">
                      {node.title}
                    </h1>
                    {node.enTitle && (
                      <p className="mt-1.5 text-[15px] text-[var(--text-muted)]">{node.enTitle}</p>
                    )}
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <span
                        data-testid="longread-review-badge"
                        className={`inline-flex items-center rounded-[var(--radius-tag)] border px-2.5 py-0.5 text-[14px] ${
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
                </header>

                {/* 1. 核心定义 */}
                <section id="lr-definition" className="scroll-mt-20">
                  <h2 className="font-serif-display mb-3 text-[20px] font-bold text-[var(--accent-gold-light)]">
                    核心定义
                  </h2>
                  <p className="text-[17px] leading-[1.75] text-[var(--text-primary)]">
                    <RichNodeText
                      text={node.definition}
                      currentNodeId={node.id}
                      siblingNodes={ism.nodes}
                      onNavigateNode={onNavigateNode}
                    />
                  </p>
                </section>

                {/* 2. 核心观点 / 展开讲解 */}
                <section id="lr-points" className="scroll-mt-20">
                  <h2 className="font-serif-display mb-4 text-[20px] font-bold text-[var(--accent-gold-light)]">
                    {node.body?.explain ? '展开讲解' : '核心观点'}
                  </h2>
                  <ol className="space-y-4">
                    {(node.body?.explain ?? node.points).map((pt, idx) => (
                      <li key={idx} className="flex gap-3.5 text-[var(--text-secondary)]">
                        <span className="num mt-0.5 shrink-0 text-[15px] text-[var(--accent-gold)]">
                          0{idx + 1}
                        </span>
                        <span>
                          <RichNodeText
                            text={pt}
                            currentNodeId={node.id}
                            siblingNodes={ism.nodes}
                            onNavigateNode={onNavigateNode}
                          />
                        </span>
                      </li>
                    ))}
                  </ol>
                </section>

                {/* Optional P4 Deep Sections when present */}
                {node.body?.context && (
                  <section id="lr-context" className="scroll-mt-20">
                    <h2 className="font-serif-display mb-3 text-[20px] font-bold text-[var(--accent-gold-light)]">
                      来龙去脉
                    </h2>
                    <p className="text-[var(--text-secondary)]">
                      <RichNodeText
                        text={node.body.context}
                        currentNodeId={node.id}
                        siblingNodes={ism.nodes}
                        onNavigateNode={onNavigateNode}
                      />
                    </p>
                  </section>
                )}

                {node.body?.example && (
                  <section id="lr-example" className="scroll-mt-20">
                    <h2 className="font-serif-display mb-3 text-[20px] font-bold text-[var(--accent-gold-light)]">
                      具体例子
                    </h2>
                    <p className="text-[var(--text-secondary)]">
                      <RichNodeText
                        text={node.body.example}
                        currentNodeId={node.id}
                        siblingNodes={ism.nodes}
                        onNavigateNode={onNavigateNode}
                      />
                    </p>
                  </section>
                )}

                {node.body?.misconceptions && node.body.misconceptions.length > 0 && (
                  <section id="lr-misconceptions" className="scroll-mt-20">
                    <h2 className="font-serif-display mb-3 text-[20px] font-bold text-[var(--accent-gold-light)]">
                      常见误解
                    </h2>
                    <div className="space-y-3">
                      {node.body.misconceptions.map((m, idx) => (
                        <div
                          key={idx}
                          className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 text-[15px]"
                        >
                          <p className="text-[var(--text-muted)]">
                            常见说法：
                            <RichNodeText
                              text={m.wrong}
                              currentNodeId={node.id}
                              siblingNodes={ism.nodes}
                              onNavigateNode={onNavigateNode}
                            />
                          </p>
                          <p className="mt-1.5 text-[var(--text-primary)]">
                            辨析：
                            <RichNodeText
                              text={m.right}
                              currentNodeId={node.id}
                              siblingNodes={ism.nodes}
                              onNavigateNode={onNavigateNode}
                            />
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {node.body?.counterpart && (
                  <section id="lr-counterpart" className="scroll-mt-20">
                    <h2 className="font-serif-display mb-3 text-[20px] font-bold text-[var(--accent-gold-light)]">
                      对岸视角
                    </h2>
                    <p className="text-[var(--text-secondary)]">
                      <RichNodeText
                        text={node.body.counterpart.text}
                        currentNodeId={node.id}
                        siblingNodes={ism.nodes}
                        onNavigateNode={onNavigateNode}
                      />
                    </p>
                    {node.body.counterpart.nodeIds && node.body.counterpart.nodeIds.length > 0 && (
                      <div
                        data-testid="longread-counterpart-links"
                        className="mt-3 flex flex-wrap gap-2"
                      >
                        {node.body.counterpart.nodeIds.map((cid) => {
                          const entry = crossNodeMap.get(cid);
                          const label = entry ? `${entry.ismTitle} · ${entry.title}` : cid;
                          const targetPath = entry
                            ? `/${entry.world}/${entry.ismId}/node/${entry.slug}`
                            : null;
                          return targetPath ? (
                            <button
                              key={cid}
                              type="button"
                              onClick={() => {
                                setLongReadMode(false);
                                navigate(targetPath);
                              }}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-3 py-1 text-[14px] text-[var(--accent-gold-light)] transition hover:border-[var(--accent-gold)]"
                            >
                              <span>{entry?.world === 'sea' ? '↓ 对岸深海：' : '↑ 对岸星空：'}{label}</span>
                              <ExternalLink className="h-3 w-3" />
                            </button>
                          ) : null;
                        })}
                      </div>
                    )}
                  </section>
                )}

                <Divider />

                {/* 原话引文 (Art-Pack Quote Component) */}
                <section id="lr-quote" className="scroll-mt-20">
                  <h2 className="font-serif-display mb-4 text-[20px] font-bold text-[var(--accent-gold-light)]">
                    原话引文
                  </h2>
                  <Quote
                    text={node.quote.text}
                    citation={node.quote.attribution}
                    meta={quoteMetaText || undefined}
                  />
                </section>

                {/* 延伸阅读 (when present) */}
                {node.reading && node.reading.length > 0 && (
                  <section id="lr-reading" className="scroll-mt-20">
                    <h2 className="font-serif-display mb-4 text-[20px] font-bold text-[var(--accent-gold-light)]">
                      延伸阅读
                    </h2>
                    <ul className="space-y-3 text-[15px]">
                      {node.reading.map((item, idx) => (
                        <li
                          key={idx}
                          className="rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-[var(--text-primary)]">
                              {formatReadingTitle(item.title)}
                            </span>
                            <span className="rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] px-2 py-0.5 text-[14px] text-[var(--accent-gold-light)]">
                              {item.level}
                            </span>
                          </div>
                          <div className="mt-1 text-[14px] text-[var(--text-muted)]">
                            {[item.author, item.translator ? `${item.translator} 译` : '', item.publisher, item.year]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {/* 相关节点 */}
                {related.length > 0 && (
                  <section id="lr-related" className="scroll-mt-20">
                    <h2 className="font-serif-display mb-4 text-[20px] font-bold text-[var(--accent-gold-light)]">
                      相关节点
                    </h2>
                    {renderRelatedContent()}
                  </section>
                )}

                {/* 精选视频 */}
                <section id="lr-video" className="scroll-mt-20">
                  <h2 className="font-serif-display mb-4 text-[20px] font-bold text-[var(--accent-gold-light)]">
                    精选视频
                  </h2>
                  {renderVideoContent()}
                </section>

                {/* 权威出处 */}
                <section id="lr-sources" className="scroll-mt-20">
                  <h2 className="font-serif-display mb-4 text-[20px] font-bold text-[var(--accent-gold-light)]">
                    权威出处
                  </h2>
                  {renderSourcesContent()}
                </section>

                {/* 个人笔记 */}
                <section id="lr-notes" className="scroll-mt-20">
                  <h2 className="font-serif-display mb-4 text-[20px] font-bold text-[var(--accent-gold-light)]">
                    个人笔记
                  </h2>
                  {renderNotesContent()}
                </section>

                {/* 审核与报告错误 */}
                <footer
                  id="lr-review"
                  className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-6 text-[14px] text-[var(--text-muted)]"
                >
                  <span>
                    {isReviewed
                      ? `审核状态：已人工审核${gov?.date ?? gov?.reviewedAt ? `（${gov?.date ?? gov?.reviewedAt}）` : ''}`
                      : '审核状态：AI 初稿 · 待人工校订'}
                  </span>
                  <a
                    href={issueReportUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[var(--accent-gold-light)] hover:underline"
                  >
                    <AlertCircle className="h-4 w-4" />
                    <span>报告错误</span>
                  </a>
                </footer>
              </div>
            </article>

            {/* Right Sticky Table of Contents (§5.4 & §8.5) */}
            <aside className="hidden lg:col-span-3 lg:block">
              <nav
                aria-label="长文目录"
                data-testid="longread-toc"
                className="sticky top-24 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5"
              >
                <div className="mb-3 text-[14px] font-medium text-[var(--accent-gold-light)]">
                  本节目录
                </div>
                <ol className="space-y-2 text-[14px]">
                  {tocItems.map((item, idx) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className="flex items-center gap-2 text-[var(--text-secondary)] transition hover:text-[var(--accent-gold-light)]"
                      >
                        <span className="num text-[14px] text-[var(--text-muted)]">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span>{item.label}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            </aside>
          </div>
        </div>
      ) : (
        /* Default Compact Right-Side Drawer (§4.2 & §8.5: Definition + Points open, rest collapsed) */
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
            {/* Copperplate Portrait / Emblem-Initial Fallback for Figure Nodes (§5.4 & §6.1) */}
            {node.type === 'figure' && (
              <div className="flex items-start gap-4 pb-1">
                <PortraitFrame
                  slug={node.slug}
                  ismId={ism.id}
                  name={node.title}
                  enName={node.enTitle}
                  compact
                />
                <div className="min-w-0 flex-1">
                  <h3 className="mb-1.5 text-[14px] font-medium text-[var(--accent-gold-light)]">
                    人物简介
                  </h3>
                  <p className="text-[15px] leading-[1.7] text-[var(--text-primary)]">
                    <RichNodeText
                      text={node.definition}
                      currentNodeId={node.id}
                      siblingNodes={ism.nodes}
                      onNavigateNode={onNavigateNode}
                    />
                  </p>
                </div>
              </div>
            )}

            {/* 1. 核心定义（非人物节点默认展开） */}
            {node.type !== 'figure' && (
              <section>
                <h3 className="mb-2 text-[14px] font-medium text-[var(--accent-gold-light)]">
                  核心定义
                </h3>
                <p className="text-[16px] leading-[1.7] text-[var(--text-primary)]">
                  <RichNodeText
                    text={node.definition}
                    currentNodeId={node.id}
                    siblingNodes={ism.nodes}
                    onNavigateNode={onNavigateNode}
                  />
                </p>
              </section>
            )}

            {/* 2. 核心观点（默认展开） */}
            <section className="border-t border-[var(--border-subtle)] pt-4">
              <h3 className="mb-2.5 text-[14px] font-medium text-[var(--accent-gold-light)]">
                核心观点
              </h3>
              <ol className="space-y-2.5">
                {node.points.map((pt, idx) => (
                  <li
                    key={idx}
                    className="flex gap-3 text-[15px] leading-[1.7] text-[var(--text-secondary)]"
                  >
                    <span className="num mt-0.5 shrink-0 text-[14px] text-[var(--accent-gold-light)]">
                      0{idx + 1}
                    </span>
                    <span>
                      <RichNodeText
                        text={pt}
                        currentNodeId={node.id}
                        siblingNodes={ism.nodes}
                        onNavigateNode={onNavigateNode}
                      />
                    </span>
                  </li>
                ))}
              </ol>
            </section>

            {/* 3. P4 深度/标准版可折叠学术板块（默认折叠，严格按项目书 §8.2 & §8.5 顺序排列） */}
            {node.body?.explain && node.body.explain.length > 0 && (
              <CollapsibleDrawerSection
                title="展开讲解"
                meta="3 段"
                resetKey={node.id}
                testId="drawer-section-explain"
              >
                <ol className="space-y-3">
                  {node.body.explain.map((para, idx) => (
                    <li
                      key={idx}
                      className="flex gap-2.5 text-[15px] leading-[1.7] text-[var(--text-secondary)]"
                    >
                      <span className="num mt-0.5 shrink-0 text-[14px] text-[var(--accent-gold)]">
                        0{idx + 1}
                      </span>
                      <span>
                        <RichNodeText
                          text={para}
                          currentNodeId={node.id}
                          siblingNodes={ism.nodes}
                          onNavigateNode={onNavigateNode}
                        />
                      </span>
                    </li>
                  ))}
                </ol>
              </CollapsibleDrawerSection>
            )}

            {node.body?.context && (
              <CollapsibleDrawerSection
                title="来龙去脉"
                resetKey={node.id}
                testId="drawer-section-context"
              >
                <p className="text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                  <RichNodeText
                    text={node.body.context}
                    currentNodeId={node.id}
                    siblingNodes={ism.nodes}
                    onNavigateNode={onNavigateNode}
                  />
                </p>
              </CollapsibleDrawerSection>
            )}

            {node.body?.example && (
              <CollapsibleDrawerSection
                title="具体例子"
                resetKey={node.id}
                testId="drawer-section-example"
              >
                <p className="text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                  <RichNodeText
                    text={node.body.example}
                    currentNodeId={node.id}
                    siblingNodes={ism.nodes}
                    onNavigateNode={onNavigateNode}
                  />
                </p>
              </CollapsibleDrawerSection>
            )}

            {node.body?.misconceptions && node.body.misconceptions.length > 0 && (
              <CollapsibleDrawerSection
                title="常见误解"
                meta={`${node.body.misconceptions.length} 条`}
                resetKey={node.id}
                testId="drawer-section-misconceptions"
              >
                <div className="space-y-2.5">
                  {node.body.misconceptions.map((m, idx) => (
                    <div
                      key={idx}
                      className="rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 p-3 text-[14px] leading-[1.65]"
                    >
                      <p className="text-[var(--text-muted)]">常见说法：{m.wrong}</p>
                      <p className="mt-1 text-[var(--text-primary)]">辨析：{m.right}</p>
                    </div>
                  ))}
                </div>
              </CollapsibleDrawerSection>
            )}

            {node.body?.counterpart && (
              <CollapsibleDrawerSection
                title="对岸视角"
                meta={ism.world === 'sky' ? '心理学对话' : '哲学对话'}
                resetKey={node.id}
                testId="drawer-section-counterpart"
              >
                <p className="text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                  <RichNodeText
                    text={node.body.counterpart.text}
                    currentNodeId={node.id}
                    siblingNodes={ism.nodes}
                    onNavigateNode={onNavigateNode}
                  />
                </p>
                {node.body.counterpart.nodeIds && node.body.counterpart.nodeIds.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {node.body.counterpart.nodeIds.map((cid) => {
                      const entry = crossNodeMap.get(cid);
                      if (!entry) return null;
                      return (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => navigate(`/${entry.world}/${entry.ismId}/node/${entry.slug}`)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-2.5 py-1 text-[14px] text-[var(--accent-gold-light)] transition hover:border-[var(--accent-gold)]"
                        >
                          <span>{entry.ismTitle} · {entry.title}</span>
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </CollapsibleDrawerSection>
            )}

            {/* 4. 原话引文（默认折叠 — Project Book §4.2，使用 Art-Pack Quote 组件） */}
            <CollapsibleDrawerSection
              title="原话引文"
              meta={quoteExtra.paraphrase ? '意译归整' : undefined}
              resetKey={node.id}
              testId="drawer-section-quote"
            >
              <Quote
                text={node.quote.text}
                citation={node.quote.attribution}
                meta={quoteMetaText || undefined}
              />
            </CollapsibleDrawerSection>

            {/* 5. 延伸阅读（默认折叠 — §8.2 & §8.5） */}
            {node.reading && node.reading.length > 0 && (
              <CollapsibleDrawerSection
                title="延伸阅读"
                meta={`${node.reading.length} 本`}
                resetKey={node.id}
                testId="drawer-section-reading"
              >
                <ul className="space-y-2">
                  {node.reading.map((item, idx) => (
                    <li
                      key={idx}
                      className="rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 p-3 text-[14px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[var(--text-primary)]">
                          {formatReadingTitle(item.title)}
                        </span>
                        <span className="shrink-0 rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] px-2 py-0.5 text-[14px] text-[var(--accent-gold-light)]">
                          {item.level}
                        </span>
                      </div>
                      <div className="mt-1 text-[14px] text-[var(--text-muted)]">
                        {[item.author, item.translator ? `${item.translator} 译` : '', item.publisher, item.year]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </li>
                  ))}
                </ul>
              </CollapsibleDrawerSection>
            )}

            {/* 4. 精选学习视频（默认折叠） */}
            <CollapsibleDrawerSection
              title="精选视频"
              meta={node.videos.length > 0 ? `${node.videos.length} 条` : '暂无'}
              resetKey={node.id}
              testId="drawer-section-video"
            >
              {renderVideoContent()}
            </CollapsibleDrawerSection>

            {/* 5. 权威出处（默认折叠） */}
            <CollapsibleDrawerSection
              title="权威出处"
              meta={`${node.sources.length} 条`}
              resetKey={node.id}
              testId="drawer-section-sources"
            >
              {renderSourcesContent()}
            </CollapsibleDrawerSection>

            {/* 6. 相关节点与银幕对照（默认折叠） */}
            {related.length > 0 && (
              <CollapsibleDrawerSection
                title="相关节点"
                meta={`${related.length} 个`}
                resetKey={node.id}
                testId="drawer-section-related"
              >
                {renderRelatedContent()}
              </CollapsibleDrawerSection>
            )}

            {/* 7. 个人笔记（默认折叠） */}
            <CollapsibleDrawerSection
              title="个人笔记"
              meta={savedNote.trim() ? '已记录' : undefined}
              resetKey={node.id}
              testId="drawer-section-notes"
            >
              {renderNotesContent()}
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
      )}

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
