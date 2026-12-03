import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import { Crosshair, Minus, Plus, Volume2, VolumeX } from 'lucide-react';
import type { IsmData, KnowledgeNode, Manifest, NodeType, WorldId } from '@starlight/schema';
import { ambientAudio } from '../audio/ambientAudio';
import { GraphSidebar } from '../components/GraphSidebar';
import { NeuralGraphCanvas } from '../components/NeuralGraphCanvas';
import { NodeCardDrawer } from '../components/NodeCardDrawer';
import { WallpaperStage } from '../components/WallpaperStage';
import { dataProvider } from '../data/provider';
import { useUserStore } from '../store/useUserStore';

interface GraphPageProps {
  world: WorldId;
  manifest: Manifest | null;
}

export function GraphPage({ world, manifest }: GraphPageProps) {
  const { ismId = 'existentialism', slug } = useParams();
  const navigate = useNavigate();

  const [ism, setIsm] = useState<IsmData | null>(null);
  const [activeTypes, setActiveTypes] = useState<Set<NodeType>>(
    () => new Set(['concept', 'figure', 'book', 'article']),
  );
  const [videoOnly, setVideoOnly] = useState(false);
  const [highlightPath, setHighlightPath] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [resetCounter, setResetCounter] = useState(0);
  const [compactViewport, setCompactViewport] = useState(() => window.innerWidth < 1440);

  const visitedNodeIds = useUserStore((s) => s.visitedNodeIds);
  const markVisited = useUserStore((s) => s.markVisited);
  const ambientSoundEnabled = useUserStore((s) => s.ambientSoundEnabled);
  const toggleAmbientSound = useUserStore((s) => s.toggleAmbientSound);

  useEffect(() => {
    const onResize = () => setCompactViewport(window.innerWidth < 1440);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void dataProvider.getIsm(ismId).then((data) => {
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
    return (
      <main className="grid h-screen w-screen place-items-center bg-[#040710] text-[#b9c3d4]">
        正在展开神经网络…
      </main>
    );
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
  const rightInset = selectedNode ? (compactViewport ? 430 : 490) : 0;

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
          leftInsetPx={58}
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

      {/* Left Sidebar (only in Graph View; collapsed 48px rail by default, expands on hover) */}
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

      {/* Top HUD Pills */}
      <div
        className="pointer-events-none fixed left-[74px] top-4 z-20 flex items-center justify-between"
        style={{ right: selectedNode ? rightInset + 18 : 20 }}
      >
        <div className="pointer-events-auto flex items-center gap-2.5">
          <div
            className={`inline-flex h-8 items-center gap-2 rounded-full border bg-[#080c16]/75 px-3.5 text-[12px] backdrop-blur-md ${
              isSea
                ? 'border-[#5ce1e6]/40 text-[#bff6fa]'
                : 'border-[#e4b363]/40 text-[#f6dfb2]'
            }`}
          >
            <span>{isSea ? '≈ 深海' : '✦ 星空'} · {ism.title}</span>
          </div>
          {selectedNode && (
            <div className="hidden h-8 items-center rounded-full border border-white/12 bg-[#080c16]/75 px-3.5 text-[12px] text-[#b9c3d4] backdrop-blur-md sm:inline-flex">
              已聚焦：{selectedNode.title}及其 1 跳关联节点
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            data-testid="graph-sound-toggle-btn"
            onClick={() => {
              const next = !ambientSoundEnabled;
              toggleAmbientSound();
              ambientAudio.setEnabled(next);
            }}
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border bg-[#080c16]/75 px-3 text-[12px] backdrop-blur-md transition ${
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
            <span>{ambientSoundEnabled ? '氛围声开' : '静音'}</span>
          </button>
        </div>
      </div>

      {/* Bottom Legend & Zoom Controls */}
      <div
        className="pointer-events-none fixed bottom-4 left-[74px] z-20 flex items-center justify-between"
        style={{ right: selectedNode ? rightInset + 18 : 24 }}
      >
        {!compactViewport && (
          <div className="hidden items-center gap-4 rounded-full border border-white/10 bg-[#090d18]/75 px-3.5 py-1.5 text-[11.5px] text-[#b9c3d4] backdrop-blur-md lg:inline-flex">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-[1.5px] w-4 bg-[#b9ccee]/60" />
              从属 / 提出
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t border-dashed border-[#b9ccee]/60" />
              相关联想
            </span>
            <span className={isSea ? 'text-[#5ce1e6]' : 'text-[#e4b363]'}>★ 点亮 · ▶ 含官方视频</span>
          </div>
        )}

        <div className="pointer-events-auto ml-auto flex h-8 items-center gap-0.5 rounded-full border border-white/12 bg-[#090d18]/82 px-1.5 text-[12px] text-[#b9c3d4] backdrop-blur-md">
          <button
            type="button"
            aria-label="缩小画布"
            onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))))}
            className="grid h-6 w-6 cursor-pointer place-items-center rounded-full hover:bg-white/10 hover:text-white"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span
            data-testid="graph-zoom-pct"
            className="min-w-[44px] text-center font-mono text-[11.5px] text-[#f5f2eb]"
          >
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="放大画布"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
            className="grid h-6 w-6 cursor-pointer place-items-center rounded-full hover:bg-white/10 hover:text-white"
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
            className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-full px-2 text-[11.5px] hover:bg-white/10 hover:text-white"
          >
            <Crosshair className="h-3 w-3" />
            <span>居中</span>
          </button>
        </div>
      </div>

      {/* Slide-out Right Card Drawer */}
      <AnimatePresence>
        {selectedNode && (
          <NodeCardDrawer
            ism={ism}
            node={selectedNode}
            compact={compactViewport}
            onClose={() => navigate(`/${ism.world}/${ism.id}/graph`)}
            onNavigateNode={handleSelectNode}
          />
        )}
      </AnimatePresence>
    </main>
  );
}
