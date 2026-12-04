import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Crosshair, Minus, Plus, Search, Volume2, VolumeX } from 'lucide-react';
import type { IsmData, KnowledgeNode, Manifest, NodeType, WorldId } from '@starlight/schema';
import { ambientAudio } from '../audio/ambientAudio';
import { GraphSidebar } from '../components/GraphSidebar';
import { NeuralGraphCanvas } from '../components/NeuralGraphCanvas';
import { NodeCardDrawer } from '../components/NodeCardDrawer';
import { GraphPageSkeleton } from '../components/PageSkeletons';
import { triggerWorldSwitch } from '../components/TopHudBar';
import { WallpaperStage } from '../components/WallpaperStage';
import { getCachedIsm, loadIsmCached } from '../data/provider';
import { useUserStore } from '../store/useUserStore';

interface GraphPageProps {
  world: WorldId;
  manifest: Manifest | null;
}

const FILTER_ITEMS: { id: 'all' | NodeType; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'concept', label: '概念' },
  { id: 'figure', label: '人物' },
  { id: 'book', label: '著作' },
  { id: 'article', label: '文献' },
];

export function GraphPage({ world, manifest }: GraphPageProps) {
  const { ismId = 'existentialism', slug } = useParams();
  const navigate = useNavigate();

  const [ism, setIsm] = useState<IsmData | null>(() => getCachedIsm(ismId));
  const [activeTypes, setActiveTypes] = useState<Set<NodeType>>(
    () => new Set(['concept', 'figure', 'book', 'article']),
  );
  const [videoOnly, setVideoOnly] = useState(false);
  const [highlightPath, setHighlightPath] = useState(true);
  const [isMobileViewport, setIsMobileViewport] = useState(() => window.innerWidth < 768);
  const [compactViewport, setCompactViewport] = useState(() => window.innerWidth < 1440);
  const [zoom, setZoom] = useState(() => (window.innerWidth < 768 ? 0.92 : 1));
  const [resetCounter, setResetCounter] = useState(0);

  const visitedNodeIds = useUserStore((s) => s.visitedNodeIds);
  const markVisited = useUserStore((s) => s.markVisited);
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

  // Opening a node card automatically lights up that star in local progress
  useEffect(() => {
    if (selectedNode) {
      markVisited(selectedNode.id);
    }
  }, [selectedNode, markVisited]);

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
  const activeFilterTab: 'all' | NodeType =
    activeTypes.size === 1 ? Array.from(activeTypes)[0] : 'all';

  const handleFilterTabChange = (tab: 'all' | NodeType) => {
    if (tab === 'all') {
      setActiveTypes(new Set(['concept', 'figure', 'book', 'article']));
    } else {
      setActiveTypes(new Set([tab]));
    }
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[var(--bg-canvas)]">
      <WallpaperStage visual={ism.visual} dimmed />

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

      {/* Minimal Top-Left World / Ism Typography Label */}
      <div className="pointer-events-none fixed left-14 top-4 z-20 flex items-center gap-2.5 md:left-[76px]">
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            isSea ? 'bg-[var(--accent-sea)] glow-sea-star' : 'bg-[var(--star)] glow-star'
          }`}
        />
        <span className="font-serif-display text-[15px] font-semibold tracking-wider text-[var(--text-primary)]">
          {ism.title}
        </span>
        <span className="label-mono hidden text-[var(--text-muted)] sm:inline">
          · {isSea ? 'PSYCHOLOGY SEA' : 'PHILOSOPHY SKY'}
        </span>
      </div>

      {/* Minimal Top-Right Stellar Magnitude Key (hides when drawer is open) */}
      {!selectedNode && (
        <div className="label-mono pointer-events-none fixed right-6 top-5 z-20 hidden flex-col gap-1.5 text-right text-[10px] text-[var(--text-muted)] lg:flex">
          <div>
            <span className={isSea ? 'text-[var(--accent-sea)]' : 'text-[var(--star)]'}>●</span>{' '}
            一等星 · 概念
          </div>
          <div>
            <span className="text-[#f3ead8]">●</span> 二等星 · 人物
          </div>
          <div>
            <span className="text-[#cfc8b8]/65">◆</span> 三等星 · 著作
          </div>
          <div>
            <span className="text-[#cfc8b8]/45">·</span> 四等星 · 文献（悬停 / 放大显字）
          </div>
        </div>
      )}

      {/* Mobile top-right Search shortcut */}
      <button
        type="button"
        onClick={() => window.dispatchEvent(new CustomEvent('starlight:open-search'))}
        aria-label="打开全站搜索"
        className="fixed right-3 top-3.5 z-20 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/82 text-[var(--text-secondary)] backdrop-blur-md md:hidden"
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
          className="pointer-events-auto inline-flex h-9 max-w-full items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/86 px-2 text-[12px] text-[var(--text-secondary)] shadow-2xl backdrop-blur-xl"
        >
          {/* Stellar Magnitude Type Filters */}
          <div role="tablist" aria-label="星等筛选" className="flex items-center gap-0.5">
            {FILTER_ITEMS.map((item) => {
              const active = activeFilterTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleFilterTabChange(item.id)}
                  className={`h-7 cursor-pointer whitespace-nowrap rounded-full px-2.5 text-[12px] transition ${
                    active
                      ? isSea
                        ? 'bg-[var(--accent-sea)] font-medium text-[#020d14]'
                        : 'bg-[var(--star)] font-medium text-[var(--text-on-accent)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <span className="mx-1 hidden h-3.5 w-px bg-[var(--border-subtle)] sm:inline-block" />

          {/* Zoom & Reset Controls */}
          <div className="hidden items-center gap-0.5 sm:flex">
            <button
              type="button"
              aria-label="缩小画布"
              onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))))}
              className="grid h-7 w-7 cursor-pointer place-items-center rounded-full hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <Minus className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
            <span
              data-testid="graph-zoom-pct"
              className="num min-w-[40px] text-center text-[11px] text-[var(--text-primary)]"
            >
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              aria-label="放大画布"
              onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
              className="grid h-7 w-7 cursor-pointer place-items-center rounded-full hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              aria-label="居中重置视野"
              title="居中重置（0）"
              onClick={() => {
                setZoom(1);
                setResetCounter((c) => c + 1);
              }}
              className="grid h-7 w-7 cursor-pointer place-items-center rounded-full hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <Crosshair className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </div>

          <span className="mx-1 hidden h-3.5 w-px bg-[var(--border-subtle)] sm:inline-block" />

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
            className={`grid h-7 w-7 cursor-pointer place-items-center rounded-full transition hover:bg-[var(--bg-hover)] ${
              ambientSoundEnabled
                ? isSea
                  ? 'text-[var(--accent-sea)]'
                  : 'text-[var(--star)]'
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
