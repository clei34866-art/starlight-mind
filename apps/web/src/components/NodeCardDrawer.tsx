import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Download,
  ExternalLink,
  Play,
  Star,
  X,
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

interface NodeCardDrawerProps {
  ism: IsmData;
  node: KnowledgeNode;
  compact: boolean;
  topOffsetClass?: string;
  extraActionBar?: ReactNode;
  onClose: () => void;
  onNavigateNode: (node: KnowledgeNode) => void;
}

const TYPE_BADGE: Record<KnowledgeNode['type'], string> = {
  concept: '● 核心概念',
  figure: '□ 代表人物',
  book: '◇ 经典著作',
  article: '▤ 权威文献',
};

const CHANNEL_BADGE: Record<'university' | 'public_media' | 'education_nonprofit', string> = {
  university: '高校公开课',
  public_media: '公共媒体',
  education_nonprofit: '教育公益频道',
};

export function NodeCardDrawer({
  ism,
  node,
  compact,
  topOffsetClass = 'top-3',
  extraActionBar,
  onClose,
  onNavigateNode,
}: NodeCardDrawerProps) {
  const [related, setRelated] = useState<RelatedNodeSummary[]>([]);
  const [activeVideoIdx, setActiveVideoIdx] = useState(0);
  const [playingVideoIdx, setPlayingVideoIdx] = useState<number | null>(null);
  const [resolvingVideoIdx, setResolvingVideoIdx] = useState<number | null>(null);
  const [resolvedVideo, setResolvedVideo] = useState<ResolvedVideoResult | null>(null);
  const resolveSeqRef = useRef(0);

  const visited = useUserStore((s) => Boolean(s.visitedNodeIds[node.id]));
  const isFav = useUserStore((s) => s.favorites.includes(node.id));
  const toggleFavorite = useUserStore((s) => s.toggleFavorite);
  const savedNote = useUserStore((s) => s.notes[node.id]?.text ?? '');
  const savedAt = useUserStore((s) => s.notes[node.id]?.updatedAt);
  const saveNote = useUserStore((s) => s.saveNote);
  const exportNotesMarkdown = useUserStore((s) => s.exportNotesMarkdown);

  const [draftNote, setDraftNote] = useState(savedNote);

  useEffect(() => {
    setDraftNote(savedNote);
  }, [node.id, savedNote]);

  useEffect(() => {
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
    };
  }, [ism.id, node.id]);

  const handlePlayVideo = async (videoIdx: number, video: VideoAttachment) => {
    const provider = video.youtubeId ? 'youtube' : video.bilibiliBvid ? 'bilibili' : null;
    const id = video.youtubeId ?? video.bilibiliBvid;
    if (!provider || !id) return;

    const seq = ++resolveSeqRef.current;
    setPlayingVideoIdx(videoIdx);
    setResolvingVideoIdx(videoIdx);
    setResolvedVideo(null);

    const res = await dataProvider.resolveVideo(provider, id);
    if (seq !== resolveSeqRef.current) return;

    setResolvingVideoIdx(null);
    setResolvedVideo(res);
    ambientAudio.duckForVideo(res.status === 'ok' && Boolean(res.embedUrl));
  };

  const isSea = ism.world === 'sea';
  const bodyLen = countBodyCharacters(node.definition, node.points);
  const stepIndex = ism.readingPath?.steps.indexOf(node.id) ?? -1;
  const currentVideo = node.videos[activeVideoIdx] ?? null;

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

  const handleDownloadMd = () => {
    const blob = new Blob([exportNotesMarkdown()], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'starlight-mind-notes.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <motion.aside
      key={node.id}
      data-testid="node-card-drawer"
      initial={{ opacity: 0, x: 36 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className={`fixed bottom-3 right-3 ${topOffsetClass} z-30 flex flex-col overflow-hidden rounded-2xl border border-white/14 border-t-2 bg-[#0b0f1a]/93 shadow-[-20px_20px_70px_rgba(0,0,0,0.65)] backdrop-blur-2xl ${
        isSea ? 'border-t-[#5ce1e6]/70' : 'border-t-[#e4b363]/70'
      }`}
      style={{ width: compact ? 416 : 472 }}
    >
      {/* Fixed Header */}
      <div className={`shrink-0 border-b border-white/8 ${compact ? 'px-4 pb-3 pt-3.5' : 'px-5 pb-3.5 pt-5'}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full border border-white/12 bg-white/5 px-2.5 py-0.5 text-[11px] text-[#b9c3d4]">
              {TYPE_BADGE[node.type]}
            </span>
            {visited && (
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] ${
                  isSea
                    ? 'border-[#5ce1e6]/45 bg-[#5ce1e6]/14 text-[#bff6fa]'
                    : 'border-[#e4b363]/45 bg-[#e4b363]/14 text-[#f7dfb2]'
                }`}
              >
                ★ 已点亮
              </span>
            )}
            {stepIndex >= 0 && (
              <span className="rounded-full border border-white/12 bg-white/5 px-2 py-0.5 text-[11px] text-[#b9c3d4]">
                入门路径 {stepIndex + 1}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => toggleFavorite(node.id)}
              aria-label={isFav ? '取消收藏' : '收藏节点'}
              data-testid="favorite-toggle-btn"
              className={`grid h-7 w-7 cursor-pointer place-items-center rounded-lg border transition ${
                isFav
                  ? isSea
                    ? 'border-[#5ce1e6]/45 bg-[#5ce1e6]/14 text-[#5ce1e6]'
                    : 'border-[#e4b363]/45 bg-[#e4b363]/14 text-[#e4b363]'
                  : 'border-white/10 bg-white/5 text-[#b9c3d4] hover:text-white'
              }`}
            >
              <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭卡片"
              data-testid="close-drawer-btn"
              className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg border border-white/10 bg-white/5 text-[#b9c3d4] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <h2
          className={`font-serif-display mt-2.5 font-bold tracking-wide text-[#f5f2eb] ${
            compact ? 'text-[24px] leading-tight' : 'text-[29px] leading-tight'
          }`}
        >
          {node.title}
        </h2>
        <div className="mt-1 text-[11.5px] uppercase tracking-[0.08em] text-[#7c89a0]">{node.enTitle}</div>
        {extraActionBar && <div className="mt-3">{extraActionBar}</div>}
      </div>

      {/* Scrollable Body */}
      <div className={`thin-scroll min-h-0 flex-1 overflow-y-auto ${compact ? 'space-y-3 px-4 py-3' : 'space-y-4 px-5 py-4'}`}>
        {/* One-line Definition */}
        <div
          className={`rounded-xl border-l-2 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#f4efe4] ${
            isSea ? 'border-[#5ce1e6] bg-[#5ce1e6]/8' : 'border-[#e4b363] bg-[#e4b363]/8'
          }`}
        >
          {node.definition}
        </div>

        {/* Max 3 Core Points */}
        <div>
          <div className="mb-2 flex items-center justify-between text-[11px] tracking-[0.1em] text-[#7c89a0]">
            <span>核心观点（{node.points.length} 条）</span>
            <span className={`font-mono ${isSea ? 'text-[#5ce1e6]/80' : 'text-[#e4b363]/80'}`}>
              正文 {bodyLen} / 200 字
            </span>
          </div>
          <ol className="space-y-1.5">
            {node.points.map((pt, idx) => (
              <li key={idx} className="flex gap-2.5 text-[12.8px] leading-relaxed text-[#b9c3d4]">
                <span className={`mt-0.5 shrink-0 font-mono text-[11px] ${isSea ? 'text-[#5ce1e6]' : 'text-[#e4b363]'}`}>
                  0{idx + 1}
                </span>
                <span>{pt}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Authentic Quote */}
        <blockquote className="rounded-xl border border-white/8 bg-white/3 px-3.5 py-2.5">
          <p className="font-serif-display text-[13.5px] leading-relaxed text-[#efe8d8]">“{node.quote.text}”</p>
          <footer className="mt-1.5 text-right text-[11px] text-[#7c89a0]">—— {node.quote.attribution}</footer>
        </blockquote>

        {/* Official Video Facade */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[11px] tracking-[0.1em] text-[#7c89a0]">
            <span>精选学习视频（Facade 懒加载）</span>
            {node.videos.length > 1 && (
              <div className="flex gap-1">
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
                    className={`cursor-pointer rounded px-1.5 py-0.5 text-[10.5px] ${
                      i === activeVideoIdx
                        ? isSea
                          ? 'bg-[#5ce1e6]/20 text-[#bff6fa]'
                          : 'bg-[#e4b363]/20 text-[#f6dfb2]'
                        : 'bg-white/5 text-[#7c89a0] hover:text-white'
                    }`}
                  >
                    视频 {i + 1}
                  </button>
                ))}
              </div>
            )}
          </div>

          {currentVideo ? (
            <div className="overflow-hidden rounded-xl border border-white/12 bg-[#070b14]">
              {playingVideoIdx === activeVideoIdx ? (
                resolvingVideoIdx === activeVideoIdx ? (
                  <div className="flex aspect-video w-full items-center justify-center bg-[#060a14] text-[12px] text-[#b9c3d4]">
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
                    <p className="text-[12.5px] font-medium text-[#f5f2eb]">
                      内嵌播放器暂时不可用，请直接前往原站或站外检索观看
                    </p>
                    {resolvedVideo?.reason && (
                      <p className="line-clamp-2 text-[11px] text-[#7c89a0]">{resolvedVideo.reason}</p>
                    )}
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <a
                        href={
                          resolvedVideo?.watchUrl ??
                          (currentVideo.youtubeId
                            ? `https://www.youtube.com/watch?v=${currentVideo.youtubeId}`
                            : `https://www.bilibili.com/video/${currentVideo.bilibiliBvid}`)
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11.5px] ${
                          isSea
                            ? 'border-[#5ce1e6]/45 bg-[#5ce1e6]/16 text-[#bff6fa] hover:bg-[#5ce1e6]/25'
                            : 'border-[#e4b363]/45 bg-[#e4b363]/16 text-[#f6dfb2] hover:bg-[#e4b363]/25'
                        }`}
                      >
                        <span>前往原站播放</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      {currentVideo.bilibiliSearchKeyword && (
                        <a
                          href={`https://search.bilibili.com/all?keyword=${encodeURIComponent(currentVideo.bilibiliSearchKeyword)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11.5px] text-[#b9c3d4] hover:text-white"
                        >
                          <span>B 站官方检索</span>
                          <ExternalLink className="h-3 w-3" />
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
                  className="group relative flex h-[152px] w-full cursor-pointer flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0b1222] via-[#121d33] to-[#070b14] p-3 text-left"
                >
                  {ism.visual.video?.poster && (
                    <img
                      src={ism.visual.video.poster}
                      alt={currentVideo.title}
                      className="absolute inset-0 h-full w-full object-cover opacity-32 transition duration-500 group-hover:scale-105 group-hover:opacity-42"
                    />
                  )}
                  <div className="relative z-10 flex w-full items-center justify-between text-[11px]">
                    <span
                      className={`rounded-full border bg-[#080c16]/80 px-2.5 py-0.5 ${
                        isSea
                          ? 'border-[#5ce1e6]/35 text-[#bff6fa]'
                          : 'border-[#e4b363]/35 text-[#f6dfb2]'
                      }`}
                    >
                      {CHANNEL_BADGE[currentVideo.channelType]} · {currentVideo.channel}
                    </span>
                    {currentVideo.duration && (
                      <span className="rounded bg-black/70 px-1.5 py-0.5 font-mono text-[#dce3ef]">
                        {currentVideo.duration}
                      </span>
                    )}
                  </div>

                  <div
                    className={`relative z-10 grid h-11 w-11 place-items-center self-center rounded-full border backdrop-blur transition group-hover:scale-110 ${
                      isSea
                        ? 'border-[#b9f7fa]/80 bg-[#5ce1e6]/25 text-[#ebfeff] shadow-[0_0_24px_rgba(92,225,230,0.35)]'
                        : 'border-[#f7e1b2]/80 bg-[#e4b363]/25 text-[#fff6e0] shadow-[0_0_24px_rgba(228,179,99,0.35)]'
                    }`}
                  >
                    <Play className="ml-0.5 h-4 w-4 fill-current" />
                  </div>

                  <div className="relative z-10 line-clamp-1 text-[12.5px] font-medium text-[#f5f2eb] drop-shadow">
                    {currentVideo.title}
                  </div>
                </button>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/8 bg-white/3 px-2.5 py-1.5 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded border px-2 py-0.5 ${
                      isSea
                        ? 'border-[#5ce1e6]/35 bg-[#5ce1e6]/14 text-[#bff6fa]'
                        : 'border-[#e4b363]/35 bg-[#e4b363]/14 text-[#f6dfb2]'
                    }`}
                  >
                    YouTube 官方源
                  </span>
                  {currentVideo.bilibiliSearchKeyword && (
                    <a
                      href={`https://search.bilibili.com/all?keyword=${encodeURIComponent(currentVideo.bilibiliSearchKeyword)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[#b9c3d4] hover:bg-white/8 hover:text-white"
                    >
                      <span>B 站官方检索</span>
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  )}
                </div>
                {currentVideo.youtubeId && (
                  <a
                    href={`https://www.youtube.com/watch?v=${currentVideo.youtubeId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#7c89a0] hover:text-[#f5f2eb]"
                  >
                    <span>原站打开</span>
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-white/8 bg-white/3 px-3.5 py-2.5 text-[12px] text-[#7c89a0]">
              该节点暂未收录高校/公共媒体官方视频，请直接阅读下方原著与 SEP 百科出处。
            </div>
          )}
        </div>

        {/* 1-Hop Related Nodes */}
        {related.length > 0 && (
          <div>
            <div className="mb-1.5 text-[11px] tracking-[0.1em] text-[#7c89a0]">
              关联星链（{related.length}）
            </div>
            <div className="flex flex-wrap gap-1.5">
              {related.map(({ node: rNode }) => (
                <button
                  key={rNode.id}
                  type="button"
                  onClick={() => onNavigateNode(rNode)}
                  className={`cursor-pointer rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11.5px] text-[#b9c3d4] transition ${
                    isSea
                      ? 'hover:border-[#5ce1e6]/45 hover:text-[#cbf9fc]'
                      : 'hover:border-[#e4b363]/45 hover:text-[#fae6b8]'
                  }`}
                >
                  {rNode.title}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Authoritative Citations */}
        <div>
          <div className="mb-1.5 text-[11px] tracking-[0.1em] text-[#7c89a0]">权威出处与文献来源</div>
          <ul className="space-y-1 text-[11.5px] leading-relaxed text-[#7c89a0]">
            {node.sources.map((src, i) => (
              <li key={i} className="flex items-start gap-1.5">
                <span>{i + 1}.</span>
                {src.url ? (
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1 text-[#b9c3d4] underline decoration-white/20 underline-offset-2 ${
                      isSea ? 'hover:text-[#5ce1e6]' : 'hover:text-[#e4b363]'
                    }`}
                  >
                    <span>{src.citation}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ) : (
                  <span>{src.citation}</span>
                )}
              </li>
            ))}
          </ul>
        </div>

        {/* Inline Embedded Card Notes */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[11px] tracking-[0.1em] text-[#7c89a0]">
            <span>内嵌笔记（自动存本地）</span>
            <button
              type="button"
              onClick={handleDownloadMd}
              className={`inline-flex cursor-pointer items-center gap-1 hover:underline ${
                isSea ? 'text-[#5ce1e6]' : 'text-[#e4b363]'
              }`}
            >
              <Download className="h-3 w-3" />
              <span>导出 MD</span>
            </button>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#050810]/75 p-2.5">
            <textarea
              data-testid="node-note-input"
              value={draftNote}
              onChange={(e) => handleNoteChange(e.target.value)}
              rows={2}
              placeholder="在此写下关于该概念或引文的个人思考…"
              className="w-full resize-none bg-transparent text-[12.5px] leading-relaxed text-[#dce3ef] placeholder-[#7c89a0]/70 outline-none"
            />
            <div className="mt-1.5 flex items-center justify-between border-t border-white/6 pt-1.5 text-[10.5px] text-[#7c89a0]">
              <span className="inline-flex items-center gap-1">
                <Check className={`h-3 w-3 ${isSea ? 'text-[#5ce1e6]' : 'text-[#e4b363]'}`} />
                {savedAt
                  ? `已本地保存 · ${new Date(savedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`
                  : '本地 Schema v1 自动持久化'}
              </span>
              <span>纯文本跟随当前节点</span>
            </div>
          </div>
        </div>
      </div>
    </motion.aside>
  );
}
