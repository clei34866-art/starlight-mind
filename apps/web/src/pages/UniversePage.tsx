import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { KnowledgeNode, Manifest, UniverseBundle, WorldId } from '@starlight/schema';
import {
  ArrowLeftRight,
  Compass,
  ExternalLink,
  GitBranch,
  History,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Waves,
  X,
} from 'lucide-react';
import { NodeCardDrawer } from '../components/NodeCardDrawer';
import {
  StarSea3DCanvas,
  type CameraFocusCommand,
  type CameraFocusPayload,
} from '../components/StarSea3DCanvas';
import { TopHudBar } from '../components/TopHudBar';
import { AstrolabeRing } from '../components/art';
import { dataProvider } from '../data/provider';
import { useUserStore } from '../store/useUserStore';
import { detectWebGLCapability } from '../utils/webglSupport';
import {
  ARMILLARY_META,
  CURATED_PATHS,
  buildUniverseGraph,
  findMindPath,
  formatHistoricalYear,
  getEraForYear,
  sliderToYear,
  yearToSlider,
} from '../universe/universeModel';

interface UniversePageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

export function UniversePage({ onOpenSearch }: UniversePageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const labResult = useUserStore((s) => s.labResult);
  const visitedNodeIds = useUserStore((s) => s.visitedNodeIds);
  const markVisited = useUserStore((s) => s.markVisited);

  const [bundle, setBundle] = useState<UniverseBundle | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedHubIsmId, setSelectedHubIsmId] = useState<string | null>(null);
  const [selectedBridgeId, setSelectedBridgeId] = useState<string | null>(null);

  // Shortest Path Finder & Bridge Directory accordion states
  const [pathPanelOpen, setPathPanelOpen] = useState(false);
  const [bridgePanelOpen, setBridgePanelOpen] = useState(false);
  const [fromNodeId, setFromNodeId] = useState<string>('behaviorism:figure:ivan-pavlov');
  const [toNodeId, setToNodeId] = useState<string>('nihilism:concept:eternal-recurrence');
  const [pathActive, setPathActive] = useState(false);

  // Timeline & Left Panels (auto-collapsed when right drawer opens so 3D viewport >= 60%)
  const [sliderVal, setSliderVal] = useState(100);
  const [timelinePlaying, setTimelinePlaying] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);

  const initialCap = useMemo(() => detectWebGLCapability(), []);
  const [webglUnsupported, setWebglUnsupported] = useState<boolean>(() => !initialCap.supported);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(() =>
    !initialCap.supported
      ? initialCap.reducedMotion
        ? '当前已开启减少动态效果或设备不支持 3D，已切换到列表'
        : '当前设备不支持 3D，已切换到列表'
      : null,
  );

  // Desktop defaults to 3D when WebGL is available; automatically falls back to 2D list otherwise
  const [viewMode, setViewMode] = useState<'3d' | '2d'>(() =>
    !initialCap.supported || (typeof window !== 'undefined' && window.innerWidth < 768) ? '2d' : '3d',
  );
  const [listWorldFilter, setListWorldFilter] = useState<'all' | WorldId>('all');

  const handleWebGLFallback = useCallback(() => {
    setWebglUnsupported(true);
    setFallbackNotice('当前设备不支持 3D，已切换到列表');
    setViewMode('2d');
  }, []);

  // First-visit compact onboarding hint (collapsed automatically on <= 860px heights to keep constellations clear)
  const [onboardingOpen, setOnboardingOpen] = useState(() => {
    try {
      if (typeof window !== 'undefined' && window.innerHeight < 860) return false;
      return localStorage.getItem('starlight-universe-onboarded-v2') !== '1';
    } catch {
      return false;
    }
  });

  // Camera & Personal Beacon state
  const [activePreset, setActivePreset] = useState<'overview' | 'sky' | 'sea' | 'bridges' | 'profile'>('overview');
  const [showPersonalProfile, setShowPersonalProfile] = useState(() => Boolean(labResult));
  const [horizonWorld, setHorizonWorld] = useState<WorldId>('sky');
  const [ringOffsets, setRingOffsets] = useState<Record<string, number>>({});
  const [armillaryOpen, setArmillaryOpen] = useState(false);
  const cmdSeqRef = useRef(1);
  const [cameraCommand, setCameraCommand] = useState<CameraFocusCommand | null>(null);

  const [compact, setCompact] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1440 || window.innerHeight < 760 : false,
  );

  useEffect(() => {
    const onResize = () => {
      setCompact(window.innerWidth < 1440 || window.innerHeight < 760);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const dismissOnboarding = () => {
    setOnboardingOpen(false);
    try {
      localStorage.setItem('starlight-universe-onboarded-v2', '1');
    } catch {
      // ignore storage failure
    }
  };

  // Auto-collapse left drawers and timeline when any right inspector opens (ensures 3D >= 60% width)
  useEffect(() => {
    if (selectedNodeId || selectedHubIsmId || selectedBridgeId) {
      setPathPanelOpen(false);
      setBridgePanelOpen(false);
      setTimelineOpen(false);
    }
  }, [selectedNodeId, selectedHubIsmId, selectedBridgeId]);

  useEffect(() => {
    let cancelled = false;
    void dataProvider
      .getUniverse()
      .then((res) => {
        if (!cancelled) setBundle(res);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : '加载宇宙数据失败');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const graph = useMemo(() => {
    if (!bundle) return null;
    return buildUniverseGraph(bundle.isms);
  }, [bundle]);

  const issueCamera = useCallback((cmd: CameraFocusPayload) => {
    cmdSeqRef.current += 1;
    setCameraCommand({ ...cmd, id: cmdSeqRef.current });
  }, []);

  // Respond to URL query (?profile=1 or ?node=<nodeId>) once graph loads
  useEffect(() => {
    if (!graph) return;
    const nodeParam = searchParams.get('node');
    const profileParam = searchParams.get('profile');
    if (nodeParam && graph.nodesById.has(nodeParam)) {
      setSelectedNodeId(nodeParam);
      markVisited(nodeParam);
      issueCamera({ kind: 'node', nodeId: nodeParam });
      return;
    }
    if (profileParam === '1' && labResult) {
      setShowPersonalProfile(true);
      setActivePreset('profile');
      issueCamera({ kind: 'profile' });
    }
  }, [graph, searchParams, labResult, markVisited, issueCamera]);

  // Historical Timeline auto-playback
  useEffect(() => {
    if (!timelinePlaying) return;
    const timer = window.setInterval(() => {
      setSliderVal((prev) => {
        if (prev >= 100) {
          setTimelinePlaying(false);
          return 100;
        }
        return Math.min(100, prev + 1.2);
      });
    }, 90);
    return () => window.clearInterval(timer);
  }, [timelinePlaying]);

  const activeYear = useMemo(() => sliderToYear(sliderVal), [sliderVal]);
  const activeEra = useMemo(() => getEraForYear(activeYear), [activeYear]);

  const unlockedCount = useMemo(() => {
    if (!graph) return 144;
    let count = 0;
    for (const n of graph.nodes) {
      if (n.historicalYear <= activeYear) count += 1;
    }
    return count;
  }, [graph, activeYear]);

  const activePath = useMemo(() => {
    if (!graph || !pathActive) return null;
    return findMindPath(graph, fromNodeId, toNodeId);
  }, [graph, pathActive, fromNodeId, toNodeId]);

  const selectedUniverseNode = useMemo(
    () => (graph && selectedNodeId ? graph.nodesById.get(selectedNodeId) ?? null : null),
    [graph, selectedNodeId],
  );

  const selectedIsmData = useMemo(
    () => (graph && selectedUniverseNode ? graph.ismsById.get(selectedUniverseNode.ismId) ?? null : null),
    [graph, selectedUniverseNode],
  );

  const selectedHubData = useMemo(() => {
    if (!graph || !selectedHubIsmId || selectedNodeId || selectedBridgeId) return null;
    const ism = graph.ismsById.get(selectedHubIsmId);
    const hub = graph.hubById.get(`ism:${selectedHubIsmId}`);
    return ism && hub ? { ism, hub } : null;
  }, [graph, selectedHubIsmId, selectedNodeId, selectedBridgeId]);

  const selectedBridgeData = useMemo(() => {
    if (!graph || !selectedBridgeId || selectedNodeId) return null;
    const bridge = graph.bridgesById.get(selectedBridgeId);
    if (!bridge) return null;
    const fromNode = graph.nodesById.get(bridge.fromNodeId);
    const toNode = graph.nodesById.get(bridge.targetNodeId);
    if (!fromNode || !toNode) return null;
    return { bridge, fromNode, toNode };
  }, [graph, selectedBridgeId, selectedNodeId]);

  const groupedBridges = useMemo(() => {
    if (!graph) return { cross: [], same: [] };
    return {
      cross: graph.bridges.filter((b) => b.isCrossWorld),
      same: graph.bridges.filter((b) => !b.isCrossWorld),
    };
  }, [graph]);

  const groupedNodesByIsm = useMemo(() => {
    if (!bundle) return [];
    return bundle.isms.map((ism) => ({
      ismId: ism.id,
      title: ism.title,
      world: ism.world,
      nodes: [...ism.nodes].sort((a, b) => a.title.localeCompare(b.title, 'zh-CN')),
    }));
  }, [bundle]);

  const handleSelectNode = useCallback(
    (nodeId: string) => {
      setSelectedNodeId(nodeId);
      setSelectedHubIsmId(null);
      setSelectedBridgeId(null);
      markVisited(nodeId);
      issueCamera({ kind: 'node', nodeId });
    },
    [markVisited, issueCamera],
  );

  const handleSelectHub = useCallback(
    (ismId: string) => {
      setSelectedNodeId(null);
      setSelectedBridgeId(null);
      setSelectedHubIsmId(ismId);
      issueCamera({ kind: 'hub', ismId });
    },
    [issueCamera],
  );

  const handleSelectBridge = useCallback(
    (bridgeId: string) => {
      setSelectedNodeId(null);
      setSelectedHubIsmId(null);
      setSelectedBridgeId(bridgeId);
      setPathActive(false);
      setSliderVal(100);
      setTimelinePlaying(false);
      issueCamera({ kind: 'bridge', bridgeId });
    },
    [issueCamera],
  );

  const handleDrawerNavigateNode = useCallback(
    (node: KnowledgeNode) => {
      handleSelectNode(node.id);
    },
    [handleSelectNode],
  );

  const handleApplyCuratedPath = (presetIdx: number) => {
    const preset = CURATED_PATHS[presetIdx];
    if (!preset) return;
    setFromNodeId(preset.fromNodeId);
    setToNodeId(preset.toNodeId);
    setPathActive(true);
    setSliderVal(100);
    setTimelinePlaying(false);
    setActivePreset('overview');
    issueCamera({ kind: 'overview' });
  };

  const handleTogglePlayTimeline = () => {
    if (!timelinePlaying && sliderVal >= 99) {
      setSliderVal(6);
    }
    setTimelinePlaying((p) => !p);
  };

  const handleResetOverview = () => {
    setSelectedNodeId(null);
    setSelectedHubIsmId(null);
    setSelectedBridgeId(null);
    setPathActive(false);
    setActivePreset('overview');
    issueCamera({ kind: 'overview' });
  };

  const rightOverlayActive = Boolean(selectedUniverseNode || selectedHubData || selectedBridgeData);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <TopHudBar mode="universe" activeWorld={horizonWorld} onOpenSearch={onOpenSearch} />

      {/* 3D Star-Sea Canvas OR Automatic/Opt-in 2D Explorer List */}
      {graph ? (
        viewMode === '3d' && !webglUnsupported ? (
          <StarSea3DCanvas
            graph={graph}
            activeYear={activeYear}
            selectedNodeId={selectedNodeId}
            selectedHubIsmId={selectedHubIsmId}
            selectedBridgeId={selectedBridgeId}
            activePath={activePath}
            labResult={labResult}
            showPersonalProfile={showPersonalProfile}
            visitedNodeIds={visitedNodeIds}
            ringOffsets={ringOffsets}
            cameraCommand={cameraCommand}
            onSelectNode={handleSelectNode}
            onSelectHub={handleSelectHub}
            onSelectBridge={handleSelectBridge}
            onCameraHorizonChange={setHorizonWorld}
            onWebGLFallback={handleWebGLFallback}
          />
        ) : (
          <div
            data-testid="universe-2d-fallback"
            className="thin-scroll h-full w-full overflow-y-auto px-6 pb-24 pt-24 md:px-10 md:pt-28"
          >
            <div className="mx-auto max-w-[1160px] space-y-6">
              {fallbackNotice && (
                <div
                  role="status"
                  data-testid="universe-webgl-fallback-notice"
                  className="rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-4 py-3 text-[15px] text-[var(--text-primary)]"
                >
                  {fallbackNotice}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6">
                <div>
                  <h1 className="font-serif-display text-[24px] font-bold text-[var(--text-primary)]">
                    双界星海 · 2D 全景索引
                  </h1>
                  <p className="mt-1 text-[15px] text-[var(--text-secondary)]">
                    <span className="num">{graph.nodes.length}</span> 个双界节点 ·{' '}
                    <span className="num">{graph.bridges.length}</span> 条跨界星桥
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      ['all', '全部'],
                      ['sky', '哲学星空'],
                      ['sea', '心理深海'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setListWorldFilter(id)}
                      className={`cursor-pointer rounded-[var(--radius-control)] border px-3.5 py-1.5 text-[14px] transition ${
                        listWorldFilter === id
                          ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)] bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                  {!webglUnsupported && (
                    <button
                      type="button"
                      data-testid="toggle-3d-view-btn"
                      onClick={() => setViewMode('3d')}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-4 py-1.5 text-[14px] font-medium text-[var(--accent-gold-light)] hover:border-[var(--accent-gold)]"
                    >
                      <Compass className="h-4 w-4" strokeWidth={1.5} />
                      <span>切换 3D 视图</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {bundle?.isms
                  .filter((ism) => listWorldFilter === 'all' || ism.world === listWorldFilter)
                  .map((ism) => {
                    const isSeaIsm = ism.world === 'sea';
                    return (
                      <section
                        key={ism.id}
                        className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] p-6"
                        style={{
                          background: isSeaIsm ? 'var(--bg-sea-deep)' : 'var(--bg-sky-deep)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-[14px] text-[var(--accent-gold-light)]">
                              {isSeaIsm ? '心理学深海' : '哲学星空'}
                            </div>
                            <h2 className="font-serif-display mt-0.5 text-[24px] font-bold text-[var(--text-primary)]">
                              {ism.title}
                            </h2>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate(`/${ism.world}/${ism.id}/graph`)}
                            className="cursor-pointer rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-3.5 py-1.5 text-[14px] text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
                          >
                            2D 图谱
                          </button>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-2">
                          {ism.nodes.map((node) => (
                            <button
                              key={node.id}
                              type="button"
                              onClick={() => handleSelectNode(node.id)}
                              className="cursor-pointer rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-3 py-1 text-[14px] text-[var(--text-secondary)] transition hover:border-[var(--accent-gold-border)] hover:text-[var(--text-primary)]"
                            >
                              {node.title}
                            </button>
                          ))}
                        </div>
                      </section>
                    );
                  })}
              </div>

              <section className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6">
                <h2 className="font-serif-display mb-4 text-[20px] font-bold text-[var(--text-primary)]">
                  跨界星桥导览（<span className="num">{groupedBridges.cross.length}</span>）
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {groupedBridges.cross.map((br) => {
                    const fNode = graph.nodesById.get(br.fromNodeId);
                    const tNode = graph.nodesById.get(br.targetNodeId);
                    if (!fNode || !tNode) return null;
                    return (
                      <button
                        key={br.id}
                        type="button"
                        onClick={() => handleSelectBridge(br.id)}
                        className="cursor-pointer rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] p-4 text-left transition hover:border-[var(--accent-gold)]"
                      >
                        <div className="text-[15px] font-medium text-[var(--text-primary)]">
                          {fNode.title} {br.bidirectional ? '⇄' : '→'} {tNode.title}
                        </div>
                        <div className="mt-1 line-clamp-2 text-[14px] text-[var(--text-secondary)]">
                          {br.relation}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        )
      ) : (
        <div className="flex h-full w-full items-center justify-center text-sm text-[var(--text-secondary)]">
          {loadError ? (
            <div className="rounded-xl border border-red-400/30 bg-red-950/30 px-5 py-3 text-red-200">
              {loadError}
            </div>
          ) : (
            <div className="relative flex flex-col items-center gap-3 overflow-hidden rounded-[var(--radius-card)] border border-[var(--accent-gold-border)] bg-[var(--bg-panel-solid)]/88 px-8 py-6 text-center shadow-2xl backdrop-blur-xl">
              <AstrolabeRing size={160} opacity={0.18} className="pointer-events-none absolute -right-10 -top-10" />
              <div className="inline-flex items-center gap-2.5 text-[15px] font-medium text-[var(--accent-gold-light)]">
                <Sparkles className="h-4 w-4 animate-pulse text-[var(--accent-gold)]" />
                <span>正在编织 144 颗双界星辰与 15 条跨界光弧…</span>
              </div>
              <div className="text-[14px] text-[var(--text-secondary)]">
                哲学星空 × 心理学深海 · 3D 全息坐标宇宙
              </div>
            </div>
          )}
        </div>
      )}

      {/* Top-Left Museum Telemetry & Shortest Path Finder (only shown in 3D mode & collapses when right inspector opens) */}
      {graph && viewMode === '3d' && !rightOverlayActive && (
        <section className="pointer-events-none fixed left-3 right-3 top-[76px] z-20 flex flex-col gap-2.5 md:left-6 md:right-auto md:w-[376px]">
          <div
            data-testid="universe-stats"
            className="pointer-events-auto flex items-center justify-between gap-2 rounded-2xl border border-white/12 bg-[var(--bg-panel-solid)]/84 px-4 py-2.5 backdrop-blur-xl"
          >
            <div className="min-w-0">
              <div className="text-[14px] font-medium text-[var(--text-secondary)]">双界全息坐标宇宙</div>
              <div className="mt-0.5 whitespace-nowrap font-mono text-[14px] text-[var(--text-primary)]">
                6 大主义 · <span className="text-[var(--accent-gold-light)]">{graph.nodes.length}</span> 节点 ·{' '}
                <span className="text-[var(--accent-gold-light)]">{graph.bridges.length}</span> 条星桥
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                data-testid="toggle-2d-view-btn"
                onClick={() => setViewMode('2d')}
                className="shrink-0 cursor-pointer whitespace-nowrap rounded-[var(--radius-control)] border border-white/15 bg-white/6 px-2.5 py-0.5 text-[14px] text-[var(--text-secondary)] hover:text-white"
              >
                2D 列表
              </button>
              <span
                className={`shrink-0 whitespace-nowrap rounded-[var(--radius-control)] border px-2.5 py-0.5 text-[14px] ${
                  horizonWorld === 'sky'
                    ? 'border-[var(--accent-gold)]/40 bg-[var(--accent-gold)]/14 text-[var(--text-primary)]'
                    : 'border-[var(--accent-gold)]/40 bg-[var(--accent-gold)]/14 text-[var(--text-primary)]'
                }`}
              >
                {horizonWorld === 'sky' ? '星空' : '深海'}
              </span>
            </div>
          </div>

          {onboardingOpen && (
            <div
              data-testid="universe-onboarding-card"
              className="pointer-events-auto rounded-2xl border border-[var(--accent-gold)]/40 bg-[var(--bg-panel-solid)]/92 p-3.5 text-[14px] text-[var(--text-secondary)] shadow-xl backdrop-blur-xl"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--text-primary)]">3D 星海探索指南（3 步）</span>
                <button
                  type="button"
                  onClick={dismissOnboarding}
                  className="cursor-pointer text-[14px] text-[var(--text-secondary)] hover:text-white"
                >
                  知道了
                </button>
              </div>
              <ol className="mt-2 space-y-1 text-[14px] text-[var(--text-secondary)]">
                <li>1. 拖拽旋转、滚轮缩放穿行星空与深海</li>
                <li>2. 点击任意星辰展开知识卡并点亮坐标</li>
                <li>3. 展开下方「跨界星桥」发现哲学与心理学共鸣</li>
              </ol>
            </div>
          )}

          {/* Personal Coordinate Banner when D -> A Lab Result Exists */}
          {labResult && showPersonalProfile && (
            <div
              data-testid="universe-personal-badge"
              className="pointer-events-auto rounded-2xl border border-[var(--accent-gold)]/35 bg-[#080e1c]/86 p-3.5 shadow-[0_12px_40px_rgba(0,0,0,0.5)] backdrop-blur-xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[14px] tracking-[0.14em] text-[var(--accent-gold-light)]">
                    ✦ 我的星海坐标灯塔已点亮
                  </div>
                  <div className="font-serif-display mt-0.5 text-[17px] font-bold text-[var(--text-primary)]">
                    {labResult.archetypeTitle}
                  </div>
                  <div className="text-[14px] text-[var(--text-secondary)]/80">{labResult.archetypeTagline}</div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/lab')}
                  className="shrink-0 cursor-pointer rounded-lg border border-white/12 bg-white/6 px-2.5 py-1 text-[14px] text-[var(--text-primary)] transition hover:border-[var(--accent-gold)]/50"
                >
                  看海报
                </button>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {labResult.recommendedNodeIds.map((nid) => {
                  const un = graph.nodesById.get(nid);
                  if (!un) return null;
                  return (
                    <button
                      key={nid}
                      type="button"
                      onClick={() => handleSelectNode(nid)}
                      className={`cursor-pointer rounded-[var(--radius-control)] border px-2 py-0.5 text-[14px] transition ${
                        un.world === 'sky'
                          ? 'border-[var(--accent-gold)]/35 bg-[var(--accent-gold)]/12 text-[var(--text-primary)] hover:border-[var(--accent-gold)]/70'
                          : 'border-[var(--accent-gold)]/35 bg-[var(--accent-gold)]/12 text-[var(--text-primary)] hover:border-[var(--accent-gold)]/70'
                      }`}
                    >
                      ✦ {un.title}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Shortest Path Accordion */}
          <div className="pointer-events-auto overflow-hidden rounded-2xl border border-white/12 bg-[var(--bg-panel-solid)]/84 backdrop-blur-xl">
            <button
              type="button"
              data-testid="path-panel-toggle"
              onClick={() => {
                setPathPanelOpen((o) => {
                  const next = !o;
                  if (next) setBridgePanelOpen(false);
                  return next;
                });
              }}
              className="flex w-full cursor-pointer items-center justify-between px-4 py-2.5 text-left transition hover:bg-white/4"
            >
              <span className="inline-flex items-center gap-2 text-[14px] font-medium text-[var(--text-primary)]">
                <GitBranch className="h-3.5 w-3.5 text-[var(--accent-gold-light)]" />
                <span>思想最短路径寻路</span>
              </span>
              <span className="text-[14px] text-[var(--text-muted)]">
                {activePath ? `已亮起 ${activePath.steps.length} 跳` : pathPanelOpen ? '收起' : '展开'}
              </span>
            </button>

            {pathPanelOpen && (
              <div className="thin-scroll max-h-[calc(100vh-295px)] space-y-2.5 overflow-y-auto border-t border-white/10 p-3.5">
                <div>
                  <div className="mb-1.5 text-[14px] tracking-[0.12em] text-[var(--text-muted)]">
                    一键体验跨时空代表路径
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {CURATED_PATHS.map((cp, idx) => (
                      <button
                        key={cp.id}
                        type="button"
                        data-testid={`curated-path-${idx}`}
                        onClick={() => handleApplyCuratedPath(idx)}
                        className={`cursor-pointer rounded-xl border px-3 py-2 text-left transition ${
                          pathActive && fromNodeId === cp.fromNodeId && toNodeId === cp.toNodeId
                            ? 'border-[var(--accent-gold)]/55 bg-[var(--accent-gold)]/14 text-[var(--text-primary)]'
                            : 'border-white/10 bg-white/4 text-[var(--text-secondary)] hover:border-white/25 hover:bg-white/8'
                        }`}
                      >
                        <div className="text-[14px] font-medium">{cp.title}</div>
                        <div className="mt-0.5 text-[14px] text-[var(--text-muted)]">{cp.subtitle}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom From/To selectors */}
                <div className="space-y-2 border-t border-white/8 pt-2.5">
                  <div className="flex items-center justify-between text-[14px] text-[var(--text-muted)]">
                    <span>自定义起止星辰</span>
                    <button
                      type="button"
                      onClick={() => {
                        const tmp = fromNodeId;
                        setFromNodeId(toNodeId);
                        setToNodeId(tmp);
                        if (pathActive) setPathActive(true);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 text-[var(--text-primary)] hover:underline"
                    >
                      <ArrowLeftRight className="h-3 w-3" />
                      <span>对调</span>
                    </button>
                  </div>

                  <select
                    aria-label="寻路起点"
                    value={fromNodeId}
                    onChange={(e) => {
                      setFromNodeId(e.target.value);
                      setPathActive(true);
                    }}
                    className="w-full rounded-lg border border-white/12 bg-[var(--bg-panel-solid)] px-2.5 py-1.5 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-gold)]/60"
                  >
                    {groupedNodesByIsm.map((grp) => (
                      <optgroup key={grp.ismId} label={`${grp.world === 'sky' ? '↑ ' : '↓ '}${grp.title}`}>
                        {grp.nodes.map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.title}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>

                  <select
                    aria-label="寻路终点"
                    value={toNodeId}
                    onChange={(e) => {
                      setToNodeId(e.target.value);
                      setPathActive(true);
                    }}
                    className="w-full rounded-lg border border-white/12 bg-[var(--bg-panel-solid)] px-2.5 py-1.5 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-gold)]/60"
                  >
                    {groupedNodesByIsm.map((grp) => (
                      <optgroup key={grp.ismId} label={`${grp.world === 'sky' ? '↑ ' : '↓ '}${grp.title}`}>
                        {grp.nodes.map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.title}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPathActive(true);
                        setSliderVal(100);
                      }}
                      className="flex-1 cursor-pointer rounded-lg border border-[var(--accent-gold)]/45 bg-[var(--accent-gold)]/16 py-1.5 text-[14px] font-medium text-[var(--text-primary)] transition hover:bg-[var(--accent-gold)]/25"
                    >
                      点亮思想链路
                    </button>
                    {pathActive && (
                      <button
                        type="button"
                        onClick={() => setPathActive(false)}
                        className="cursor-pointer rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-[14px] text-[var(--text-secondary)] hover:text-white"
                      >
                        清除
                      </button>
                    )}
                  </div>
                </div>

                {/* Computed Path Steps */}
                {activePath && (
                  <div
                    data-testid="active-path-steps"
                    className="thin-scroll max-h-48 space-y-1.5 overflow-y-auto border-t border-white/8 pt-2.5"
                  >
                    {activePath.steps.map((step, i) => {
                      const targetNode = graph.nodesById.get(step.toId);
                      const targetHub = graph.hubById.get(step.toId);
                      const toName = targetNode?.title ?? targetHub?.title ?? step.toId;
                      return (
                        <button
                          key={`${step.fromId}-${step.toId}`}
                          type="button"
                          onClick={() => {
                            if (targetNode) handleSelectNode(targetNode.id);
                            else if (targetHub) handleSelectHub(targetHub.ismId);
                          }}
                          className={`block w-full cursor-pointer rounded-lg border px-2.5 py-1.5 text-left transition ${
                            step.kind === 'bridge'
                              ? 'border-[var(--accent-gold)]/45 bg-[var(--accent-gold)]/12 text-[var(--text-primary)]'
                              : 'border-white/8 bg-white/3 text-[var(--text-secondary)] hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[14px]">
                            <span className="font-medium text-[var(--text-primary)]">
                              {i + 1}. → {toName}
                            </span>
                            {step.kind === 'bridge' && (
                              <span className="rounded bg-[var(--accent-gold)]/20 px-1.5 py-0.5 text-[9.5px] text-[var(--text-primary)]">
                                跨界星桥
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[14px] opacity-80">{step.label}</div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Interactive Star-Bridge Directory Accordion */}
          <div className="pointer-events-auto overflow-hidden rounded-2xl border border-white/12 bg-[var(--bg-panel-solid)]/84 backdrop-blur-xl">
            <button
              type="button"
              data-testid="bridge-panel-toggle"
              onClick={() => {
                setBridgePanelOpen((o) => {
                  const next = !o;
                  if (next) setPathPanelOpen(false);
                  return next;
                });
              }}
              className="flex w-full cursor-pointer items-center justify-between px-4 py-2.5 text-left transition hover:bg-white/4"
            >
              <span className="inline-flex items-center gap-2 text-[14px] font-medium text-[var(--text-primary)]">
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent-gold-light)]" />
                <span>跨界星桥导览（{graph.bridges.length}）</span>
              </span>
              <span className="text-[14px] text-[var(--text-muted)]">
                {selectedBridgeData
                  ? `${selectedBridgeData.fromNode.title} ↔ ${selectedBridgeData.toNode.title}`
                  : bridgePanelOpen
                    ? '收起'
                    : '展开'}
              </span>
            </button>

            {bridgePanelOpen && (
              <div className="thin-scroll max-h-[calc(100vh-318px)] space-y-2.5 overflow-y-auto border-t border-white/10 p-3.5">
                <div>
                  <div className="mb-1.5 text-[14px] tracking-[0.12em] text-[var(--accent-gold-light)]">
                    跨双界星桥 · 星空 ⇄ 深海（{groupedBridges.cross.length}）
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {groupedBridges.cross.map((br, idx) => {
                      const fNode = graph.nodesById.get(br.fromNodeId);
                      const tNode = graph.nodesById.get(br.targetNodeId);
                      if (!fNode || !tNode) return null;
                      const active = selectedBridgeId === br.id;
                      return (
                        <button
                          key={br.id}
                          type="button"
                          data-testid={`bridge-item-${idx}`}
                          onClick={() => handleSelectBridge(br.id)}
                          className={`cursor-pointer rounded-xl border px-3 py-2 text-left transition ${
                            active
                              ? 'border-[var(--accent-gold)]/70 bg-[var(--accent-gold)]/16 text-[var(--text-primary)]'
                              : 'border-white/10 bg-white/4 text-[var(--text-secondary)] hover:border-white/25 hover:bg-white/8'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[14px] font-medium">
                            <span>
                              {fNode.title} {br.bidirectional ? '⇄' : '→'} {tNode.title}
                            </span>
                            {br.bidirectional && (
                              <span className="shrink-0 rounded bg-[var(--accent-gold)]/20 px-1.5 py-0.5 text-[9.5px] text-[var(--text-primary)]">
                                双向共振
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 truncate text-[14px] text-[var(--text-muted)]">
                            {br.relation}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-white/8 pt-2.5">
                  <div className="mb-1.5 text-[14px] tracking-[0.12em] text-[var(--accent-gold-light)]">
                    同界哲学 / 心理星链（{groupedBridges.same.length}）
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {groupedBridges.same.map((br) => {
                      const fNode = graph.nodesById.get(br.fromNodeId);
                      const tNode = graph.nodesById.get(br.targetNodeId);
                      if (!fNode || !tNode) return null;
                      const active = selectedBridgeId === br.id;
                      return (
                        <button
                          key={br.id}
                          type="button"
                          onClick={() => handleSelectBridge(br.id)}
                          className={`cursor-pointer rounded-xl border px-3 py-2 text-left transition ${
                            active
                              ? 'border-[var(--accent-gold)]/70 bg-[var(--accent-gold)]/16 text-[var(--text-primary)]'
                              : 'border-white/10 bg-white/4 text-[var(--text-secondary)] hover:border-white/25 hover:bg-white/8'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[14px] font-medium">
                            <span>
                              {fNode.title} {br.bidirectional ? '⇄' : '→'} {tNode.title}
                            </span>
                            <span className="shrink-0 text-[14px] text-[var(--text-muted)]">
                              {br.fromWorld === 'sky' ? '星空同界' : '深海同界'}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-[14px] text-[var(--text-muted)]">
                            {br.relation}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Bottom-Left Camera Presets & 回到全景 */}
      {graph && viewMode === '3d' && !rightOverlayActive && (
        <aside
          data-testid="armillary-dial-panel"
          className="pointer-events-auto fixed right-6 top-[76px] z-20 hidden w-[300px] overflow-hidden rounded-2xl border border-white/12 bg-[var(--bg-panel-solid)]/86 backdrop-blur-xl md:block"
        >
          <div className="flex items-center justify-between gap-2 px-4 py-2.5">
            <div>
              <div className="text-[14px] font-medium text-[var(--accent-gold-light)]">
                天球仪铜环拨盘
              </div>
              <div className="text-[14px] text-[var(--text-muted)]">
                已点亮 {Object.keys(visitedNodeIds).length} / {graph.nodes.length} 星
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="armillary-spin-all-btn"
                onClick={() =>
                  setRingOffsets((prev) => {
                    const next: Record<string, number> = { ...prev };
                    for (const h of graph.hubs) {
                      next[h.ismId] = (next[h.ismId] ?? 0) + 45;
                    }
                    return next;
                  })
                }
                className="cursor-pointer rounded-[var(--radius-control)] border border-[var(--accent-gold)]/45 bg-[var(--gold-veil)] px-2.5 py-1 text-[14px] text-[var(--accent-gold-light)] transition hover:border-[var(--accent-gold)]"
                title="整体拨动六座星环 +45°"
              >
                +45°
              </button>
              <button
                type="button"
                data-testid="armillary-dial-toggle"
                onClick={() => setArmillaryOpen((v) => !v)}
                className="cursor-pointer rounded-[var(--radius-control)] border border-white/15 bg-white/5 px-2.5 py-1 text-[14px] text-[var(--text-secondary)] hover:text-white"
              >
                {armillaryOpen ? '收起' : '分环'}
              </button>
            </div>
          </div>

          {armillaryOpen && (
            <div className="space-y-1.5 border-t border-white/10 p-3">
              {graph.hubs.map((hub) => {
                const meta = ARMILLARY_META[hub.ismId];
                const ismData = graph.ismsById.get(hub.ismId);
                const litInIsm =
                  ismData?.nodes.filter((n) => Boolean(visitedNodeIds[n.id])).length ?? 0;
                const deg = ringOffsets[hub.ismId] ?? 0;
                return (
                  <div
                    key={hub.ismId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/4 px-2.5 py-1.5 text-[14px]"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectHub(hub.ismId)}
                      className="min-w-0 flex-1 cursor-pointer text-left"
                    >
                      <div className="truncate font-medium text-[var(--text-primary)]">
                        {hub.title} · {meta?.shapeName ?? '星环'}
                      </div>
                      <div className="text-[14px] text-[var(--text-muted)]">
                        {hub.world === 'sky' ? '水上天球' : '水下深海环'} · 亮 {litInIsm}/{hub.nodeCount} · {deg % 360}°
                      </div>
                    </button>
                    <button
                      type="button"
                      data-testid={`armillary-dial-${hub.ismId}`}
                      onClick={() => {
                        setRingOffsets((p) => ({
                          ...p,
                          [hub.ismId]: (p[hub.ismId] ?? 0) + 45,
                        }));
                        issueCamera({ kind: 'hub', ismId: hub.ismId });
                      }}
                      className="shrink-0 cursor-pointer rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-2 py-0.5 text-[14px] text-[var(--accent-gold-light)] hover:border-[var(--accent-gold)]"
                    >
                      拨环
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      )}

      {viewMode === '3d' && (
        <nav
          aria-label="三维视角预设"
          className="pointer-events-auto fixed bottom-4 left-3 z-20 flex max-w-[calc(100vw-24px)] flex-wrap items-center gap-1 rounded-2xl border border-white/12 bg-[var(--bg-panel-solid)]/86 p-1.5 backdrop-blur-xl md:bottom-5 md:left-6"
        >
          <button
            type="button"
            data-testid="preset-overview"
            onClick={handleResetOverview}
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-[14px] transition ${
              activePreset === 'overview' && !rightOverlayActive
                ? 'bg-white/15 text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:bg-white/6 hover:text-white'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            <span>回到全景</span>
          </button>

          <button
            type="button"
            data-testid="preset-sky"
            onClick={() => {
              setActivePreset('sky');
              issueCamera({ kind: 'sky' });
            }}
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-[14px] transition ${
              activePreset === 'sky'
                ? 'border border-[var(--accent-gold)]/40 bg-[var(--accent-gold)]/16 text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:bg-white/6 hover:text-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-gold-light)]" />
            <span>星空</span>
          </button>

          <button
            type="button"
            data-testid="preset-sea"
            onClick={() => {
              setActivePreset('sea');
              issueCamera({ kind: 'sea' });
            }}
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-[14px] transition ${
              activePreset === 'sea'
                ? 'border border-[var(--accent-gold)]/40 bg-[var(--accent-gold)]/16 text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:bg-white/6 hover:text-white'
            }`}
          >
            <Waves className="h-3.5 w-3.5 text-[var(--accent-gold-light)]" />
            <span>深海</span>
          </button>

          <button
            type="button"
            data-testid="preset-bridges"
            onClick={() => {
              setActivePreset('bridges');
              issueCamera({ kind: 'bridges' });
            }}
            className={`hidden h-8 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-[14px] transition sm:inline-flex ${
              activePreset === 'bridges'
                ? 'bg-white/15 text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:bg-white/6 hover:text-white'
            }`}
          >
            <span>星桥海平</span>
          </button>

          {labResult ? (
            <button
              type="button"
              data-testid="preset-profile"
              onClick={() => {
                const nextShow = !showPersonalProfile || activePreset !== 'profile';
                setShowPersonalProfile(nextShow);
                if (nextShow) {
                  setActivePreset('profile');
                  issueCamera({ kind: 'profile' });
                }
              }}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-[14px] transition ${
                showPersonalProfile
                  ? 'border-[var(--accent-gold)]/55 bg-[var(--accent-gold)]/20 text-[var(--text-primary)]'
                  : 'border-white/12 bg-white/5 text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              <span>我的坐标</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/lab')}
              className="hidden h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--accent-gold)]/35 bg-[var(--accent-gold)]/12 px-3 text-[14px] text-[var(--text-primary)] transition hover:bg-[var(--accent-gold)]/22 sm:inline-flex"
            >
              <span>测出个人坐标</span>
            </button>
          )}
        </nav>
      )}

      {/* Collapsed-by-default Historical Timeline Button / Scrubber */}
      {graph && viewMode === '3d' && !rightOverlayActive && (
        !timelineOpen ? (
          <button
            type="button"
            data-testid="timeline-expand-btn"
            onClick={() => setTimelineOpen(true)}
            className="pointer-events-auto fixed bottom-5 right-6 z-20 hidden cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-white/15 bg-[var(--bg-panel-solid)]/86 px-4 py-2 text-[14px] text-[var(--text-primary)] backdrop-blur-xl transition hover:border-[var(--accent-gold)]/55 md:inline-flex"
          >
            <History className="h-4 w-4 text-[var(--accent-gold-light)]" />
            <span>播放思想史</span>
          </button>
        ) : (
          <div className="pointer-events-auto fixed bottom-5 right-6 z-20 flex w-[410px] items-center gap-3 rounded-2xl border border-white/12 bg-[var(--bg-panel-solid)]/88 px-4 py-2.5 backdrop-blur-xl">
            <button
              type="button"
              data-testid="timeline-toggle"
              aria-label={timelinePlaying ? '暂停时间轴' : '播放思想时间轴'}
              onClick={handleTogglePlayTimeline}
              className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-xl border border-[var(--accent-gold)]/35 bg-[var(--accent-gold)]/14 text-[var(--text-primary)] transition hover:bg-[var(--accent-gold)]/25"
            >
              {timelinePlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-[14px]">
                <span className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)]">
                  <History className="h-3.5 w-3.5 text-[var(--accent-gold-light)]" />
                  <span>{formatHistoricalYear(activeYear)}</span>
                  <span className="text-[var(--text-muted)]">· {activeEra.shortLabel}</span>
                </span>
                <span data-testid="timeline-unlocked-count" className="font-mono text-[14px] text-[var(--accent-gold-light)]">
                  {unlockedCount} / {graph.nodes.length}
                </span>
              </div>
              <input
                type="range"
                data-testid="timeline-slider"
                aria-label="思想演化时间轴"
                min={0}
                max={100}
                step={1}
                value={Math.round(sliderVal)}
                onChange={(e) => {
                  setTimelinePlaying(false);
                  setSliderVal(Number(e.target.value));
                }}
                className="mt-1 h-1.5 w-full cursor-pointer accent-[#D9A441]"
              />
            </div>

            {sliderVal < 100 && (
              <button
                type="button"
                title="全部点亮"
                onClick={() => {
                  setTimelinePlaying(false);
                  setSliderVal(yearToSlider(2026));
                }}
                className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-xl border border-white/12 bg-white/5 text-[var(--text-secondary)] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              aria-label="收起时间轴"
              onClick={() => {
                setTimelinePlaying(false);
                setTimelineOpen(false);
              }}
              className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-xl border border-white/12 bg-white/5 text-[var(--text-secondary)] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )
      )}

      {/* Selected Star-Bridge Dual-World Dialogue Card */}
      {selectedBridgeData && !selectedUniverseNode && (
        <aside
          data-testid="bridge-dialogue-card"
          className="fixed inset-x-3 bottom-3 top-20 z-30 flex flex-col overflow-hidden rounded-2xl border border-white/14 border-t-2 border-t-[#D9A441]/70 bg-[var(--bg-panel-solid)]/95 shadow-[-20px_20px_70px_rgba(0,0,0,0.68)] backdrop-blur-2xl md:inset-x-auto md:bottom-5 md:right-3 md:top-[78px] md:w-[424px]"
        >
          <div className="shrink-0 border-b border-white/8 px-5 pb-3.5 pt-4">
            <div className="flex items-center justify-between">
              <span className="rounded-[var(--radius-control)] border border-[var(--accent-gold)]/45 bg-[var(--accent-gold)]/14 px-2.5 py-0.5 text-[14px] text-[var(--text-primary)]">
                {selectedBridgeData.bridge.bidirectional
                  ? '✦ 双向共振星桥'
                  : selectedBridgeData.bridge.isCrossWorld
                    ? '✦ 跨双界星桥'
                    : '✦ 同界概念星链'}
              </span>
              <button
                type="button"
                data-testid="close-bridge-card"
                aria-label="关闭星桥对话"
                onClick={() => setSelectedBridgeId(null)}
                className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg border border-white/10 bg-white/5 text-[var(--text-secondary)] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h2 className="font-serif-display mt-2.5 text-[21px] font-bold leading-snug text-[var(--text-primary)]">
              {selectedBridgeData.fromNode.title}{' '}
              <span className="text-[var(--accent-gold-light)]">
                {selectedBridgeData.bridge.bidirectional ? '⇄' : '↔'}
              </span>{' '}
              {selectedBridgeData.toNode.title}
            </h2>
          </div>

          <div className="thin-scroll flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
            {/* Endpoint 1 Card */}
            <div
              className={`rounded-2xl border p-4 ${
                selectedBridgeData.fromNode.world === 'sky'
                  ? 'border-[var(--accent-gold)]/35 bg-[var(--accent-gold)]/[0.07]'
                  : 'border-[var(--accent-gold)]/35 bg-[var(--accent-gold)]/[0.07]'
              }`}
            >
              <div className="flex items-center justify-between text-[14px]">
                <span
                  className={
                    selectedBridgeData.fromNode.world === 'sky'
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-primary)]'
                  }
                >
                  {selectedBridgeData.fromNode.world === 'sky' ? '↑ 星空 · ' : '↓ 深海 · '}
                  {selectedBridgeData.fromNode.ismTitle}
                </span>
                <button
                  type="button"
                  data-testid="bridge-open-from-node"
                  onClick={() => handleSelectNode(selectedBridgeData.fromNode.id)}
                  className="inline-flex cursor-pointer items-center gap-1 text-[var(--text-primary)] underline decoration-white/25 underline-offset-2 hover:text-[var(--accent-gold-light)]"
                >
                  <span>展开完整节点卡片</span>
                  <ExternalLink className="h-3 w-3" />
                </button>
              </div>
              <div className="font-serif-display mt-1.5 text-[18px] font-bold text-[var(--text-primary)]">
                {selectedBridgeData.fromNode.title}
              </div>
              <div className="text-[14px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                {selectedBridgeData.fromNode.enTitle}
              </div>
              <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                {selectedBridgeData.fromNode.rawNode.definition}
              </p>
            </div>

            {/* Cross-World Tension Placard (Project Book §3.4 plain wording) */}
            <div className="rounded-[var(--radius-card)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-4 py-3 text-center">
              <div className="text-[14px] text-[var(--accent-gold-light)]">两边怎么看同一件事</div>
              <div className="font-serif-display mt-1 text-[15px] font-semibold leading-relaxed text-[var(--text-primary)]">
                {selectedBridgeData.bridge.relation}
              </div>
              {selectedBridgeData.bridge.reverseRelation && (
                <div className="mt-1.5 border-t border-[var(--border-subtle)] pt-1.5 text-[14px] text-[var(--text-secondary)]">
                  反向回响：{selectedBridgeData.bridge.reverseRelation}
                </div>
              )}
            </div>

            {/* Endpoint 2 Card */}
            <div
              className={`rounded-2xl border p-4 ${
                selectedBridgeData.toNode.world === 'sky'
                  ? 'border-[var(--accent-gold)]/35 bg-[var(--accent-gold)]/[0.07]'
                  : 'border-[var(--accent-gold)]/35 bg-[var(--accent-gold)]/[0.07]'
              }`}
            >
              <div className="flex items-center justify-between text-[14px]">
                <span
                  className={
                    selectedBridgeData.toNode.world === 'sky'
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-primary)]'
                  }
                >
                  {selectedBridgeData.toNode.world === 'sky' ? '↑ 星空 · ' : '↓ 深海 · '}
                  {selectedBridgeData.toNode.ismTitle}
                </span>
                <button
                  type="button"
                  data-testid="bridge-open-to-node"
                  onClick={() => handleSelectNode(selectedBridgeData.toNode.id)}
                  className="inline-flex cursor-pointer items-center gap-1 text-[var(--text-primary)] underline decoration-white/25 underline-offset-2 hover:text-[var(--accent-gold-light)]"
                >
                  <span>展开完整节点卡片</span>
                  <ExternalLink className="h-3 w-3" />
                </button>
              </div>
              <div className="font-serif-display mt-1.5 text-[18px] font-bold text-[var(--text-primary)]">
                {selectedBridgeData.toNode.title}
              </div>
              <div className="text-[14px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                {selectedBridgeData.toNode.enTitle}
              </div>
              <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                {selectedBridgeData.toNode.rawNode.definition}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 border-t border-white/8 px-5 py-3">
            <button
              type="button"
              onClick={() => {
                setFromNodeId(selectedBridgeData.fromNode.id);
                setToNodeId(selectedBridgeData.toNode.id);
                setPathPanelOpen(true);
                setBridgePanelOpen(false);
                setPathActive(true);
                setSelectedBridgeId(null);
              }}
              className="flex-1 cursor-pointer rounded-xl border border-[var(--accent-gold)]/45 bg-[var(--accent-gold)]/16 py-2 text-[14px] font-medium text-[var(--text-primary)] transition hover:bg-[var(--accent-gold)]/25"
            >
              设为最短路径起止
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePreset('bridges');
                issueCamera({ kind: 'bridges' });
              }}
              className="cursor-pointer rounded-xl border border-white/12 bg-white/6 px-3.5 py-2 text-[14px] text-[var(--text-secondary)] hover:bg-white/12"
            >
              星桥海平视角
            </button>
          </div>
        </aside>
      )}

      {/* Selected Hub Floating Quick Card */}
      {selectedHubData && !selectedUniverseNode && (
        <aside className="fixed inset-x-3 top-20 z-20 rounded-2xl border border-white/14 bg-[var(--bg-panel-solid)]/92 p-5 shadow-2xl backdrop-blur-2xl md:inset-x-auto md:right-6 md:top-[78px] md:w-[340px]">
          <div className="flex items-start justify-between">
            <div>
              <span
                className={`inline-block rounded-[var(--radius-control)] border px-2.5 py-0.5 text-[14px] ${
                  selectedHubData.ism.world === 'sky'
                    ? 'border-[var(--accent-gold)]/40 bg-[var(--accent-gold)]/14 text-[var(--text-primary)]'
                    : 'border-[var(--accent-gold)]/40 bg-[var(--accent-gold)]/14 text-[var(--text-primary)]'
                }`}
              >
                {selectedHubData.hub.subtitle}
              </span>
              <h2 className="font-serif-display mt-2 text-2xl font-bold text-[var(--text-primary)]">
                {selectedHubData.ism.title}
              </h2>
              <p className="mt-0.5 text-[14px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                {selectedHubData.ism.enTitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedHubIsmId(null)}
              className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg border border-white/10 bg-white/5 text-[var(--text-secondary)] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-3 text-[14px] leading-relaxed text-[var(--text-secondary)]">{selectedHubData.ism.summary}</p>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => navigate(`/${selectedHubData.ism.world}/${selectedHubData.ism.id}`)}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 py-2 text-[14px] text-[var(--text-primary)] transition hover:bg-white/15"
            >
              <span>主视界</span>
              <ExternalLink className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => navigate(`/${selectedHubData.ism.world}/${selectedHubData.ism.id}/graph`)}
              className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2 text-[14px] font-medium transition ${
                selectedHubData.ism.world === 'sky'
                  ? 'border-[var(--accent-gold)]/50 bg-[var(--accent-gold)]/16 text-[var(--text-primary)] hover:bg-[var(--accent-gold)]/26'
                  : 'border-[var(--accent-gold)]/50 bg-[var(--accent-gold)]/16 text-[var(--text-primary)] hover:bg-[var(--accent-gold)]/26'
              }`}
            >
              <span>2D 单主义星图</span>
            </button>
          </div>
        </aside>
      )}

      {/* Selected Node Inspector Drawer */}
      {selectedIsmData && selectedUniverseNode && (
        <NodeCardDrawer
          ism={selectedIsmData}
          node={selectedUniverseNode.rawNode}
          compact={compact}
          topOffsetClass="md:top-[78px]"
          extraActionBar={
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setFromNodeId(selectedUniverseNode.id);
                  setPathPanelOpen(true);
                  setPathActive(true);
                }}
                className="cursor-pointer rounded-lg border border-white/12 bg-white/6 px-2.5 py-1 text-[14px] text-[var(--text-secondary)] transition hover:border-[var(--accent-gold)]/50 hover:text-[var(--text-primary)]"
              >
                设为寻路起点
              </button>
              <button
                type="button"
                onClick={() => {
                  setToNodeId(selectedUniverseNode.id);
                  setPathPanelOpen(true);
                  setPathActive(true);
                }}
                className="cursor-pointer rounded-lg border border-white/12 bg-white/6 px-2.5 py-1 text-[14px] text-[var(--text-secondary)] transition hover:border-[var(--accent-gold)]/50 hover:text-[var(--text-primary)]"
              >
                设为寻路终点
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/${selectedUniverseNode.world}/${selectedUniverseNode.ismId}/node/${selectedUniverseNode.slug}`,
                  )
                }
                className={`ml-auto inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[14px] transition ${
                  selectedUniverseNode.world === 'sky'
                    ? 'border-[var(--accent-gold)]/40 bg-[var(--accent-gold)]/14 text-[var(--text-primary)] hover:bg-[var(--accent-gold)]/24'
                    : 'border-[var(--accent-gold)]/40 bg-[var(--accent-gold)]/14 text-[var(--text-primary)] hover:bg-[var(--accent-gold)]/24'
                }`}
              >
                <span>2D 星图</span>
                <ExternalLink className="h-2.5 w-2.5" />
              </button>
            </div>
          }
          onClose={() => setSelectedNodeId(null)}
          onNavigateNode={handleDrawerNavigateNode}
        />
      )}
    </main>
  );
}
