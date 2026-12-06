import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Crosshair, Minus, Plus, Search, Volume2, VolumeX } from 'lucide-react';
import type { IsmData, KnowledgeNode, Manifest, NodeType, WorldId } from '@starlight/schema';
import { ambientAudio } from '../audio/ambientAudio';
import { GraphSidebar } from '../components/GraphSidebar';
import { NeuralGraphCanvas } from '../components/NeuralGraphCanvas';
import { NodeCardDrawer } from '../components/NodeCardDrawer';
import { NodeTypeIcon } from '../components/art';
import { GraphPageSkeleton } from '../components/PageSkeletons';
import { triggerWorldSwitch } from '../components/TopHudBar';
import { WallpaperStage } from '../components/WallpaperStage';
import { CINEMA_ENTRIES } from '../data/cinemaData';
import { getCachedIsm, loadIsmCached } from '../data/provider';
import { useUserStore } from '../store/useUserStore';

interface GraphPageProps {
  world: WorldId;
  manifest: Manifest | null;
}

type GraphFilterTab = 'all' | NodeType | 'cinema';

const FILTER_ITEMS: { id: GraphFilterTab; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'concept', label: '概念' },
  { id: 'figure', label: '人物' },
  { id: 'book', label: '著作' },
  { id: 'article', label: '文献' },
  { id: 'cinema', label: '电影' },
];

