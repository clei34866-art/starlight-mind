import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Download,
  FileUp,
  Filter,
  Menu,
  NotebookPen,
  Pin,
  PinOff,
  Play,
  Route,
  Search,
  Sparkles,
  Star,
  Waves,
  X,
} from 'lucide-react';
import type { IsmData, KnowledgeNode, ManifestIsmSummary, NodeType } from '@starlight/schema';
import { useUserStore } from '../store/useUserStore';
import {
  buildAnkiCsv,
  buildObsidianMarkdownBundle,
  triggerFileDownload,
} from '../utils/exportNotes';

interface GraphSidebarProps {
  ism: IsmData;
  allIsms: ManifestIsmSummary[];
  selectedNodeId: string | null;
  activeTypes: Set<NodeType>;
  videoOnly: boolean;
  highlightPath: boolean;
  onToggleType: (type: NodeType) => void;
  onToggleVideoOnly: () => void;
  onTogglePath: () => void;
  onSelectNode: (node: KnowledgeNode) => void;
  onOpenSearch: () => void;
}

const NODE_TYPE_META: { type: NodeType; label: string; glyph: string }[] = [
  { type: 'concept', label: '概念', glyph: '○' },
  { type: 'figure', label: '人物', glyph: '□' },
  { type: 'book', label: '著作', glyph: '◇' },
  { type: 'article', label: '文献', glyph: '▤' },
];

