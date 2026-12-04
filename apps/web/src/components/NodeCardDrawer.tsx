import type { ReactNode } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  Check,
  Download,
  ExternalLink,
  GitCompare,
  Play,
  Square,
  Star,
  Volume2,
} from 'lucide-react';
import {
  countBodyCharacters,
  type IsmData,
  type KnowledgeNode,
  type RelatedNodeSummary,
  type ResolvedVideoResult,
  type VideoAttachment,
} from '@starlight/schema';
import { ambientAudio } from '../audio/ambientAudio';
import { dataProvider } from '../data/provider';
import { useUserStore } from '../store/useUserStore';
import { Drawer, Tag, useToastStore } from '../ui';
import { assetUrl } from '../utils/assetUrl';
import {
  buildAnkiCsv,
  buildObsidianMarkdownBundle,
  triggerFileDownload,
} from '../utils/exportNotes';

interface NodeCardDrawerProps {
  ism: IsmData;
  node: KnowledgeNode | null;
  compact?: boolean;
  topOffsetClass?: string;
  extraActionBar?: ReactNode;
  onClose: () => void;
  onNavigateNode: (node: KnowledgeNode) => void;
}

const TYPE_BADGE: Record<KnowledgeNode['type'], string> = {
  concept: '核心概念',
  figure: '代表人物',
  book: '经典著作',
  article: '权威文献',
};

const CHANNEL_BADGE: Record<'university' | 'public_media' | 'education_nonprofit', string> = {
  university: '高校公开课',
  public_media: '公共媒体',
  education_nonprofit: '教育公益频道',
};

