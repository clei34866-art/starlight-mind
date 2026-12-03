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
import { dataProvider } from '../data/provider';
import { useUserStore } from '../store/useUserStore';
import {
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

  // Historical Timeline Scrubber state
  const [sliderVal, setSliderVal] = useState(100);
  const [timelinePlaying, setTimelinePlaying] = useState(false);

  // Camera & Personal Beacon state
  const [activePreset, setActivePreset] = useState<'overview' | 'sky' | 'sea' | 'bridges' | 'profile'>('overview');
  const [showPersonalProfile, setShowPersonalProfile] = useState(() => Boolean(labResult));
  const [horizonWorld, setHorizonWorld] = useState<WorldId>('sky');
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

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#040812]">
      <TopHudBar mode="universe" activeWorld={horizonWorld} onOpenSearch={onOpenSearch} />

      {/* 3D Star-Sea Canvas */}
      {graph ? (
        <StarSea3DCanvas
          graph={graph}
          activeYear={activeYear}
          selectedNodeId={selectedNodeId}
          selectedHubIsmId={selectedHubIsmId}
          selectedBridgeId={selectedBridgeId}
          activePath={activePath}
          labResult={labResult}
          showPersonalProfile={showPersonalProfile}
          cameraCommand={cameraCommand}
          onSelectNode={handleSelectNode}
          onSelectHub={handleSelectHub}
          onSelectBridge={handleSelectBridge}
          onCameraHorizonChange={setHorizonWorld}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-sm text-[#b9c3d4]">
          {loadError ? (
            <div className="rounded-xl border border-red-400/30 bg-red-950/30 px-5 py-3 text-red-200">
              {loadError}
            </div>
          ) : (
            <div className="inline-flex items-center gap-2.5 rounded-full border border-white/12 bg-[#080c16]/80 px-5 py-2.5 backdrop-blur-md">
              <Sparkles className="h-4 w-4 animate-pulse text-[#e4b363]" />
              <span>正在编织 144 颗双界星辰与 18 条跨界光弧…</span>
            </div>
          )}
        </div>
      )}

      {/* Top-Left Museum Telemetry & Shortest Path Finder */}
      {graph && (
        <section className="pointer-events-none fixed left-6 top-[78px] z-20 flex w-[328px] flex-col gap-2.5">
          <div
            data-testid="universe-stats"
            className="pointer-events-auto flex items-center justify-between rounded-2xl border border-white/12 bg-[#070b15]/80 px-4 py-2.5 backdrop-blur-xl"
          >
            <div>
              <div className="text-[11px] tracking-[0.14em] text-[#7c89a0]">双界全息坐标宇宙</div>
              <div className="mt-0.5 font-mono text-[12.5px] text-[#f5f2eb]">
                6 大主义 · <span className="text-[#e4b363]">{graph.nodes.length}</span> 节点 ·{' '}
                <span className="text-[#5ce1e6]">{graph.bridges.length}</span> 条星桥
              </div>
            </div>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10.5px] ${
                horizonWorld === 'sky'
                  ? 'border-[#e4b363]/40 bg-[#e4b363]/14 text-[#f6dfb2]'
                  : 'border-[#5ce1e6]/40 bg-[#5ce1e6]/14 text-[#bff6fa]'
              }`}
            >
              {horizonWorld === 'sky' ? '↑ 星空视域' : '↓ 深海视域'}
            </span>
          </div>

          {/* Personal Coordinate Banner when D -> A Lab Result Exists */}
          {labResult && showPersonalProfile && (
            <div
              data-testid="universe-personal-badge"
              className="pointer-events-auto rounded-2xl border border-[#e4b363]/35 bg-[#080e1c]/86 p-3.5 shadow-[0_12px_40px_rgba(0,0,0,0.5)] backdrop-blur-xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10.5px] tracking-[0.14em] text-[#e4b363]">
                    ✦ 我的星海坐标灯塔已点亮
                  </div>
                  <div className="font-serif-display mt-0.5 text-[17px] font-bold text-[#f6f3ec]">
                    {labResult.archetypeTitle}
                  </div>
                  <div className="text-[11px] text-[#b9c3d4]/80">{labResult.archetypeTagline}</div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/lab')}
                  className="shrink-0 cursor-pointer rounded-lg border border-white/12 bg-white/6 px-2.5 py-1 text-[11px] text-[#bff6fa] transition hover:border-[#5ce1e6]/50"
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
                      className={`cursor-pointer rounded-full border px-2 py-0.5 text-[10.5px] transition ${
                        un.world === 'sky'
                          ? 'border-[#e4b363]/35 bg-[#e4b363]/12 text-[#f6dfb2] hover:border-[#e4b363]/70'
                          : 'border-[#5ce1e6]/35 bg-[#5ce1e6]/12 text-[#bff6fa] hover:border-[#5ce1e6]/70'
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
          <div className="pointer-events-auto overflow-hidden rounded-2xl border border-white/12 bg-[#070b15]/84 backdrop-blur-xl">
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
              <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#f5f2eb]">
                <GitBranch className="h-3.5 w-3.5 text-[#5ce1e6]" />
                <span>思想最短路径寻路</span>
              </span>
              <span className="text-[11px] text-[#7c89a0]">
                {activePath ? `已亮起 ${activePath.steps.length} 跳` : pathPanelOpen ? '收起' : '展开'}
              </span>
            </button>

            {pathPanelOpen && (
              <div className="thin-scroll max-h-[calc(100vh-295px)] space-y-2.5 overflow-y-auto border-t border-white/10 p-3.5">
                <div>
                  <div className="mb-1.5 text-[10.5px] tracking-[0.12em] text-[#7c89a0]">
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
                            ? 'border-[#5ce1e6]/55 bg-[#5ce1e6]/14 text-[#ebfdff]'
                            : 'border-white/10 bg-white/4 text-[#dce3ef] hover:border-white/25 hover:bg-white/8'
                        }`}
                      >
                        <div className="text-[12px] font-medium">{cp.title}</div>
                        <div className="mt-0.5 text-[10.5px] text-[#7c89a0]">{cp.subtitle}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom From/To selectors */}
                <div className="space-y-2 border-t border-white/8 pt-2.5">
                  <div className="flex items-center justify-between text-[10.5px] text-[#7c89a0]">
                    <span>自定义起止星辰</span>
                    <button
                      type="button"
                      onClick={() => {
                        const tmp = fromNodeId;
                        setFromNodeId(toNodeId);
                        setToNodeId(tmp);
                        if (pathActive) setPathActive(true);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 text-[#bff6fa] hover:underline"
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
                    className="w-full rounded-lg border border-white/12 bg-[#040812] px-2.5 py-1.5 text-[12px] text-[#f5f2eb] outline-none focus:border-[#5ce1e6]/60"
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
                    className="w-full rounded-lg border border-white/12 bg-[#040812] px-2.5 py-1.5 text-[12px] text-[#f5f2eb] outline-none focus:border-[#e4b363]/60"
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
                      className="flex-1 cursor-pointer rounded-lg border border-[#5ce1e6]/45 bg-[#5ce1e6]/16 py-1.5 text-[12px] font-medium text-[#bff6fa] transition hover:bg-[#5ce1e6]/25"
                    >
                      点亮思想链路
                    </button>
                    {pathActive && (
                      <button
                        type="button"
                        onClick={() => setPathActive(false)}
                        className="cursor-pointer rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-[12px] text-[#b9c3d4] hover:text-white"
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
                              ? 'border-[#e4b363]/45 bg-[#e4b363]/12 text-[#f6dfb2]'
                              : 'border-white/8 bg-white/3 text-[#b9c3d4] hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-medium text-[#f5f2eb]">
                              {i + 1}. → {toName}
                            </span>
                            {step.kind === 'bridge' && (
                              <span className="rounded bg-[#e4b363]/20 px-1.5 py-0.5 text-[9.5px] text-[#f6dfb2]">
                                跨界星桥
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[10.5px] opacity-80">{step.label}</div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Interactive Star-Bridge Directory Accordion */}
          <div className="pointer-events-auto overflow-hidden rounded-2xl border border-white/12 bg-[#070b15]/84 backdrop-blur-xl">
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
              <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#f5f2eb]">
                <Sparkles className="h-3.5 w-3.5 text-[#e4b363]" />
                <span>跨界星桥导览（{graph.bridges.length}）</span>
              </span>
              <span className="text-[11px] text-[#7c89a0]">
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
                  <div className="mb-1.5 text-[10.5px] tracking-[0.12em] text-[#e4b363]">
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
                              ? 'border-[#e4b363]/70 bg-[#e4b363]/16 text-[#f6f3ec]'
                              : 'border-white/10 bg-white/4 text-[#dce3ef] hover:border-white/25 hover:bg-white/8'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[12px] font-medium">
                            <span>
                              {fNode.title} {br.bidirectional ? '⇄' : '→'} {tNode.title}
                            </span>
                            {br.bidirectional && (
                              <span className="shrink-0 rounded bg-[#e4b363]/20 px-1.5 py-0.5 text-[9.5px] text-[#f6dfb2]">
                                双向共振
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 truncate text-[10.5px] text-[#7c89a0]">
                            {br.relation}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-white/8 pt-2.5">
                  <div className="mb-1.5 text-[10.5px] tracking-[0.12em] text-[#5ce1e6]">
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
                              ? 'border-[#5ce1e6]/70 bg-[#5ce1e6]/16 text-[#ebfdff]'
                              : 'border-white/10 bg-white/4 text-[#dce3ef] hover:border-white/25 hover:bg-white/8'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[12px] font-medium">
                            <span>
                              {fNode.title} {br.bidirectional ? '⇄' : '→'} {tNode.title}
                            </span>
                            <span className="shrink-0 text-[10px] text-[#7c89a0]">
                              {br.fromWorld === 'sky' ? '星空同界' : '深海同界'}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-[10.5px] text-[#7c89a0]">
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

      {/* Bottom-Left Camera Presets & Profile Toggle */}
      <nav
        aria-label="三维视角预设"
        className="pointer-events-auto fixed bottom-5 left-6 z-20 flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/12 bg-[#070b15]/82 p-1.5 backdrop-blur-xl"
      >
        <button
          type="button"
          data-testid="preset-overview"
          onClick={() => {
            setActivePreset('overview');
            issueCamera({ kind: 'overview' });
          }}
          className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-[12px] transition ${
            activePreset === 'overview'
              ? 'bg-white/15 text-[#f5f2eb]'
              : 'text-[#b9c3d4] hover:bg-white/6 hover:text-white'
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
          <span>全景双界</span>
        </button>

        <button
          type="button"
          data-testid="preset-sky"
          onClick={() => {
            setActivePreset('sky');
            issueCamera({ kind: 'sky' });
          }}
          className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-[12px] transition ${
            activePreset === 'sky'
              ? 'border border-[#e4b363]/40 bg-[#e4b363]/16 text-[#f6dfb2]'
              : 'text-[#b9c3d4] hover:bg-white/6 hover:text-white'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 text-[#e4b363]" />
          <span>仰望星空</span>
        </button>

        <button
          type="button"
          data-testid="preset-sea"
          onClick={() => {
            setActivePreset('sea');
            issueCamera({ kind: 'sea' });
          }}
          className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-[12px] transition ${
            activePreset === 'sea'
              ? 'border border-[#5ce1e6]/40 bg-[#5ce1e6]/16 text-[#bff6fa]'
              : 'text-[#b9c3d4] hover:bg-white/6 hover:text-white'
          }`}
        >
          <Waves className="h-3.5 w-3.5 text-[#5ce1e6]" />
          <span>潜入深海</span>
        </button>

        <button
          type="button"
          data-testid="preset-bridges"
          onClick={() => {
            setActivePreset('bridges');
            issueCamera({ kind: 'bridges' });
          }}
          className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-[12px] transition ${
            activePreset === 'bridges'
              ? 'bg-white/15 text-[#f5f2eb]'
              : 'text-[#b9c3d4] hover:bg-white/6 hover:text-white'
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
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-[12px] transition ${
              showPersonalProfile
                ? 'border-[#e4b363]/55 bg-[#e4b363]/20 text-[#f6dfb2]'
                : 'border-white/12 bg-white/5 text-[#b9c3d4] hover:text-white'
            }`}
          >
            <span>✦ 我的坐标</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate('/lab')}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-[#5ce1e6]/35 bg-[#5ce1e6]/12 px-3 text-[12px] text-[#bff6fa] transition hover:bg-[#5ce1e6]/22"
          >
            <span>◈ 测出个人坐标</span>
          </button>
        )}
      </nav>

      {/* Bottom Historical Timeline Scrubber (shifts safely left when right Card Drawer is open) */}
      {graph && (
        <div
          className={`pointer-events-auto fixed bottom-5 z-20 flex w-[410px] items-center gap-3 rounded-2xl border border-white/12 bg-[#070b15]/84 px-4 py-2.5 backdrop-blur-xl transition-all duration-300 ${
            selectedUniverseNode
              ? compact
                ? 'right-[444px]'
                : 'right-[500px]'
              : selectedBridgeData
                ? 'right-[448px]'
                : 'right-6'
          }`}
        >
          <button
            type="button"
            data-testid="timeline-toggle"
            aria-label={timelinePlaying ? '暂停时间轴' : '播放思想时间轴'}
            onClick={handleTogglePlayTimeline}
            className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-xl border border-[#e4b363]/35 bg-[#e4b363]/14 text-[#f6dfb2] transition hover:bg-[#e4b363]/25"
          >
            {timelinePlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1 font-medium text-[#f5f2eb]">
                <History className="h-3 w-3 text-[#e4b363]" />
                <span>{formatHistoricalYear(activeYear)}</span>
                <span className="text-[#7c89a0]">· {activeEra.shortLabel}</span>
              </span>
              <span data-testid="timeline-unlocked-count" className="font-mono text-[#5ce1e6]">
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
              className="mt-1 h-1.5 w-full cursor-pointer accent-[#e4b363]"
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
              className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-xl border border-white/12 bg-white/5 text-[#b9c3d4] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Selected Star-Bridge Dual-World Dialogue Card */}
      {selectedBridgeData && !selectedUniverseNode && (
        <aside
          data-testid="bridge-dialogue-card"
          className="fixed bottom-5 right-3 top-[78px] z-30 flex w-[424px] flex-col overflow-hidden rounded-2xl border border-white/14 border-t-2 border-t-[#e4b363]/70 bg-[#0b0f1a]/93 shadow-[-20px_20px_70px_rgba(0,0,0,0.68)] backdrop-blur-2xl"
        >
          <div className="shrink-0 border-b border-white/8 px-5 pb-3.5 pt-4">
            <div className="flex items-center justify-between">
              <span className="rounded-full border border-[#e4b363]/45 bg-[#e4b363]/14 px-2.5 py-0.5 text-[11px] text-[#f6dfb2]">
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
                className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg border border-white/10 bg-white/5 text-[#b9c3d4] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h2 className="font-serif-display mt-2.5 text-[21px] font-bold leading-snug text-[#f5f2eb]">
              {selectedBridgeData.fromNode.title}{' '}
              <span className="text-[#5ce1e6]">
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
                  ? 'border-[#e4b363]/35 bg-[#e4b363]/[0.07]'
                  : 'border-[#5ce1e6]/35 bg-[#5ce1e6]/[0.07]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span
                  className={
                    selectedBridgeData.fromNode.world === 'sky'
                      ? 'text-[#f6dfb2]'
                      : 'text-[#bff6fa]'
                  }
                >
                  {selectedBridgeData.fromNode.world === 'sky' ? '↑ 星空 · ' : '↓ 深海 · '}
                  {selectedBridgeData.fromNode.ismTitle}
                </span>
                <button
                  type="button"
                  data-testid="bridge-open-from-node"
                  onClick={() => handleSelectNode(selectedBridgeData.fromNode.id)}
                  className="inline-flex cursor-pointer items-center gap-1 text-[#f5f2eb] underline decoration-white/25 underline-offset-2 hover:text-[#e4b363]"
                >
                  <span>展开完整节点卡片</span>
                  <ExternalLink className="h-3 w-3" />
                </button>
              </div>
              <div className="font-serif-display mt-1.5 text-[18px] font-bold text-[#f5f2eb]">
                {selectedBridgeData.fromNode.title}
              </div>
              <div className="text-[11px] uppercase tracking-[0.06em] text-[#7c89a0]">
                {selectedBridgeData.fromNode.enTitle}
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-[#dce3ef]">
                {selectedBridgeData.fromNode.rawNode.definition}
              </p>
            </div>

            {/* Cross-World Tension Placard */}
            <div className="rounded-2xl border border-white/14 bg-gradient-to-r from-[#e4b363]/10 via-white/[0.04] to-[#5ce1e6]/10 px-4 py-3 text-center">
              <div className="text-[10.5px] tracking-[0.16em] text-[#7c89a0]">双界核心张力与回响</div>
              <div className="font-serif-display mt-1 text-[14.5px] font-semibold leading-relaxed text-[#f6f3ec]">
                {selectedBridgeData.bridge.relation}
              </div>
              {selectedBridgeData.bridge.reverseRelation && (
                <div className="mt-1.5 border-t border-white/8 pt-1.5 text-[12px] text-[#bff6fa]">
                  反向回响：{selectedBridgeData.bridge.reverseRelation}
                </div>
              )}
            </div>

            {/* Endpoint 2 Card */}
            <div
              className={`rounded-2xl border p-4 ${
                selectedBridgeData.toNode.world === 'sky'
                  ? 'border-[#e4b363]/35 bg-[#e4b363]/[0.07]'
                  : 'border-[#5ce1e6]/35 bg-[#5ce1e6]/[0.07]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span
                  className={
                    selectedBridgeData.toNode.world === 'sky'
                      ? 'text-[#f6dfb2]'
                      : 'text-[#bff6fa]'
                  }
                >
                  {selectedBridgeData.toNode.world === 'sky' ? '↑ 星空 · ' : '↓ 深海 · '}
                  {selectedBridgeData.toNode.ismTitle}
                </span>
                <button
                  type="button"
                  data-testid="bridge-open-to-node"
                  onClick={() => handleSelectNode(selectedBridgeData.toNode.id)}
                  className="inline-flex cursor-pointer items-center gap-1 text-[#f5f2eb] underline decoration-white/25 underline-offset-2 hover:text-[#5ce1e6]"
                >
                  <span>展开完整节点卡片</span>
                  <ExternalLink className="h-3 w-3" />
                </button>
              </div>
              <div className="font-serif-display mt-1.5 text-[18px] font-bold text-[#f5f2eb]">
                {selectedBridgeData.toNode.title}
              </div>
              <div className="text-[11px] uppercase tracking-[0.06em] text-[#7c89a0]">
                {selectedBridgeData.toNode.enTitle}
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-[#dce3ef]">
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
              className="flex-1 cursor-pointer rounded-xl border border-[#5ce1e6]/45 bg-[#5ce1e6]/16 py-2 text-[12px] font-medium text-[#bff6fa] transition hover:bg-[#5ce1e6]/25"
            >
              设为最短路径起止
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePreset('bridges');
                issueCamera({ kind: 'bridges' });
              }}
              className="cursor-pointer rounded-xl border border-white/12 bg-white/6 px-3.5 py-2 text-[12px] text-[#dce3ef] hover:bg-white/12"
            >
              星桥海平视角
            </button>
          </div>
        </aside>
      )}

      {/* Selected Hub Floating Quick Card */}
      {selectedHubData && !selectedUniverseNode && (
        <aside className="fixed right-6 top-[78px] z-20 w-[340px] rounded-2xl border border-white/14 bg-[#0b0f1a]/90 p-5 shadow-2xl backdrop-blur-2xl">
          <div className="flex items-start justify-between">
            <div>
              <span
                className={`inline-block rounded-full border px-2.5 py-0.5 text-[10.5px] ${
                  selectedHubData.ism.world === 'sky'
                    ? 'border-[#e4b363]/40 bg-[#e4b363]/14 text-[#f6dfb2]'
                    : 'border-[#5ce1e6]/40 bg-[#5ce1e6]/14 text-[#bff6fa]'
                }`}
              >
                {selectedHubData.hub.subtitle}
              </span>
              <h2 className="font-serif-display mt-2 text-2xl font-bold text-[#f5f2eb]">
                {selectedHubData.ism.title}
              </h2>
              <p className="mt-0.5 text-[11px] uppercase tracking-[0.12em] text-[#7c89a0]">
                {selectedHubData.ism.enTitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedHubIsmId(null)}
              className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg border border-white/10 bg-white/5 text-[#b9c3d4] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-3 text-[13px] leading-relaxed text-[#dce3ef]">{selectedHubData.ism.summary}</p>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => navigate(`/${selectedHubData.ism.world}/${selectedHubData.ism.id}`)}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 py-2 text-[12px] text-[#f5f2eb] transition hover:bg-white/15"
            >
              <span>主视界</span>
              <ExternalLink className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => navigate(`/${selectedHubData.ism.world}/${selectedHubData.ism.id}/graph`)}
              className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2 text-[12px] font-medium transition ${
                selectedHubData.ism.world === 'sky'
                  ? 'border-[#e4b363]/50 bg-[#e4b363]/16 text-[#f6dfb2] hover:bg-[#e4b363]/26'
                  : 'border-[#5ce1e6]/50 bg-[#5ce1e6]/16 text-[#bff6fa] hover:bg-[#5ce1e6]/26'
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
          topOffsetClass="top-[78px]"
          extraActionBar={
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setFromNodeId(selectedUniverseNode.id);
                  setPathPanelOpen(true);
                  setPathActive(true);
                }}
                className="cursor-pointer rounded-lg border border-white/12 bg-white/6 px-2.5 py-1 text-[11px] text-[#b9c3d4] transition hover:border-[#5ce1e6]/50 hover:text-[#bff6fa]"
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
                className="cursor-pointer rounded-lg border border-white/12 bg-white/6 px-2.5 py-1 text-[11px] text-[#b9c3d4] transition hover:border-[#e4b363]/50 hover:text-[#f6dfb2]"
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
                className={`ml-auto inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] transition ${
                  selectedUniverseNode.world === 'sky'
                    ? 'border-[#e4b363]/40 bg-[#e4b363]/14 text-[#f6dfb2] hover:bg-[#e4b363]/24'
                    : 'border-[#5ce1e6]/40 bg-[#5ce1e6]/14 text-[#bff6fa] hover:bg-[#5ce1e6]/24'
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