export function GraphSidebar({
  ism,
  allIsms,
  selectedNodeId,
  activeTypes,
  videoOnly,
  highlightPath,
  onToggleType,
  onToggleVideoOnly,
  onTogglePath,
  onSelectNode,
  onOpenSearch,
}: GraphSidebarProps) {
  const navigate = useNavigate();
  const [hovered, setHovered] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<'explore' | 'favorites' | 'notes'>('explore');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const sidebarPinned = useUserStore((s) => s.sidebarPinned);
  const setSidebarPinned = useUserStore((s) => s.setSidebarPinned);
  const visitedNodeIds = useUserStore((s) => s.visitedNodeIds);
  const favorites = useUserStore((s) => s.favorites);
  const notes = useUserStore((s) => s.notes);
  const exportBackupJson = useUserStore((s) => s.exportBackupJson);
  const importBackupJson = useUserStore((s) => s.importBackupJson);

  const isSea = ism.world === 'sea';
  const expanded = hovered || sidebarPinned || mobileOpen;
  const litCount = ism.nodes.filter((n) => Boolean(visitedNodeIds[n.id])).length;
  const totalCount = ism.nodes.length || 1;
  const pct = Math.round((litCount / totalCount) * 100);

  const typeCounts = ism.nodes.reduce<Record<NodeType, number>>(
    (acc, n) => {
      acc[n.type] += 1;
      return acc;
    },
    { concept: 0, figure: 0, book: 0, article: 0 },
  );
  const videoNodeCount = ism.nodes.filter((n) => n.videos.length > 0).length;

  const nodeById = new Map(ism.nodes.map((n) => [n.id, n]));
  const favNodes = favorites.map((id) => nodeById.get(id)).filter((n): n is KnowledgeNode => Boolean(n));

  // Group notes by ismTitle, sorted newest first
  const groupedNotes = Object.values(notes).reduce<Map<string, typeof notes[string][]>>((map, note) => {
    const arr = map.get(note.ismTitle) ?? [];
    arr.push(note);
    arr.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    map.set(note.ismTitle, arr);
    return map;
  }, new Map());

  const handleExportMd = () => {
    const noteList = Object.values(notes);
    if (noteList.length === 0) {
      setStatusMsg('暂无笔记可导出');
      setTimeout(() => setStatusMsg(null), 2500);
      return;
    }
    const content = buildObsidianMarkdownBundle(noteList);
    triggerFileDownload('starlight-mind-obsidian.md', content, 'text/markdown;charset=utf-8');
    setStatusMsg('已导出 Obsidian 双链笔记');
    setTimeout(() => setStatusMsg(null), 2500);
  };

  const handleExportAnki = () => {
    const csv = buildAnkiCsv(
      ism.nodes.map((node) => ({ ismId: ism.id, ismTitle: ism.title, node })),
      notes,
    );
    triggerFileDownload(`starlight-${ism.id}-anki.csv`, csv, 'text/csv;charset=utf-8');
    setStatusMsg(`已导出 ${ism.title} Anki 卡片`);
    setTimeout(() => setStatusMsg(null), 2500);
  };

  const handleExportJson = () => {
    triggerFileDownload('starlight-mind-backup.json', exportBackupJson(), 'application/json;charset=utf-8');
    setStatusMsg('已备份全部进度与笔记');
    setTimeout(() => setStatusMsg(null), 2500);
  };

  return (
    <>
      {!mobileOpen && (
        <button
          type="button"
          aria-label="展开侧边导航与筛选面板"
          onClick={() => setMobileOpen(true)}
          className="fixed left-3 top-4 z-30 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-[#0a0e19]/88 text-[#f5f2eb] shadow-lg backdrop-blur-xl md:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
      )}

      {mobileOpen && (
        <div
          className="fixed inset-0 z-25 bg-black/55 backdrop-blur-xs md:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        data-testid="graph-sidebar"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className={`fixed bottom-3 left-3 top-3 z-30 flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0a0e19]/92 shadow-2xl backdrop-blur-2xl transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          mobileOpen ? 'flex' : 'hidden md:flex'
        }`}
        style={{ width: expanded ? 276 : 48 }}
      >
      {!expanded ? (
        /* Collapsed 48px Rail */
        <div className="flex h-full flex-col items-center py-3.5">
          <button
            type="button"
            onClick={() => navigate(`/${ism.world}/${ism.id}`)}
            title="返回大屏"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[#7c89a0] hover:bg-white/6 hover:text-[#f5f2eb]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="my-2.5 h-px w-5 bg-white/10" />
          <div className="flex flex-col items-center gap-2 text-[#7c89a0]">
            <div
              className={`grid h-8 w-8 place-items-center rounded-lg border ${
                isSea
                  ? 'border-[#5ce1e6]/30 bg-[#5ce1e6]/14 text-[#5ce1e6]'
                  : 'border-[#e4b363]/30 bg-[#e4b363]/14 text-[#e4b363]'
              }`}
            >
              {isSea ? <Waves className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
            </div>
            <Search className="h-4 w-4" />
            <Route className="h-4 w-4" />
            <Filter className="h-4 w-4" />
            <Star className="h-4 w-4" />
            <NotebookPen className="h-4 w-4" />
          </div>

          <div className="mt-auto flex flex-col items-center gap-2">
            <div
              className="grid h-8 w-8 place-items-center rounded-full"
              style={{
                background: `conic-gradient(${isSea ? '#5ce1e6' : '#e4b363'} ${pct * 3.6}deg, rgba(255,255,255,0.12) 0deg)`,
              }}
              title={`已点亮 ${litCount}/${totalCount} 颗星`}
            >
              <span
                className={`grid h-6 w-6 place-items-center rounded-full bg-[#0a0e19] font-mono text-[9px] ${
                  isSea ? 'text-[#bff6fa]' : 'text-[#f6dfb2]'
                }`}
              >
                {pct}%
              </span>
            </div>
            <ChevronRight className="h-3.5 w-3.5 text-[#7c89a0]" />
          </div>
        </div>
      ) : (
        /* Expanded 276px Frosted Panel */
        <div className="flex h-full w-[276px] flex-col p-3.5">
          {/* Header actions */}
          <div className="flex items-center justify-between border-b border-white/8 pb-2.5 text-[13px]">
            <button
              type="button"
              onClick={() => navigate(`/${ism.world}/${ism.id}`)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-[#b9c3d4] hover:text-[#f5f2eb]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>返回大屏</span>
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSidebarPinned(!sidebarPinned)}
                className="hidden cursor-pointer items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[13px] text-[#7c89a0] hover:text-[#f5f2eb] md:inline-flex"
              >
                {sidebarPinned ? (
                  <Pin className={`h-3 w-3 ${isSea ? 'text-[#5ce1e6]' : 'text-[#e4b363]'}`} />
                ) : (
                  <PinOff className="h-3 w-3" />
                )}
                <span>{sidebarPinned ? '已固定' : '移出收起'}</span>
              </button>
              <button
                type="button"
                aria-label="关闭侧栏"
                onClick={() => setMobileOpen(false)}
                className="grid h-7 w-7 cursor-pointer place-items-center rounded-md border border-white/10 bg-white/5 text-[#b9c3d4] md:hidden"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Ism Progress Header */}
          <div className="border-b border-white/8 py-3">
            <div className={`text-[11px] tracking-[0.12em] ${isSea ? 'text-[#5ce1e6]' : 'text-[#e4b363]'}`}>
              {ism.world === 'sky' ? '✦ 星空世界 · 哲学' : '≈ 深海世界 · 心理学'}
            </div>
            <h2 className="font-serif-display mt-0.5 text-[22px] font-bold text-[#f5f2eb]">{ism.title}</h2>
            <div className="mt-2 flex items-center justify-between text-[12px] text-[#b9c3d4]">
              <span>★ 已点亮 {litCount} / {ism.nodes.length} 颗星</span>
              <span className={`font-mono ${isSea ? 'text-[#5ce1e6]' : 'text-[#e4b363]'}`}>{pct}%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/8">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  isSea
                    ? 'bg-gradient-to-r from-[#1f8a9c] to-[#74f3f7]'
                    : 'bg-gradient-to-r from-[#c98e3b] to-[#f2cc84]'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Search trigger */}
          <button
            type="button"
            onClick={onOpenSearch}
            className="mt-2.5 flex w-full cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[12px] text-[#7c89a0] hover:border-white/20 hover:text-[#b9c3d4]"
          >
            <span className="inline-flex items-center gap-1.5">
              <Search className="h-3.5 w-3.5" />
              <span>搜跨主义节点…</span>
            </span>
            <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px]">⌘K</kbd>
          </button>

          {/* Sub-tabs */}
          <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl bg-white/4 p-1 text-[11.5px]">
            {(
              [
                ['explore', '星图索引'],
                ['favorites', `收藏 (${favorites.length})`],
                ['notes', `笔记 (${Object.keys(notes).length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPanelTab(key)}
                className={`cursor-pointer rounded-lg py-1 font-medium transition ${
                  panelTab === key
                    ? isSea
                      ? 'bg-[#5ce1e6]/18 text-[#bff6fa]'
                      : 'bg-[#e4b363]/18 text-[#f6dfb2]'
                    : 'text-[#7c89a0] hover:text-[#b9c3d4]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Scrollable Body */}
          <div className="thin-scroll mt-2.5 flex-1 space-y-3.5 overflow-y-auto pr-0.5">
            {panelTab === 'explore' && (
              <>
                {ism.readingPath && (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#7c89a0]">
                      <span>{ism.readingPath.title}</span>
                      <button
                        type="button"
                        onClick={onTogglePath}
                        className={`cursor-pointer ${
                          highlightPath ? (isSea ? 'text-[#5ce1e6]' : 'text-[#e4b363]') : 'text-[#7c89a0]'
                        }`}
                      >
                        {highlightPath ? '路径连线：开' : '路径连线：关'}
                      </button>
                    </div>
                    <div className="space-y-1">
                      {ism.readingPath.steps.map((stepId, idx) => {
                        const node = nodeById.get(stepId);
                        if (!node) return null;
                        const done = Boolean(visitedNodeIds[node.id]);
                        const active = selectedNodeId === node.id;
                        return (
                          <button
                            key={node.id}
                            type="button"
                            onClick={() => onSelectNode(node)}
                            className={`flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12px] transition ${
                              active
                                ? isSea
                                  ? 'border border-[#5ce1e6]/40 bg-[#5ce1e6]/14 text-[#d6fcff]'
                                  : 'border border-[#e4b363]/40 bg-[#e4b363]/14 text-[#fae6b8]'
                                : done
                                  ? isSea
                                    ? 'bg-white/4 text-[#cff8fb] hover:bg-white/8'
                                    : 'bg-white/4 text-[#f4e4be] hover:bg-white/8'
                                  : 'bg-white/2 text-[#b9c3d4] hover:bg-white/6'
                            }`}
                          >
                            <span
                              className={`grid h-4 w-4 shrink-0 place-items-center rounded-full font-mono text-[10px] ${
                                isSea
                                  ? 'bg-[#5ce1e6]/20 text-[#5ce1e6]'
                                  : 'bg-[#e4b363]/20 text-[#e4b363]'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <span className="truncate">{node.title}</span>
                            {done && <span className={`ml-auto ${isSea ? 'text-[#5ce1e6]' : 'text-[#e4b363]'}`}>★</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="border-t border-white/8 pt-2.5">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#7c89a0]">
                    <span>节点图例与筛选</span>
                    <span>共 {ism.nodes.length}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {NODE_TYPE_META.map((item) => {
                      const on = activeTypes.has(item.type);
                      return (
                        <button
                          key={item.type}
                          type="button"
                          onClick={() => onToggleType(item.type)}
                          className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[12px] transition ${
                            on
                              ? 'border-white/14 bg-white/6 text-[#f5f2eb]'
                              : 'border-white/5 bg-transparent text-[#7c89a0] opacity-55'
                          }`}
                        >
                          <span className={isSea ? 'text-[#5ce1e6]' : 'text-[#e4b363]'}>{item.glyph}</span>
                          <span>{item.label}</span>
                          <span className="ml-auto font-mono text-[10.5px] text-[#7c89a0]">
                            {typeCounts[item.type]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={onToggleVideoOnly}
                    className={`mt-1.5 flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-1.5 text-[12px] transition ${
                      videoOnly
                        ? isSea
                          ? 'border-[#5ce1e6]/40 bg-[#5ce1e6]/14 text-[#bff6fa]'
                          : 'border-[#e4b363]/40 bg-[#e4b363]/14 text-[#f6dfb2]'
                        : 'border-white/8 bg-white/3 text-[#b9c3d4]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Play className="h-3 w-3 fill-current" />
                      <span>仅看含官方视频 ({videoNodeCount})</span>
                    </span>
                    <span className="text-[10.5px]">{videoOnly ? '开' : '关'}</span>
                  </button>
                </div>

                <div className="border-t border-white/8 pt-2.5">
                  <div className="mb-1.5 text-[11px] text-[#7c89a0]">全部主义索引</div>
                  <div className="space-y-1">
                    {allIsms.map((item) => {
                      const current = item.id === ism.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            navigate(
                              item.status === 'ready'
                                ? `/${item.world}/${item.id}/graph`
                                : `/${item.world}/${item.id}`,
                            )
                          }
                          className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-[12px] transition ${
                            current
                              ? isSea
                                ? 'bg-[#5ce1e6]/14 text-[#bff6fa]'
                                : 'bg-[#e4b363]/14 text-[#f8e5ba]'
                              : 'text-[#7c89a0] hover:bg-white/5 hover:text-[#b9c3d4]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            {item.world === 'sky' ? (
                              <Sparkles className="h-3 w-3 text-[#e4b363]" />
                            ) : (
                              <Waves className="h-3 w-3 text-[#5ce1e6]" />
                            )}
                            <span>{item.title}</span>
                          </span>
                          <span className="text-[10.5px]">
                            {item.status === 'ready' ? `${item.nodeCount} 节点` : '筹备'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {panelTab === 'favorites' && (
              <div className="space-y-1.5">
                {favNodes.length === 0 ? (
                  <p className="py-6 text-center text-[12px] text-[#7c89a0]">
                    点击卡片右上角 ★ 即可收藏节点。
                  </p>
                ) : (
                  favNodes.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => onSelectNode(n)}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-lg border border-white/8 bg-white/4 px-2.5 py-2 text-left text-[12.5px] text-[#f5f2eb] ${
                        isSea ? 'hover:border-[#5ce1e6]/35' : 'hover:border-[#e4b363]/35'
                      }`}
                    >
                      <span className="truncate">{n.title}</span>
                      <Star
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isSea ? 'fill-[#5ce1e6] text-[#5ce1e6]' : 'fill-[#e4b363] text-[#e4b363]'
                        }`}
                      />
                    </button>
                  ))
                )}
              </div>
            )}

            {panelTab === 'notes' && (
              <div className="space-y-3">
                {groupedNotes.size === 0 ? (
                  <p className="py-6 text-center text-[12px] text-[#7c89a0]">
                    打开任意节点卡片写下随想，笔记将自动随节点归档于此。
                  </p>
                ) : (
                  Array.from(groupedNotes.entries()).map(([ismTitle, items]) => (
                    <div key={ismTitle}>
                      <div className={`mb-1 flex items-center gap-1 text-[11px] font-medium ${isSea ? 'text-[#5ce1e6]' : 'text-[#e4b363]'}`}>
                        <BookOpen className="h-3 w-3" />
                        <span>{ismTitle}</span>
                      </div>
                      <div className="space-y-1.5">
                        {items.map((note) => (
                          <button
                            key={note.nodeId}
                            type="button"
                            onClick={() => navigate(`/${note.world}/${note.ismId}/node/${note.slug}`)}
                            className={`w-full cursor-pointer rounded-lg border border-white/8 bg-white/4 p-2 text-left transition ${
                              isSea ? 'hover:border-[#5ce1e6]/40' : 'hover:border-[#e4b363]/40'
                            }`}
                          >
                            <div className="flex items-center justify-between text-[12px] font-medium text-[#f5f2eb]">
                              <span>{note.nodeTitle}</span>
                              <span className="text-[10px] text-[#7c89a0]">
                                {new Date(note.updatedAt).toLocaleTimeString('zh-CN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-2 text-[11.5px] text-[#b9c3d4]">{note.text}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Footer export & backup */}
          <div className="mt-2.5 border-t border-white/8 pt-2.5">
            {statusMsg && (
              <div className={`mb-1.5 text-center text-[13px] ${isSea ? 'text-[#5ce1e6]' : 'text-[#e4b363]'}`}>
                {statusMsg}
              </div>
            )}
            <div className="flex items-center gap-1.5 text-[13px]">
              <button
                type="button"
                onClick={handleExportMd}
                title="导出 Obsidian 双链 Markdown"
                className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border py-1.5 ${
                  isSea
                    ? 'border-[#5ce1e6]/35 bg-[#5ce1e6]/10 text-[#bff6fa] hover:bg-[#5ce1e6]/18'
                    : 'border-[#e4b363]/35 bg-[#e4b363]/10 text-[#f6dfb2] hover:bg-[#e4b363]/18'
                }`}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Obsidian</span>
              </button>
              <button
                type="button"
                onClick={handleExportAnki}
                title="导出 Anki CSV 记忆卡"
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[#b9c3d4] hover:text-white"
              >
                <span>Anki</span>
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                title="导出全量进度+收藏+笔记 JSON 备份"
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[#b9c3d4] hover:text-white"
              >
                <span>备份</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="导入 JSON 备份"
                aria-label="导入 JSON 备份"
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[#b9c3d4] hover:text-white"
              >
                <FileUp className="h-3.5 w-3.5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const res = importBackupJson(await file.text());
                  setStatusMsg(res.ok ? '已恢复本地备份' : res.error ?? '恢复失败');
                  setTimeout(() => setStatusMsg(null), 3000);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
        </div>
      )}
    </aside>
    </>
  );
}