export function NodeCardDrawer({
  ism,
  node,
  compact = false,
  topOffsetClass = 'md:top-4',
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
  const resolveSeqRef = useRef(0);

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

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  useEffect(() => {
    stopSpeech();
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
  }, [ism.id, node]);

  const nodesLookup = useMemo(() => {
    const map = new Map<string, { ismTitle: string; node: KnowledgeNode }>();
    for (const n of ism.nodes) {
      map.set(n.id, { ismTitle: ism.title, node: n });
    }
    return map;
  }, [ism.nodes, ism.title]);

  const handleToggleSpeech = () => {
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
  };

  const handlePlayVideo = async (videoIdx: number, video: VideoAttachment) => {
    // Prefer Bilibili official direct video source first, fallback to YouTube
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
  const bodyLen = countBodyCharacters(node.definition, node.points);
  const stepIndex = ism.readingPath?.steps.indexOf(node.id) ?? -1;
  const currentVideo = node.videos[activeVideoIdx] ?? null;
  const biliWatchUrl = currentVideo?.bilibiliBvid
    ? `https://www.bilibili.com/video/${currentVideo.bilibiliBvid}${currentVideo.bilibiliPage && currentVideo.bilibiliPage > 1 ? `?p=${currentVideo.bilibiliPage}` : ''}`
    : null;
  const quoteExtra = node.quote;
  const gov = node.review;
  const isVerified = gov?.status === 'verified';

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
      <div className="flex flex-wrap items-center gap-1.5">
        <Tag tone={isSea ? 'sea' : 'sky'}>{TYPE_BADGE[node.type]}</Tag>
        {stepIndex >= 0 && <Tag tone="neutral">推荐路径 #{stepIndex + 1}</Tag>}
        {visited && <Tag tone="success">已点亮</Tag>}
      </div>
      <h2 className="font-serif-display mt-1.5 text-[22px] font-bold leading-snug text-[var(--text-primary)]">
        {node.title}
      </h2>
      {node.enTitle && (
        <p className="mt-0.5 font-mono text-[12px] tracking-[0.04em] text-[var(--text-muted)]">
          {node.enTitle}
        </p>
      )}
    </div>
  );

  const headerExtra = (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        data-testid="drawer-favorite-btn"
        onClick={() => toggleFavorite(node.id)}
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border px-3 py-1.5 text-[13px] transition ${
          isFav
            ? isSea
              ? 'border-[var(--accent-sea-border)] bg-[var(--accent-sea-soft)] text-[var(--accent-sea)]'
              : 'border-[var(--accent-sky-border)] bg-[var(--accent-sky-soft)] text-[var(--accent-sky)]'
            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
        }`}
      >
        <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
        <span>{isFav ? '已收藏' : '收藏卡片'}</span>
      </button>

      <button
        type="button"
        onClick={handleToggleSpeech}
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border px-3 py-1.5 text-[13px] transition ${
          speaking
            ? 'border-[var(--status-success)]/45 bg-[var(--status-success)]/15 text-[var(--status-success)]'
            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
        }`}
      >
        {speaking ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
        <span>{speaking ? '停止朗读' : '朗读卡片'}</span>
      </button>

      <button
        type="button"
        onClick={() => navigate(`/compare?a=${encodeURIComponent(node.id)}`)}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[13px] text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
      >
        <GitCompare className="h-3.5 w-3.5" />
        <span>概念对照</span>
      </button>

      {extraActionBar && <div className="w-full pt-1">{extraActionBar}</div>}
    </div>
  );

  return (
    <Drawer
      open={Boolean(node)}
      onClose={() => {
        stopSpeech();
        onClose();
      }}
      title={headerTitle}
      headerExtra={headerExtra}
      world={ism.world}
      desktopWidthPx={compact ? 400 : 480}
      topOffsetClass={topOffsetClass}
      scrollKey={node.id}
      testId="node-card-drawer"
    >
      <div className="space-y-4 pb-8">
        {/* 1. 核心定义 */}
        <section>
          <div className="mb-1 flex items-center justify-between text-[13px] font-medium text-[var(--text-muted)]">
            <span>核心定义</span>
            <span className="font-mono text-[12px]">正文 {bodyLen} / 200 字</span>
          </div>
          <p className="text-[15.5px] leading-[1.65] text-[var(--text-primary)]">{node.definition}</p>
        </section>

        {/* 2. 三条核心观点 */}
        <section>
          <div className="mb-1.5 text-[13px] font-medium text-[var(--text-muted)]">
            核心观点（{node.points.length} 条）
          </div>
          <ol className="space-y-1.5">
            {node.points.map((pt, idx) => (
              <li key={idx} className="flex gap-2.5 text-[14.5px] leading-[1.58] text-[var(--text-secondary)]">
                <span
                  className={`mt-0.5 shrink-0 font-mono text-[12px] font-semibold ${
                    isSea ? 'text-[var(--accent-sea)]' : 'text-[var(--accent-sky)]'
                  }`}
                >
                  0{idx + 1}
                </span>
                <span>{pt}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* 3. 原话摘录 */}
        <section>
          <div className="mb-1.5 flex items-center justify-between text-[13px] font-medium text-[var(--text-muted)]">
            <span>原话与思想引文</span>
            {quoteExtra.paraphrase && <Tag tone="warning">意译 / 转述归整</Tag>}
          </div>
          <blockquote className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
            <p className="font-serif-display text-[14.5px] leading-[1.6] text-[var(--text-primary)]">
              “{node.quote.text}”
            </p>
            <footer className="mt-1.5 space-y-0.5 text-right text-[12.5px] text-[var(--text-muted)]">
              <div>—— {node.quote.attribution}</div>
              {(quoteExtra.translator || quoteExtra.edition || quoteExtra.page) && (
                <div className="text-[12.5px] text-[var(--text-secondary)]">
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
        </section>

        {/* 4. 精选学习视频（移至上屏可视核心区，防止底部截断） */}
        <section>
          <div className="mb-1.5 flex items-center justify-between text-[13px] font-medium text-[var(--text-muted)]">
            <span>精选学习视频</span>
            {node.videos.length > 1 && (
              <div className="flex gap-1.5">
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
                    className={`cursor-pointer rounded-[4px] px-2 py-0.5 text-[13px] ${
                      i === activeVideoIdx
                        ? isSea
                          ? 'bg-[var(--accent-sea-soft)] text-[var(--accent-sea)]'
                          : 'bg-[var(--accent-sky-soft)] text-[var(--accent-sky)]'
                        : 'bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    视频 {i + 1}
                  </button>
                ))}
              </div>
            )}
          </div>

          {currentVideo ? (
            <div className="overflow-hidden rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
              {playingVideoIdx === activeVideoIdx ? (
                resolvingVideoIdx === activeVideoIdx ? (
                  <div className="flex aspect-video w-full items-center justify-center bg-[#060a14] text-[14px] text-[#b9c3d4]">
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
                    className="flex aspect-video w-full flex-col items-center justify-center gap-2.5 bg-[#070b16] px-4 text-center"
                  >
                    <p className="text-[14px] font-medium text-[#f5f2eb]">
                      内嵌播放器暂时不可用，请前往原站观看
                    </p>
                    {resolvedVideo?.reason && (
                      <p className="line-clamp-2 text-[13px] text-[#98a6bd]">{resolvedVideo.reason}</p>
                    )}
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      {(biliWatchUrl || resolvedVideo?.watchUrl || currentVideo.youtubeId) && (
                        <a
                          href={
                            resolvedVideo?.watchUrl ??
                            biliWatchUrl ??
                            `https://www.youtube.com/watch?v=${currentVideo.youtubeId}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/8 px-3.5 py-1.5 text-[13px] text-[#f5f2eb] hover:bg-white/15"
                        >
                          <span>{biliWatchUrl ? '前往 B 站观看' : '前往原站播放'}</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      {!biliWatchUrl && currentVideo.bilibiliSearchKeyword && (
                        <a
                          href={`https://search.bilibili.com/all?keyword=${encodeURIComponent(currentVideo.bilibiliSearchKeyword)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-[13px] text-[#b9c3d4] hover:text-white"
                        >
                          <span>B 站检索</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                )
              ) : (
                <button
                  type="button"
                  data-testid="video-facade-play-btn"
                  onClick={() => void handlePlayVideo(activeVideoIdx, currentVideo)}
                  className="group relative flex h-[126px] w-full cursor-pointer flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0b1222] via-[#121d33] to-[#070b14] p-3 text-left"
                >
                  {ism.visual.video?.poster && (
                    <img
                      src={assetUrl(ism.visual.video.poster)}
                      alt={currentVideo.title}
                      className="absolute inset-0 h-full w-full object-cover opacity-32 transition duration-500 group-hover:scale-105 group-hover:opacity-44"
                    />
                  )}
                  <div className="relative z-10 flex w-full items-center justify-between gap-2 text-[12.5px]">
                    <span
                      className={`rounded-full border bg-[#080c16]/85 px-2.5 py-0.5 ${
                        isSea
                          ? 'border-[#5ce1e6]/40 text-[#bff6fa]'
                          : 'border-[#e4b363]/40 text-[#f6dfb2]'
                      }`}
                    >
                      {CHANNEL_BADGE[currentVideo.channelType]} · {currentVideo.channel}
                    </span>
                    {currentVideo.duration && (
                      <span className="rounded bg-black/75 px-2 py-0.5 font-mono text-[12px] text-[#dce3ef]">
                        {currentVideo.duration}
                      </span>
                    )}
                  </div>

                  <div
                    className={`relative z-10 grid h-10 w-10 place-items-center self-center rounded-full border backdrop-blur transition group-hover:scale-110 ${
                      isSea
                        ? 'border-[#b9f7fa]/80 bg-[#5ce1e6]/25 text-[#ebfeff]'
                        : 'border-[#f7e1b2]/80 bg-[#e4b363]/25 text-[#fff6e0]'
                    }`}
                  >
                    <Play className="ml-0.5 h-4 w-4 fill-current" />
                  </div>

                  <div className="relative z-10 line-clamp-1 text-[13.5px] font-medium text-[#f5f2eb] drop-shadow">
                    {currentVideo.title}
                  </div>
                </button>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 text-[13px]">
                <div className="flex flex-wrap items-center gap-2">
                  {biliWatchUrl ? (
                    <>
                      <Tag tone={isSea ? 'sea' : 'sky'}>B站直达课程</Tag>
                      <a
                        href={biliWatchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="bili-direct-link"
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[13px] font-medium transition hover:underline ${
                          isSea ? 'text-[var(--accent-sea)]' : 'text-[var(--accent-sky)]'
                        }`}
                      >
                        <span>B站直达播放</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </>
                  ) : (
                    <>
                      <Tag tone="neutral">YouTube 官方源</Tag>
                      <Tag tone="warning">需境外网络</Tag>
                      {currentVideo.bilibiliSearchKeyword && (
                        <a
                          href={`https://search.bilibili.com/all?keyword=${encodeURIComponent(currentVideo.bilibiliSearchKeyword)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                        >
                          <span>B 站检索</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </>
                  )}
                </div>

                {currentVideo.youtubeId ? (
                  <a
                    href={`https://www.youtube.com/watch?v=${currentVideo.youtubeId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[12.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <span>YouTube 原站</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  biliWatchUrl && (
                    <a
                      href={biliWatchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[12.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <span>新标签打开</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-[14px] text-[var(--text-muted)]">
              该节点暂未收录公开课视频，建议直接阅读下方原典书目与权威学术条目。
            </div>
          )}
        </section>

        {/* 5. 权威出处 */}
        <section>
          <div className="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-muted)]">
            <BookOpen className="h-3.5 w-3.5" />
            <span>权威出处与文献来源</span>
          </div>
          <ul className="space-y-1 text-[13px] leading-[1.55] text-[var(--text-secondary)]">
            {node.sources.map((src, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="font-mono text-[12px] text-[var(--text-muted)]">{i + 1}.</span>
                {src.url ? (
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--text-secondary)] underline decoration-[var(--border-subtle)] underline-offset-2 hover:text-[var(--text-primary)]"
                  >
                    <span>{src.citation}</span>
                    <ExternalLink className="ml-1 inline h-3 w-3 shrink-0 align-text-bottom" />
                  </a>
                ) : (
                  <span>{src.citation}</span>
                )}
              </li>
            ))}
          </ul>
        </section>

        {/* 6. 相关节点 */}
        {related.length > 0 && (
          <section>
            <div className="mb-1.5 flex items-center justify-between text-[13px] font-medium text-[var(--text-muted)]">
              <span>相关节点（{related.length}）</span>
              <button
                type="button"
                onClick={() => navigate(`/compare?a=${encodeURIComponent(node.id)}`)}
                className="cursor-pointer text-[13px] text-[var(--text-secondary)] underline-offset-2 hover:text-[var(--text-primary)] hover:underline"
              >
                打开双栏对照
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {related.map(({ node: rNode }) => (
                <button
                  key={rNode.id}
                  type="button"
                  onClick={() => onNavigateNode(rNode)}
                  className={`cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-[13px] text-[var(--text-secondary)] transition ${
                    isSea
                      ? 'hover:border-[var(--accent-sea-border)] hover:text-[var(--accent-sea)]'
                      : 'hover:border-[var(--accent-sky-border)] hover:text-[var(--accent-sky)]'
                  }`}
                >
                  {rNode.title}
                </button>
              ))}
            </div>
            {node.relatedFilms && node.relatedFilms.length > 0 && (
              <div className="mt-2 flex items-center gap-2 text-[13px] text-[var(--text-muted)]">
                <span>相关银幕意象：</span>
                <button
                  type="button"
                  onClick={() => navigate('/cinema')}
                  className="cursor-pointer text-[var(--accent-sky)] hover:underline"
                >
                  在主义影单查看对照场景 →
                </button>
              </div>
            )}
          </section>
        )}

        {/* 7. 个人笔记与 Obsidian / Anki 导出 */}
        <section>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[13px] font-medium text-[var(--text-muted)]">
            <span>个人学习笔记（本地保存）</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleDownloadObsidian}
                className="inline-flex cursor-pointer items-center gap-1 text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Obsidian .md</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadAnki}
                className="inline-flex cursor-pointer items-center gap-1 text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Anki .csv</span>
              </button>
            </div>
          </div>

          <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <textarea
              data-testid="node-note-input"
              value={draftNote}
              onChange={(e) => handleNoteChange(e.target.value)}
              rows={3}
              placeholder="写下你的疑问、生活联想或对原话的批注…"
              className="w-full resize-none bg-transparent text-[14px] leading-[1.65] text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none"
            />
            <div className="mt-2 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2 text-[13px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Check
                  className={`h-3.5 w-3.5 ${
                    isSea ? 'text-[var(--accent-sea)]' : 'text-[var(--accent-sky)]'
                  }`}
                />
                {savedAt
                  ? `已本地保存 · ${new Date(savedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`
                  : '内容自动保存至本地'}
              </span>
            </div>
          </div>
        </section>

        {/* 8. 底部治理栏：审核徽章 & 报告错误 */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-[13px]">
          <div className="flex items-center gap-2">
            {isVerified ? (
              <Tag tone="success">已人工审核 · {gov?.reviewedAt ?? '已校订'}</Tag>
            ) : (
              <Tag tone="warning">AI 整理，待审核</Tag>
            )}
          </div>
          <a
            href={issueReportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
          >
            <AlertCircle className="h-3.5 w-3.5" />
            <span>报告错误</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </footer>
      </div>
    </Drawer>
  );
}