export function GraphPage({ world, manifest }: GraphPageProps) {
  const { ismId = 'existentialism', slug } = useParams();
  const navigate = useNavigate();

  const [ism, setIsm] = useState<IsmData | null>(() => getCachedIsm(ismId));
  const [activeTypes, setActiveTypes] = useState<Set<NodeType>>(
    () => new Set(['concept', 'figure', 'book', 'article']),
  );
  const [cinemaOnly, setCinemaOnly] = useState(false);
  const [videoOnly, setVideoOnly] = useState(false);
  const [highlightPath, setHighlightPath] = useState(true);
  const [isMobileViewport, setIsMobileViewport] = useState(() => window.innerWidth < 768);
  const [compactViewport, setCompactViewport] = useState(() => window.innerWidth < 1440);
  const [zoom, setZoom] = useState(() => (window.innerWidth < 768 ? 0.92 : 1));
  const [resetCounter, setResetCounter] = useState(0);

  const visitedNodeIds = useUserStore((s) => s.visitedNodeIds);
  const markVisited = useUserStore((s) => s.markVisited);
  const setLastRead = useUserStore((s) => s.setLastRead);
  const ambientSoundEnabled = useUserStore((s) => s.ambientSoundEnabled);
  const toggleAmbientSound = useUserStore((s) => s.toggleAmbientSound);

  useEffect(() => {
    const onResize = () => {
      setCompactViewport(window.innerWidth < 1440);
      setIsMobileViewport(window.innerWidth < 768);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const cached = getCachedIsm(ismId);
    setIsm(cached);
    void loadIsmCached(ismId).then((data) => {
      if (cancelled) return;
      if (data.status !== 'ready') {
        navigate(`/${data.world}/${data.id}`, { replace: true });
        return;
      }
      ambientAudio.setContext(data.world, data.visual.depthLayer);
      setIsm(data);
    });
    return () => {
      cancelled = true;
    };
  }, [ismId, world, navigate]);

  const selectedNode = useMemo(() => {
    if (!ism || !slug) return null;
    return ism.nodes.find((n) => n.slug === slug || n.id === slug) ?? null;
  }, [ism, slug]);

  const cinemaNodeIds = useMemo(() => {
    const ids = new Set<string>();
    if (!ism) return ids;
    for (const n of ism.nodes) {
      if (n.relatedFilms && n.relatedFilms.length > 0) ids.add(n.id);
    }
    for (const entry of CINEMA_ENTRIES) {
      if (entry.ismId === ism.id) {
        for (const ln of entry.sceneCard.linkedNodeIds) {
          ids.add(ln.nodeId);
        }
      }
    }
    return ids;
  }, [ism]);

  // Opening a node card automatically lights up that star and records "Continue Reading"
  useEffect(() => {
    if (selectedNode && ism) {
      markVisited(selectedNode.id);
      setLastRead({
        path: `/${ism.world}/${ism.id}/node/${selectedNode.slug}`,
        title: selectedNode.title,
        ismId: ism.id,
        ismTitle: ism.title,
        world: ism.world,
      });
    }
  }, [selectedNode, ism, markVisited, setLastRead]);

  // Graph keyboard ergonomics: Esc closes drawer, +/- zooms, 0 resets camera
  useEffect(() => {
    if (!ism) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('[data-testid="search-modal-input"]')) return;
      const activeEl = document.activeElement as HTMLElement | null;
      const tag = activeEl?.tagName?.toLowerCase();
      const isEditing = tag === 'input' || tag === 'textarea' || Boolean(activeEl?.isContentEditable);

      if (e.key === 'Escape' && selectedNode) {
        e.preventDefault();
        navigate(`/${ism.world}/${ism.id}/graph`);
        return;
      }

      if (isEditing || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))));
      } else if (e.key === '-') {
        e.preventDefault();
        setZoom((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))));
      } else if (e.key === '0') {
        e.preventDefault();
        setZoom(1);
        setResetCounter((c) => c + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ism, selectedNode, navigate]);

  if (!ism) {
    return <GraphPageSkeleton world={world} />;
  }

  const handleToggleType = (t: NodeType) => {
    setCinemaOnly(false);
    setActiveTypes((prev) => {
      const next = new Set(prev);
      if (next.has(t)) {
        if (next.size > 1) next.delete(t);
      } else {
        next.add(t);
      }
      return next;
    });
  };

  const handleSelectNode = (node: KnowledgeNode) => {
    navigate(`/${ism.world}/${ism.id}/node/${node.slug}`);
  };

  const isSea = ism.world === 'sea';
  const leftInset = isMobileViewport ? 0 : 58;
  const rightInset = selectedNode && !isMobileViewport ? (compactViewport ? 412 : 472) : 0;
  const activeFilterTab: GraphFilterTab = cinemaOnly
    ? 'cinema'
    : activeTypes.size === 1
      ? Array.from(activeTypes)[0]
      : 'all';

  const handleFilterTabChange = (tab: GraphFilterTab) => {
    if (tab === 'cinema') {
      setCinemaOnly(true);
      setActiveTypes(new Set(['concept', 'figure', 'book', 'article']));
    } else if (tab === 'all') {
      setCinemaOnly(false);
      setActiveTypes(new Set(['concept', 'figure', 'book', 'article']));
    } else {
      setCinemaOnly(false);
      setActiveTypes(new Set([tab]));
    }
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[var(--bg-canvas)]">
      <WallpaperStage visual={ism.visual} ismId={ism.id} dimmed />

      <div className="relative z-10 h-full w-full">
        <NeuralGraphCanvas
          world={ism.world}
          centerId={`ism:${ism.id}`}
          centerLabel={ism.title}
          nodes={ism.nodes}
          edges={ism.edges}
          readingPath={ism.readingPath}
          crossWorldLinks={ism.crossWorldLinks}
          visitedNodeIds={visitedNodeIds}
          selectedNodeId={selectedNode?.id ?? null}
          activeTypes={activeTypes}
          cinemaOnly={cinemaOnly}
          cinemaNodeIds={cinemaNodeIds}
          videoOnly={videoOnly}
          highlightPath={highlightPath}
          leftInsetPx={leftInset}
          rightInsetPx={rightInset}
          zoomMultiplier={zoom}
          resetCounter={resetCounter}
          onZoomChange={setZoom}
          onSelectNode={handleSelectNode}
          onCrossWorldClick={(link) => {
            const targetIsm = manifest?.isms.find((m) => m.id === link.targetIsmId);
            const targetSlug = link.targetNodeId.split(':').pop();
            const dest =
              targetIsm?.status === 'ready' && targetSlug
                ? `/${link.targetWorld}/${link.targetIsmId}/node/${targetSlug}`
                : `/${link.targetWorld}/${link.targetIsmId}`;
            triggerWorldSwitch(link.targetWorld, navigate, dest);
          }}
          onClearSelection={() => {
            if (selectedNode) navigate(`/${ism.world}/${ism.id}/graph`);
          }}
        />
      </div>

      {/* Screen-Reader Accessible Hidden Node List (Project Book §4.3) */}
      <nav aria-label={`${ism.title}全部节点无障碍列表`} className="sr-only">
        <ul>
          {ism.nodes.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => handleSelectNode(n)}
              >
                {n.title}（{n.type === 'concept' ? '概念' : n.type === 'figure' ? '人物' : n.type === 'book' ? '著作' : '文献'}）：{n.definition}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {/* Left Hover Rail (never pinned / never squeezes canvas) */}
      <GraphSidebar
        ism={ism}
        allIsms={manifest?.isms ?? []}
        selectedNodeId={selectedNode?.id ?? null}
        activeTypes={activeTypes}
        videoOnly={videoOnly}
        highlightPath={highlightPath}
        onToggleType={handleToggleType}
        onToggleVideoOnly={() => setVideoOnly((v) => !v)}
        onTogglePath={() => setHighlightPath((p) => !p)}
        onSelectNode={handleSelectNode}
        onOpenSearch={() => window.dispatchEvent(new CustomEvent('starlight:open-search'))}
      />

      {/* Minimal Top-Left Breadcrumb & Ism Label (Project Book §5.2) */}
      <nav
        aria-label="当前位置"
        className="fixed left-14 top-4 z-20 flex items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-1.5 text-[14px] backdrop-blur-md md:left-[72px]"
      >
        <button
          type="button"
          onClick={() => navigate('/')}
          className="cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          {isSea ? '深海' : '星空'}
        </button>
        <span aria-hidden="true" className="text-[var(--text-muted)]">›</span>
        <button
          type="button"
          onClick={() => navigate(`/${ism.world}/${ism.id}`)}
          className="font-serif-display cursor-pointer font-semibold text-[var(--text-primary)] hover:text-[var(--accent-gold-light)]"
        >
          {ism.title}
        </button>
        {selectedNode && (
          <>
            <span aria-hidden="true" className="text-[var(--text-muted)]">›</span>
            <span className="max-w-[180px] truncate text-[var(--accent-gold-light)]">
              {selectedNode.title}
            </span>
          </>
        )}
      </nav>

      {/* Top-Right Stellar Magnitude Legend (ALWAYS visible even when drawer is open — Project Book §4.2) */}
      <div
        data-testid="graph-magnitude-legend"
        className="pointer-events-none fixed top-4 z-20 hidden flex-col gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-2.5 text-left text-[14px] text-[var(--text-secondary)] backdrop-blur-md transition-[right] duration-300 lg:flex"
        style={{ right: rightInset + 20 }}
      >
        <div className="flex items-center gap-2">
          <NodeTypeIcon type="concept" className="h-4 w-4 text-[var(--accent-gold)]" />
          <span>一等星 · 概念</span>
        </div>
        <div className="flex items-center gap-2">
          <NodeTypeIcon type="figure" className="h-4 w-4 text-[var(--gold-bright)]" />
          <span>二等星 · 人物</span>
        </div>
        <div className="flex items-center gap-2">
          <NodeTypeIcon type="book" className="h-4 w-4 text-[var(--accent-gold-light)]" />
          <span>三等星 · 著作</span>
        </div>
        <div className="flex items-center gap-2">
          <NodeTypeIcon type="article" className="h-4 w-4 text-[var(--text-muted)]" />
          <span>四等星 · 文献</span>
        </div>
      </div>

      {/* Mobile top-right Search shortcut */}
      <button
        type="button"
        onClick={() => window.dispatchEvent(new CustomEvent('starlight:open-search'))}
        aria-label="打开全站搜索"
        className="fixed right-3 top-3.5 z-20 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] backdrop-blur-md md:hidden"
      >
        <Search className="h-4 w-4" strokeWidth={1.5} />
      </button>

      {/* Single Centered Bottom Floating Observatory Instrument Bar */}
      <div
        className="pointer-events-none fixed bottom-4 z-20 flex justify-center px-3 transition-[left,right] duration-300"
        style={{
          left: leftInset,
          right: rightInset,
        }}
      >
        <div
          data-testid="graph-instrument-bar"
          className="pointer-events-auto inline-flex h-10 max-w-full items-center gap-1 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--bg-panel-solid)]/92 px-2 text-[14px] text-[var(--text-secondary)] shadow-2xl backdrop-blur-xl"
        >
          {/* Stellar Magnitude Type Filters */}
          <div role="tablist" aria-label="节点类型筛选" className="flex items-center gap-0.5">
            {FILTER_ITEMS.map((item) => {
              const active = activeFilterTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleFilterTabChange(item.id)}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-tag)] px-3 text-[14px] transition ${
                    active
                      ? 'bg-[var(--accent-gold)] font-medium text-[var(--text-on-accent)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {item.id !== 'all' && item.id !== 'cinema' && (
                    <NodeTypeIcon type={item.id} className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <span className="mx-1 hidden h-4 w-px bg-[var(--border-subtle)] sm:inline-block" />

          {/* Zoom & Reset Controls */}
          <div className="hidden items-center gap-0.5 sm:flex">
            <button
              type="button"
              aria-label="缩小画布"
              onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))))}
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-[var(--radius-tag)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <Minus className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <span
              data-testid="graph-zoom-pct"
              className="num min-w-[48px] text-center text-[14px] text-[var(--text-primary)]"
            >
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              aria-label="放大画布"
              onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-[var(--radius-tag)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <Plus className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              aria-label="居中重置视野"
              title="居中重置（0）"
              onClick={() => {
                setZoom(1);
                setResetCounter((c) => c + 1);
              }}
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-[var(--radius-tag)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <Crosshair className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>

          <span className="mx-1 hidden h-4 w-px bg-[var(--border-subtle)] sm:inline-block" />

          {/* Sound Toggle */}
          <button
            type="button"
            data-testid="graph-sound-toggle-btn"
            aria-label={ambientSoundEnabled ? '静音氛围声' : '开启氛围声'}
            title={ambientSoundEnabled ? '静音氛围声' : '开启氛围声'}
            onClick={() => {
              const next = !ambientSoundEnabled;
              toggleAmbientSound();
              ambientAudio.setEnabled(next);
            }}
            className={`grid h-8 w-8 cursor-pointer place-items-center rounded-[var(--radius-tag)] transition hover:bg-[var(--bg-hover)] ${
              ambientSoundEnabled
                ? 'text-[var(--accent-gold)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {ambientSoundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            ) : (
              <VolumeX className="h-3.5 w-3.5" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      {/* Flush Right Card Drawer (Desktop) / 3-Tier Bottom Sheet (Mobile) */}
      <NodeCardDrawer
        ism={ism}
        node={selectedNode}
        compact={compactViewport}
        onClose={() => navigate(`/${ism.world}/${ism.id}/graph`)}
        onNavigateNode={handleSelectNode}
      />
    </main>
  );
}
