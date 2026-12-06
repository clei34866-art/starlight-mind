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
  Play,
  Route,
  Search,
  Star,
  X,
} from 'lucide-react';
import type { IsmData, KnowledgeNode, ManifestIsmSummary, NodeType } from '@starlight/schema';
import { useUserStore } from '../store/useUserStore';
import { getEmblemUrl } from '../utils/artPack';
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
  { type: 'concept', label: '概念', glyph: '●' },
  { type: 'figure', label: '人物', glyph: '○' },
  { type: 'book', label: '著作', glyph: '◆' },
  { type: 'article', label: '文献', glyph: '·' },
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

  const visitedNodeIds = useUserStore((s) => s.visitedNodeIds);
  const favorites = useUserStore((s) => s.favorites);
  const notes = useUserStore((s) => s.notes);
  const exportBackupJson = useUserStore((s) => s.exportBackupJson);
  const importBackupJson = useUserStore((s) => s.importBackupJson);

  const expanded = hovered || mobileOpen;
  const litCount = ism.nodes.filter((n) => Boolean(visitedNodeIds[n.id])).length;
  const totalCount = ism.nodes.length || 1;
  const pct = Math.round((litCount / totalCount) * 100);
  const currentEmblem = getEmblemUrl(ism.id, 24);

  const typeCounts = ism.nodes.reduce<Record<NodeType, number>>(
    (acc, n) => {
      acc[n.type] += 1;
      return acc;
    },
    { concept: 0, figure: 0, book: 0, article: 0 },
  );
  const videoNodeCount = ism.nodes.filter((n) => n.videos.length > 0).length;

  const nodeById = new Map(ism.nodes.map((n) => [n.id, n]));
  const favNodes = favorites
    .map((id) => nodeById.get(id))
    .filter((n): n is KnowledgeNode => Boolean(n));

  const groupedNotes = Object.values(notes).reduce<Map<string, (typeof notes)[string][]>>(
    (map, note) => {
      const arr = map.get(note.ismTitle) ?? [];
      arr.push(note);
      arr.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      map.set(note.ismTitle, arr);
      return map;
    },
    new Map(),
  );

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
    triggerFileDownload(
      'starlight-mind-backup.json',
      exportBackupJson(),
      'application/json;charset=utf-8',
    );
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
          className="fixed left-3 top-4 z-30 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--bg-panel-solid)]/92 text-[var(--text-primary)] shadow-lg backdrop-blur-xl md:hidden"
        >
          <Menu className="h-4 w-4" strokeWidth={1.5} />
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
        aria-label="星图侧边导航与筛选"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className={`fixed bottom-3 left-3 top-3 z-30 flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--accent-gold-border)] bg-[var(--bg-panel-solid)]/95 shadow-2xl backdrop-blur-md transition-[width] duration-300 ease-[var(--ease-standard)] ${
          mobileOpen ? 'flex' : 'hidden md:flex'
        }`}
        style={{ width: expanded ? 292 : 48 }}
      >
        {!expanded ? (
          /* Collapsed 48px Hover Rail */
          <div className="flex h-full flex-col items-center py-3.5">
            <button
              type="button"
              onClick={() => navigate(`/${ism.world}/${ism.id}`)}
              title="返回主义页"
              aria-label="返回主义页"
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-[var(--radius-control)] text-[var(--text-muted)] hover:bg-[var(--gold-veil)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <div className="my-2.5 h-px w-5 bg-[var(--border-subtle)]" />
            <div className="flex flex-col items-center gap-2.5 text-[var(--text-muted)]">
              <div className="grid h-8 w-8 place-items-center rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)]">
                {currentEmblem && (
                  <img src={currentEmblem} alt="" aria-hidden="true" className="h-5 w-5" />
                )}
              </div>
              <Search className="h-4 w-4" strokeWidth={1.5} />
              <Route className="h-4 w-4" strokeWidth={1.5} />
              <Filter className="h-4 w-4" strokeWidth={1.5} />
              <Star className="h-4 w-4" strokeWidth={1.5} />
              <NotebookPen className="h-4 w-4" strokeWidth={1.5} />
            </div>

            <div className="mt-auto flex flex-col items-center gap-2">
              <div
                className="grid h-8 w-8 place-items-center rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--bg-canvas)] text-[14px]"
                title={`已点亮 ${litCount}/${totalCount} 颗星`}
              >
                <span className="num text-[14px] text-[var(--accent-gold-light)]">{litCount}</span>
              </div>
              <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
            </div>
          </div>
        ) : (
          /* Expanded 292px Folio Panel */
          <div className="flex h-full w-[292px] flex-col p-4">
            {/* Header actions */}
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5 text-[14px]">
              <button
                type="button"
                onClick={() => navigate(`/${ism.world}/${ism.id}`)}
                className="inline-flex cursor-pointer items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                <span>返回主义页</span>
              </button>
              <button
                type="button"
                aria-label="关闭侧栏"
                onClick={() => setMobileOpen(false)}
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-[var(--radius-control)] border border-[var(--border-subtle)] text-[var(--text-secondary)] md:hidden"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            {/* Ism Progress Header */}
            <div className="border-b border-[var(--border-subtle)] py-3">
              <div className="flex items-center gap-2 text-[14px] text-[var(--accent-gold-light)]">
                {currentEmblem && (
                  <img src={currentEmblem} alt="" aria-hidden="true" className="h-5 w-5" />
                )}
                <span>{ism.world === 'sky' ? '哲学星空' : '心理学深海'}</span>
              </div>
              <h2 className="font-serif-display mt-1 text-[24px] font-bold text-[var(--text-primary)]">
                {ism.title}
              </h2>
              <div className="mt-2 flex items-center justify-between text-[14px] text-[var(--text-secondary)]">
                <span>
                  已点亮 <span className="num">{litCount} / {ism.nodes.length}</span>
                </span>
                <span className="num text-[var(--accent-gold-light)]">{pct}%</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-[var(--radius-tag)] bg-[var(--border-subtle)]">
                <div
                  className="h-full bg-[var(--accent-gold)] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            {/* Search trigger */}
            <button
              type="button"
              onClick={onOpenSearch}
              className="mt-3 flex w-full cursor-pointer items-center justify-between rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-folio)] px-3 py-2 text-[14px] text-[var(--text-secondary)] hover:border-[var(--accent-gold-border)] hover:text-[var(--text-primary)]"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.5} />
                <span>搜跨主义节点…</span>
              </span>
              <kbd className="num text-[14px] text-[var(--text-muted)]">⌘K</kbd>
            </button>

            {/* Sub-tabs */}
            <div className="mt-3 grid grid-cols-3 gap-1 rounded-[var(--radius-control)] border border-[var(--border-subtle)] p-1 text-[14px]">
              {(
                [
                  ['explore', '索引'],
                  ['favorites', `收藏 ${favorites.length}`],
                  ['notes', `笔记 ${Object.keys(notes).length}`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPanelTab(key)}
                  className={`cursor-pointer rounded-[var(--radius-tag)] py-1.5 font-medium transition ${
                    panelTab === key
                      ? 'bg-[var(--accent-gold)] text-[var(--text-on-accent)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Scrollable Body */}
            <div className="thin-scroll mt-3 flex-1 space-y-4 overflow-y-auto pr-0.5">
              {panelTab === 'explore' && (
                <>
                  {ism.readingPath && (
                    <div>
                      <div className="mb-2 flex items-center justify-between text-[14px] text-[var(--text-muted)]">
                        <span>{ism.readingPath.title}</span>
                        <button
                          type="button"
                          onClick={onTogglePath}
                          className={`cursor-pointer ${
                            highlightPath ? 'text-[var(--accent-gold-light)]' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {highlightPath ? '路径：开' : '路径：关'}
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
                              className={`flex w-full cursor-pointer items-center gap-2 rounded-[var(--radius-control)] px-2.5 py-2 text-left text-[14px] transition ${
                                active
                                  ? 'border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] text-[var(--text-primary)]'
                                  : done
                                    ? 'bg-[var(--gold-veil)]/40 text-[var(--text-primary)] hover:bg-[var(--gold-veil)]'
                                    : 'text-[var(--text-secondary)] hover:bg-[var(--gold-veil)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              <span className="num w-5 shrink-0 text-[14px] text-[var(--accent-gold-light)]">
                                {idx + 1}
                              </span>
                              <span className="truncate">{node.title}</span>
                              {done && (
                                <span className="ml-auto text-[var(--accent-gold)]" aria-hidden="true">
                                  ★
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="border-t border-[var(--border-subtle)] pt-3">
                    <div className="mb-2 flex items-center justify-between text-[14px] text-[var(--text-muted)]">
                      <span>类型筛选</span>
                      <span className="num">共 {ism.nodes.length}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {NODE_TYPE_META.map((item) => {
                        const on = activeTypes.has(item.type);
                        return (
                          <button
                            key={item.type}
                            type="button"
                            onClick={() => onToggleType(item.type)}
                            className={`flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border px-2.5 py-1.5 text-[14px] transition ${
                              on
                                ? 'border-[var(--accent-gold-border)] bg-[var(--gold-veil)] text-[var(--text-primary)]'
                                : 'border-[var(--border-subtle)] bg-transparent text-[var(--text-muted)]'
                            }`}
                          >
                            <span className="text-[var(--accent-gold)]" aria-hidden="true">
                              {item.glyph}
                            </span>
                            <span>{item.label}</span>
                            <span className="num ml-auto text-[14px] text-[var(--text-muted)]">
                              {typeCounts[item.type]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={onToggleVideoOnly}
                      className={`mt-2 flex w-full cursor-pointer items-center justify-between rounded-[var(--radius-control)] border px-3 py-2 text-[14px] transition ${
                        videoOnly
                          ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] text-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Play className="h-3.5 w-3.5 text-[var(--accent-gold)]" strokeWidth={1.5} />
                        <span>含官方视频 ({videoNodeCount})</span>
                      </span>
                      <span>{videoOnly ? '开' : '关'}</span>
                    </button>
                  </div>

                  <div className="border-t border-[var(--border-subtle)] pt-3">
                    <div className="mb-2 text-[14px] text-[var(--text-muted)]">切换主义星图</div>
                    <div className="space-y-1">
                      {allIsms.map((item) => {
                        const current = item.id === ism.id;
                        const emb = getEmblemUrl(item.id, 20);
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
                            className={`flex w-full cursor-pointer items-center justify-between rounded-[var(--radius-control)] px-2.5 py-2 text-[14px] transition ${
                              current
                                ? 'bg-[var(--gold-veil)] font-medium text-[var(--accent-gold-light)]'
                                : 'text-[var(--text-secondary)] hover:bg-[var(--gold-veil)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2">
                              {emb && (
                                <img src={emb} alt="" aria-hidden="true" className="h-4 w-4" />
                              )}
                              <span>{item.title}</span>
                            </span>
                            <span className="num text-[14px] text-[var(--text-muted)]">
                              {item.nodeCount}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {panelTab === 'favorites' && (
                <div className="space-y-2">
                  {favNodes.length === 0 ? (
                    <p className="py-6 text-center text-[14px] text-[var(--text-muted)]">
                      打开节点卡片后按 F 即可收藏。
                    </p>
                  ) : (
                    favNodes.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => onSelectNode(n)}
                        className="flex w-full cursor-pointer items-center justify-between rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-folio)] px-3 py-2 text-left text-[14px] text-[var(--text-primary)] hover:border-[var(--accent-gold-border)]"
                      >
                        <span className="truncate">{n.title}</span>
                        <Star className="h-4 w-4 shrink-0 fill-[var(--accent-gold)] text-[var(--accent-gold)]" />
                      </button>
                    ))
                  )}
                </div>
              )}

              {panelTab === 'notes' && (
                <div className="space-y-3">
                  {groupedNotes.size === 0 ? (
                    <p className="py-6 text-center text-[14px] text-[var(--text-muted)]">
                      打开节点卡片写下随想，笔记会自动归档于此。
                    </p>
                  ) : (
                    Array.from(groupedNotes.entries()).map(([ismTitle, items]) => (
                      <div key={ismTitle}>
                        <div className="mb-1.5 flex items-center gap-1.5 text-[14px] font-medium text-[var(--accent-gold-light)]">
                          <BookOpen className="h-4 w-4" strokeWidth={1.5} />
                          <span>{ismTitle}</span>
                        </div>
                        <div className="space-y-1.5">
                          {items.map((note) => (
                            <button
                              key={note.nodeId}
                              type="button"
                              onClick={() =>
                                navigate(`/${note.world}/${note.ismId}/node/${note.slug}`)
                              }
                              className="w-full cursor-pointer rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-folio)] p-2.5 text-left transition hover:border-[var(--accent-gold-border)]"
                            >
                              <div className="flex items-center justify-between text-[14px] font-medium text-[var(--text-primary)]">
                                <span className="truncate">{note.nodeTitle}</span>
                              </div>
                              <p className="mt-1 line-clamp-2 text-[14px] text-[var(--text-secondary)]">
                                {note.text}
                              </p>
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
            <div className="mt-3 border-t border-[var(--border-subtle)] pt-3">
              {statusMsg && (
                <div className="mb-2 text-center text-[14px] text-[var(--accent-gold-light)]">
                  {statusMsg}
                </div>
              )}
              <div className="flex items-center gap-1.5 text-[14px]">
                <button
                  type="button"
                  onClick={handleExportMd}
                  title="导出 Obsidian 双链 Markdown"
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] py-1.5 text-[var(--accent-gold-light)] hover:border-[var(--accent-gold)]"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>笔记</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportAnki}
                  title="导出 Anki CSV 记忆卡"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-control)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <span>Anki</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  title="导出全量进度+收藏+笔记 JSON 备份"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-control)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <span>备份</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="导入 JSON 备份"
                  aria-label="导入 JSON 备份"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-control)] border border-[var(--border-subtle)] px-2 py-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <FileUp className="h-4 w-4" strokeWidth={1.5} />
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
