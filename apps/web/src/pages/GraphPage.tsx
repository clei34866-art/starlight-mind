import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Crosshair, Minus, Plus, Search, Volume2, VolumeX } from 'lucide-react';
import type { IsmData, KnowledgeNode, Manifest, NodeType, WorldId } from '@starlight/schema';
import { ambientAudio } from '../audio/ambientAudio';
import { GraphSidebar } from '../components/GraphSidebar';
import { NeuralGraphCanvas } from '../components/NeuralGraphCanvas';
import { NodeCardDrawer } from '../components/NodeCardDrawer';
import { GraphPageSkeleton } from '../components/PageSkeletons';
import { WallpaperStage } from '../components/WallpaperStage';
import { getCachedIsm, loadIsmCached } from '../data/provider';
import { useUserStore } from '../store/useUserStore';
import { Tabs } from '../ui';

interface GraphPageProps {
  world: WorldId;
  manifest: Manifest | null;
}

export function GraphPage({ world, manifest }: GraphPageProps) {
  const { ismId = 'existentialism', slug } = useParams();
  const navigate = useNavigate();

  const [ism, setIsm] = useState<IsmData | null>(() => getCachedIsm(ismId));
  const [activeTypes, setActiveTypes] = useState<Set<NodeType>>(
    () => new Set(['concept', 'figure', 'book', 'article']),
  );
  const [videoOnly, setVideoOnly] = useState(false);
  const [highlightPath, setHighlightPath] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [resetCounter, setResetCounter] = useState(0);
  const [compactViewport, setCompactViewport] = useState(() => window.innerWidth < 1440);
  const [isMobileViewport, setIsMobileViewport] = useState(() => window.innerWidth < 768);

  const visitedNodeIds = useUserStore((s) => s.visitedNodeIds);
  const markVisited = useUserStore((s) => s.markVisited);
  const ambientSoundEnabled = useUserStore((s) => s.ambientSoundEnabled);
  const toggleAmbientSound = useUserStore((s) => s.toggleAmbientSound);
  const sidebarPinned = useUserStore((s) => s.sidebarPinned);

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

  // Graph keyboard ergonomics: Esc closes card drawer, +/= zoom in, - zoom out, 0 resets camera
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
  const rightInset = selectedNode && !isMobileViewport ? (compactViewport ? 416 : 496) : 0;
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
    <main className="relative h-screen w-screen overflow-hidden bg-[#040710]">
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
          leftInsetPx={isMobileViewport ? 0 : sidebarPinned ? 292 : 58}
          rightInsetPx={rightInset}
          zoomMultiplier={zoom}
          resetCounter={resetCounter}
          onZoomChange={setZoom}
          onSelectNode={handleSelectNode}
          onCrossWorldClick={(link) => {
            const targetIsm = manifest?.isms.find((m) => m.id === link.targetIsmId);
            const targetSlug = link.targetNodeId.split(':').pop();
            if (targetIsm?.status === 'ready' && targetSlug) {
              navigate(`/${link.targetWorld}/${link.targetIsmId}/node/${targetSlug}`);
            } else {
              navigate(`/${link.targetWorld}/${link.targetIsmId}`);
            }
          }}
          onClearSelection={() => {
            if (selectedNode) navigate(`/${ism.world}/${ism.id}/graph`);
          }}
        />
      </div>

      {/* Left Sidebar (Desktop rail + mobile drawer button) */}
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

      {/* Top HUD Filter & Actions */}
      <div
        className="pointer-events-none fixed left-14 right-3 top-4 z-20 flex flex-wrap items-center justify-between gap-2 transition-[left,right] duration-300"
        style={
          !isMobileViewport
            ? {
                left: sidebarPinned ? 298 : 74,
                right: selectedNode ? rightInset + 18 : 20,
              }
            : undefined
        }
      >
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <div
            className={`inline-flex h-9 items-center gap-2 rounded-full border bg-[#080c16]/82 px-3.5 text-[13px] backdrop-blur-md ${
              isSea
                ? 'border-[#5ce1e6]/40 text-[#bff6fa]'
                : 'border-[#e4b363]/40 text-[#f6dfb2]'
            }`}
          >
            <span>{isSea ? '深海' : '星空'} · {ism.title}</span>
          </div>

          <div className="hidden lg:block">
            <Tabs<'all' | NodeType>
              world={ism.world}
              value={activeFilterTab}
              onChange={handleFilterTabChange}
              items={[
                { id: 'all', label: '全部', count: ism.nodes.length },
                { id: 'concept', label: '概念' },
                { id: 'figure', label: '人物' },
                { id: 'book', label: '著作' },
                { id: 'article', label: '文献' },
              ]}
            />
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('starlight:open-search'))}
            aria-label="打开全站搜索"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-[#080c16]/82 px-3 text-[13px] text-[#dce3ef] backdrop-blur-md hover:text-white md:hidden"
          >
            <Search className="h-3.5 w-3.5" />
            <span>搜索</span>
          </button>

          <button
            type="button"
            data-testid="graph-sound-toggle-btn"
            onClick={() => {
              const next = !ambientSoundEnabled;
              toggleAmbientSound();
              ambientAudio.setEnabled(next);
            }}
            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border bg-[#080c16]/82 px-3 text-[13px] backdrop-blur-md transition ${
              ambientSoundEnabled
                ? isSea
                  ? 'border-[#5ce1e6]/45 text-[#bff6fa]'
                  : 'border-[#e4b363]/45 text-[#f6dfb2]'
                : 'border-white/12 text-[#b9c3d4] hover:text-white'
            }`}
          >
            {ambientSoundEnabled ? (
              <Volume2 className={`h-3.5 w-3.5 ${isSea ? 'text-[#5ce1e6]' : 'text-[#e4b363]'}`} />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">{ambientSoundEnabled ? '氛围声开' : '静音'}</span>
          </button>
        </div>
      </div>

      {/* Bottom Legend & Zoom Controls */}
      <div
        className="pointer-events-none fixed bottom-4 left-3 right-3 z-20 flex items-center justify-between transition-[left,right] duration-300"
        style={
          !isMobileViewport
            ? {
                left: sidebarPinned ? 298 : 74,
                right: selectedNode ? rightInset + 18 : 24,
              }
            : undefined
        }
      >
        {!compactViewport && (
          <div className="hidden items-center gap-4 rounded-full border border-white/10 bg-[#090d18]/80 px-4 py-1.5 text-[13px] text-[#b9c3d4] backdrop-blur-md lg:inline-flex">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-[1.5px] w-4 bg-[#b9ccee]/60" />
              从属 / 提出
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t border-dashed border-[#b9ccee]/60" />
              相关联想
            </span>
            <span className={isSea ? 'text-[#5ce1e6]' : 'text-[#e4b363]'}>点亮 · 含官方视频</span>
          </div>
        )}

        <div className="pointer-events-auto ml-auto flex h-9 items-center gap-0.5 rounded-full border border-white/12 bg-[#090d18]/85 px-2 text-[13px] text-[#b9c3d4] backdrop-blur-md">
          <button
            type="button"
            aria-label="缩小画布"
            onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))))}
            className="grid h-7 w-7 cursor-pointer place-items-center rounded-full hover:bg-white/10 hover:text-white"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span
            data-testid="graph-zoom-pct"
            className="min-w-[44px] text-center font-mono text-[12px] text-[#f5f2eb]"
          >
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="放大画布"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
            className="grid h-7 w-7 cursor-pointer place-items-center rounded-full hover:bg-white/10 hover:text-white"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <div className="mx-1 h-3.5 w-px bg-white/12" />
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setResetCounter((c) => c + 1);
            }}
            className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[13px] hover:bg-white/10 hover:text-white"
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>居中</span>
          </button>
        </div>
      </div>

      {/* Slide-out Right Card Drawer (Desktop) / Bottom Sheet (Mobile) */}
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
