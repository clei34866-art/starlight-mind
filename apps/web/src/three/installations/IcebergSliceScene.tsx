import { useCallback, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  COPPERPLATE_DEFAULTS,
  setCopperplateDim,
  setCopperplateEmissive,
  setCopperplateHighlight,
  setCopperplateSignalColor,
} from '../copperplate/copperplateShader';
import {
  CopperplateViewport,
  type CopperplateSceneHooks,
  type CopperplateSceneSetupContext,
  type SpatialAnnotation,
} from '../copperplate/CopperplateViewport';
import { loadCopperplateModel } from '../copperplate/loadCopperplateModel';
import { experimentSfx } from '../experiments/soundFx';
import { InstallationFrame } from './InstallationFrame';
import type {
  InstallationCommonProps,
  InstallationPartInfo,
  TeachingNote,
  TourStop,
} from './types';

type TopologyMode = 'first' | 'second';

const DEFENSE_LIST = [
  {
    id: 'repression',
    name: '压抑（Repression）',
    desc: '将引发焦虑的冲动挡在水线之下，阻断其直接进入意识层。',
  },
  {
    id: 'projection',
    name: '投射（Projection）',
    desc: '将本我中不被自我接纳的冲动归因于外部他人。',
  },
  {
    id: 'sublimation',
    name: '升华（Sublimation）',
    desc: '把原始驱力转化为审美创造、求知或社会文化建设。',
  },
  {
    id: 'rationalization',
    name: '合理化（Rationalization）',
    desc: '以体面的理性理由掩饰难以直面的真实动机。',
  },
] as const;

const PARTS: InstallationPartInfo[] = [
  {
    id: 'conscious',
    label: '水上 · 意识峰顶',
    concept: '第一拓扑：意识层',
    explanation: '只占整座冰山露出水面的极小一角，对应此刻正清晰知觉并可口头表达的心智内容。',
    nodeSlug: 'unconscious',
    cameraPos: [2.85, 2.25, 3.15],
    cameraTarget: [0.0, 1.56, 0.0],
  },
  {
    id: 'waterline',
    label: '水线 · 梦与审查阈值',
    concept: '显隐梦与审查机制',
    explanation: '水面边界象征潜意识材料升入意识前经过的筛选与伪装——梦的凝缩与移置正发生于此边界。',
    nodeSlug: 'dream-work',
    cameraPos: [3.35, 1.75, 3.45],
    cameraTarget: [0.0, 1.24, 0.0],
  },
  {
    id: 'unconscious',
    label: '水下 · 潜意识深基',
    concept: '潜意识驱动',
    explanation: '冰山主体深藏海底，保存被压抑的记忆、创伤情结与原初欲望，虽不可直接自省却持续牵引行为。',
    nodeSlug: 'unconscious',
    cameraPos: [3.25, 0.72, 3.55],
    cameraTarget: [0.0, 0.65, 0.0],
  },
  {
    id: 'id-ego-superego',
    label: '本我 / 自我 / 超我核心',
    concept: '第二拓扑三维冲突',
    explanation: '1923 年弗洛伊德提出第二拓扑：本我遵循快乐原则，超我代表内化道德规范，自我在三者张力中遵循现实原则协调。',
    nodeSlug: 'id-ego-superego',
    cameraPos: [2.95, 1.48, 3.45],
    cameraTarget: [0.0, 1.02, 0.0],
  },
  {
    id: 'defense-ring',
    label: '防御机制环带',
    concept: '心理防御机制',
    explanation: '安娜·弗洛伊德于 1936 年系统梳理：自我在本我冲动与超我谴责交锋处启动压抑、投射或升华等防线。',
    nodeSlug: 'defense-mechanisms',
    cameraPos: [3.1, 1.35, 3.25],
    cameraTarget: [0.0, 1.04, 0.0],
  },
];

const TOUR_STOPS: TourStop[] = [
  {
    title: '露出的微末一角：意识层',
    narration: '水线之上可见的雪峰只是意识；先指出处说明：冰山图示源于费希纳启发并由后世教材普及（具体定型年份：待人工核对）。',
    partId: 'conscious',
    cameraPos: [2.85, 2.25, 3.15],
    cameraTarget: [0.0, 1.56, 0.0],
    durationSec: 9,
  },
  {
    title: '穿越水线：前意识与梦的边界',
    narration: '拖动剖切深度环从水面向下推进，日常可回想的前意识逐渐过渡至阻隔审查的梦之边界。',
    partId: 'waterline',
    cameraPos: [3.35, 1.75, 3.45],
    cameraTarget: [0.0, 1.24, 0.0],
    durationSec: 9,
  },
  {
    title: '解剖内心三重结构（1923）',
    narration: '切入第二拓扑视角：水下深核是盲目的本我（Id），贯穿水线的中央浑仪球是自我（Ego），顶冠是超我（Superego）。',
    partId: 'id-ego-superego',
    cameraPos: [2.95, 1.48, 3.45],
    cameraTarget: [0.0, 1.02, 0.0],
    durationSec: 9,
  },
  {
    title: '冲突交界处的防御环带',
    narration: '黄铜机械挡板环标示自我在内在冲突爆发前的应对策略：从打回本我冲动的压抑，到跃升水面的升华。',
    partId: 'defense-ring',
    cameraPos: [3.1, 1.35, 3.25],
    cameraTarget: [0.0, 1.04, 0.0],
    durationSec: 9,
  },
];

function tagObjectTree(obj: THREE.Object3D, partId: string, buckets: Map<string, THREE.Object3D[]>) {
  obj.traverse((child) => {
    child.userData.partId = partId;
  });
  const arr = buckets.get(partId) ?? [];
  arr.push(obj);
  buckets.set(partId, arr);
}

export default function IcebergSliceScene({
  ism,
  copperplateWorld,
  webglAvailable,
  onWebGLUnavailable,
  onOpenNodeSlug,
  onOpenExperiment,
}: InstallationCommonProps) {
  const [exploded, setExploded] = useState(true);
  const [topology, setTopology] = useState<TopologyMode>('second');
  const [sliceDepth, setSliceDepth] = useState(46);
  const [activeDefense, setActiveDefense] = useState<string>('repression');
  const [activePartId, setActivePartId] = useState<string | null>('id-ego-superego');
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [fps, setFps] = useState<number | null>(null);
  const [renderTrigger, setRenderTrigger] = useState(0);
  const [teachingNote, setTeachingNote] = useState<TeachingNote>({
    title: '第二拓扑 · 本我 / 自我 / 超我联动',
    body: '拖动剖切滑杆可从水面下探至潜意识深层；「冰山」可视化系费希纳启发下的经典教学隐喻，并非弗洛伊德原著唯一物理绘图（定型年份：待人工核对）。',
    nodeSlug: 'id-ego-superego',
  });

  const soundEnabledRef = useRef(false);
  soundEnabledRef.current = soundEnabled;

  const sceneStateRef = useRef({
    exploded: true,
    topology: 'second' as TopologyMode,
    sliceDepth: 46,
    activeDefense: 'repression',
    activePartId: 'id-ego-superego' as string | null,
  });

  sceneStateRef.current.exploded = exploded;
  sceneStateRef.current.topology = topology;
  sceneStateRef.current.sliceDepth = sliceDepth;
  sceneStateRef.current.activeDefense = activeDefense;
  sceneStateRef.current.activePartId = activePartId;

  const callbacksRef = useRef({ onOpenNodeSlug });
  callbacksRef.current.onOpenNodeSlug = onOpenNodeSlug;

  const handleSelectPart = useCallback(
    (partId: string, openDrawer = false) => {
      const part = PARTS.find((p) => p.id === partId);
      if (!part) return;
      setActivePartId(partId);
      setTeachingNote({
        title: `${part.label} · ${part.concept}`,
        body: part.explanation,
        nodeSlug: part.nodeSlug,
      });
      if (openDrawer) onOpenNodeSlug(part.nodeSlug);
      setRenderTrigger((k) => k + 1);
    },
    [onOpenNodeSlug],
  );

  const handleTourStepChange = useCallback((stop: TourStop | null) => {
    if (!stop) return;
    setActivePartId(stop.partId);
    if (stop.partId === 'id-ego-superego') setTopology('second');
    const part = PARTS.find((p) => p.id === stop.partId);
    setTeachingNote({
      title: stop.title,
      body: stop.narration,
      nodeSlug: part?.nodeSlug ?? 'unconscious',
    });
    setRenderTrigger((k) => k + 1);
  }, []);

  const setupScene = useCallback(
    ({ scene, requestRender }: CopperplateSceneSetupContext): CopperplateSceneHooks => {
      let disposed = false;
      let loadedDispose: (() => void) | null = null;
      const partGroups = new Map<string, THREE.Object3D[]>();
      const stageObjs: THREE.Object3D[] = [];

      let scanRing: THREE.Object3D | undefined;
      let hullLeft: THREE.Object3D | undefined;
      let hullRight: THREE.Object3D | undefined;
      let coreId: THREE.Object3D | undefined;
      let coreEgo: THREE.Object3D | undefined;
      let coreSuperego: THREE.Object3D | undefined;
      let defenseRing: THREE.Object3D | undefined;

      // Dynamic impulse particles showing Repression (bounced at waterline) vs Sublimation (soaring above peak)
      const impulseBeads: Array<{ mesh: THREE.Mesh; phase: number; angle: number }> = [];
      for (let i = 0; i < 6; i += 1) {
        const bGeo = new THREE.SphereGeometry(0.028, 10, 8);
        const bMat = new THREE.MeshBasicMaterial({
          color: '#E0635A',
          transparent: true,
          opacity: 0.85,
        });
        const bead = new THREE.Mesh(bGeo, bMat);
        scene.add(bead);
        impulseBeads.push({ mesh: bead, phase: i / 6, angle: (i / 6) * Math.PI * 2 });
      }

      void loadCopperplateModel('/models/inst-psychoanalysis.glb', copperplateWorld)
        .then((res) => {
          if (disposed) {
            res.dispose();
            return;
          }
          loadedDispose = res.dispose;
          scene.add(res.root);

          for (const [pid, list] of res.parts.entries()) {
            if (pid === 'stage') {
              stageObjs.push(...list);
              continue;
            }
            partGroups.set(pid, [...list]);
          }

          scanRing = res.byName.get('anim_scan_ring');
          hullLeft = res.byName.get('anim_hull_left');
          hullRight = res.byName.get('anim_hull_right');
          coreId = res.byName.get('anim_core_id');
          coreEgo = res.byName.get('anim_core_ego_noedge');
          coreSuperego = res.byName.get('anim_core_superego');
          defenseRing = res.byName.get('anim_defense_ring');

          if (scanRing) {
            tagObjectTree(scanRing, 'waterline', partGroups);
            setCopperplateSignalColor(scanRing, '#9DE2DC');
          }
          if (hullLeft) tagObjectTree(hullLeft, 'unconscious', partGroups);
          if (hullRight) tagObjectTree(hullRight, 'unconscious', partGroups);
          if (coreId) {
            tagObjectTree(coreId, 'id-ego-superego', partGroups);
            setCopperplateSignalColor(coreId, '#E0635A');
          }
          if (coreEgo) {
            tagObjectTree(coreEgo, 'id-ego-superego', partGroups);
            setCopperplateSignalColor(coreEgo, '#9DE2DC');
          }
          if (coreSuperego) {
            tagObjectTree(coreSuperego, 'id-ego-superego', partGroups);
            setCopperplateSignalColor(coreSuperego, '#F5C76A');
          }
          if (defenseRing) tagObjectTree(defenseRing, 'defense-ring', partGroups);

          requestRender();
        })
        .catch(() => {});

      let explodeT = 1;

      return {
        update: (dt, elapsed) => {
          const st = sceneStateRef.current;

          stageObjs.forEach((o) => setCopperplateDim(o, 0.52));

          const targetExp = st.exploded ? 1 : 0;
          explodeT += (targetExp - explodeT) * Math.min(1, dt * 6);
          if (hullLeft) hullLeft.position.x = -0.54 - explodeT * 0.56;
          if (hullRight) hullRight.position.x = 0.54 + explodeT * 0.56;

          // Sliding depth scan plane ring (0% top peak -> 100% abyssal base)
          if (scanRing) {
            const scanY = 1.9 - (st.sliceDepth / 100) * 1.66;
            scanRing.position.y += (scanY - scanRing.position.y) * Math.min(1, dt * 8);
            scanRing.rotation.y += dt * 0.28;
          }

          const isSecond = st.topology === 'second';
          if (coreId) {
            coreId.visible = isSecond;
            coreId.rotation.y += dt * 0.55;
            setCopperplateEmissive(coreId, st.sliceDepth >= 50 ? 1.15 : 0.72);
          }
          if (coreEgo) {
            coreEgo.visible = isSecond;
            coreEgo.rotation.y -= dt * 0.45;
            coreEgo.rotation.x = Math.sin(elapsed * 0.7) * 0.14;
          }
          if (coreSuperego) {
            coreSuperego.visible = isSecond;
            coreSuperego.rotation.y += dt * 0.35;
            setCopperplateEmissive(coreSuperego, st.sliceDepth < 35 ? 1.15 : 0.65);
          }

          if (defenseRing) {
            defenseRing.visible = isSecond;
            defenseRing.rotation.y += dt * (st.activeDefense === 'repression' ? 0.5 : 0.25);
          }

          // Animated defense impulse trajectories
          const tSafe = Math.max(0, elapsed);
          for (const ib of impulseBeads) {
            const mat = ib.mesh.material as THREE.MeshBasicMaterial;
            if (!isSecond) {
              ib.mesh.visible = false;
              continue;
            }
            ib.mesh.visible = true;
            const p = (((tSafe * 0.48 + ib.phase) % 1) + 1) % 1;
            const ang = ib.angle + elapsed * 0.2;
            if (st.activeDefense === 'sublimation') {
              mat.color.set('#9DE2DC');
              const y = 0.48 + p * 1.46;
              const rad = 0.26 * (1 - p * 0.6);
              ib.mesh.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
              mat.opacity = Math.sin(p * Math.PI) * 0.9;
            } else if (st.activeDefense === 'projection') {
              mat.color.set('#F5C76A');
              const rad = 0.22 + p * 1.1;
              const y = 0.55 + Math.sin(p * Math.PI * 0.6) * 0.68;
              ib.mesh.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
              mat.opacity = (1 - p) * 0.85;
            } else {
              // Repression / Rationalization: impulse surges upward then hits 1.04 baffle & drops back down
              mat.color.set('#E0635A');
              const bounce = p < 0.55 ? p / 0.55 : 1 - (p - 0.55) / 0.45;
              const y = 0.46 + bounce * 0.56;
              const rad = 0.24 + bounce * 0.2;
              ib.mesh.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
              mat.opacity = 0.4 + bounce * 0.55;
            }
          }

          for (const [id, objs] of partGroups.entries()) {
            const active = st.activePartId === id;
            for (const o of objs) {
              setCopperplateHighlight(o, active);
            }
          }
        },
        onHoverPart: () => {},
        onClickPart: (partId) => {
          const part = PARTS.find((p) => p.id === partId);
          if (!part) return;
          setActivePartId(partId);
          setTeachingNote({
            title: `${part.label} · ${part.concept}`,
            body: part.explanation,
            nodeSlug: part.nodeSlug,
          });
          callbacksRef.current.onOpenNodeSlug(part.nodeSlug);
        },
        dispose: () => {
          disposed = true;
          loadedDispose?.();
          for (const ib of impulseBeads) {
            ib.mesh.geometry.dispose();
            (ib.mesh.material as THREE.Material).dispose();
          }
        },
      };
    },
    [copperplateWorld],
  );

  const activePart = PARTS.find((p) => p.id === activePartId) ?? PARTS[3];
  const depthZone =
    sliceDepth < 28
      ? '水上意识层（Conscious）· 此刻可直觉觉察的思维表层'
      : sliceDepth < 48
        ? '水线与前意识边界（Preconscious / 梦境审查阈值）'
        : '深海潜意识区（Unconscious）· 压抑情结与本我驱动力之海';
  const currentDefense = DEFENSE_LIST.find((d) => d.id === activeDefense) ?? DEFENSE_LIST[0];

  const annotations = useMemo<SpatialAnnotation[]>(() => {
    return [
      {
        id: 'ice-superego',
        worldPos: [-0.24, 1.84, -0.05],
        label: topology === 'second' ? '超我 Superego / 意识峰' : '意识层（约 15%）',
        sublabel: '理想规范与清醒表层认知',
        tone: 'gold',
        visible: true,
      },
      {
        id: 'ice-ego',
        worldPos: [1.12, 1.24, 0.0],
        label: topology === 'second' ? '自我 Ego · 浑仪协调' : `水线扫描 ${sliceDepth}%`,
        sublabel: `当前策略：${currentDefense.name.split('（')[0]}`,
        tone: 'cyan',
        visible: true,
      },
      {
        id: 'ice-id',
        worldPos: [-0.32, 0.42, 0.15],
        label: topology === 'second' ? '本我 Id · 深海驱力核' : '潜意识深海（约 85%）',
        sublabel: '原初冲动与被压抑记忆之渊',
        tone: 'crimson',
        visible: true,
      },
    ];
  }, [topology, sliceDepth, currentDefense]);

  const viewportParams = useMemo(
    () => ({
      ...COPPERPLATE_DEFAULTS,
      bloomStrength: 0.34,
    }),
    [],
  );

  return (
    <InstallationFrame
      ism={ism}
      title="精神分析 · 冰山剖切"
      subtitle="第一拓扑（意识/前意识/潜意识）× 第二拓扑（本我/自我/超我）"
      sourceRef="Freud (1900; 1923) / Anna Freud (1936)"
      parts={PARTS}
      tourStops={TOUR_STOPS}
      activePartId={activePartId}
      exploded={exploded}
      webglAvailable={webglAvailable}
      fps={fps}
      teachingNote={teachingNote}
      linkedExperiment={{ id: 'hawthorne', label: '前往霍桑效应现场实验' }}
      stageTag={`${activePart.label} · 剖切深度 ${sliceDepth}%`}
      stageNotice={depthZone}
      soundEnabled={soundEnabled}
      onToggleSound={() => setSoundEnabled((s) => !s)}
      onToggleExplode={() => setExploded((v) => !v)}
      onSelectPart={handleSelectPart}
      onResetView={() => {
        setExploded(true);
        setActivePartId('id-ego-superego');
        setCameraResetNonce((n) => n + 1);
        setRenderTrigger((k) => k + 1);
      }}
      onOpenNodeSlug={onOpenNodeSlug}
      onOpenExperiment={onOpenExperiment}
      onTourStepChange={handleTourStepChange}
      viewport3D={
        <CopperplateViewport
          world={copperplateWorld}
          params={viewportParams}
          cameraPosition={activePart.cameraPos}
          cameraTarget={activePart.cameraTarget}
          cameraResetNonce={cameraResetNonce}
          annotations={annotations}
          renderTrigger={renderTrigger}
          ariaLabel="精神分析冰山剖切 3D 思想装置"
          testId="installation-viewport"
          setupScene={setupScene}
          onFpsSample={setFps}
          onWebGLUnavailable={onWebGLUnavailable}
        />
      }
      fallback2D={
        <svg viewBox="0 0 360 220" className="mx-auto h-52 w-full max-w-[380px]">
          <line x1="20" y1="78" x2="340" y2="78" stroke="#9DE2DC" strokeDasharray="4 4" strokeWidth="1.2" />
          <polygon points="180,18 142,78 218,78" fill="#10363D" stroke="#F5C76A" strokeWidth="1.5" />
          <polygon points="142,78 218,78 242,140 198,205 152,200 118,136" fill="#062029" stroke="#D9A441" strokeWidth="1.5" />
          <line
            x1="80"
            y1={20 + (sliceDepth / 100) * 182}
            x2="280"
            y2={20 + (sliceDepth / 100) * 182}
            stroke="#9DE2DC"
            strokeWidth="2"
          />
          <text x="180" y="64" textAnchor="middle" fill="#F2DCA8" fontSize="14">意识（约 15%）</text>
          <text x="180" y="102" textAnchor="middle" fill="#9DE2DC" fontSize="14">前意识 · 防御环带</text>
          <text x="180" y="160" textAnchor="middle" fill="#E8C47A" fontSize="14">潜意识与本我深核</text>
        </svg>
      }
      controls={
        <div className="space-y-3.5">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[14px]">
              <label htmlFor="iceberg-slice-slider" className="text-[var(--text-primary)]">
                拖动剖切水线深度
              </label>
              <span className="num text-[#9DE2DC]">{sliceDepth}%</span>
            </div>
            <input
              id="iceberg-slice-slider"
              data-testid="iceberg-slice-slider"
              type="range"
              min={0}
              max={100}
              value={sliceDepth}
              onChange={(e) => {
                const v = Number(e.target.value);
                setSliceDepth(v);
                setRenderTrigger((k) => k + 1);
                setTeachingNote({
                  title: v < 30 ? '第一拓扑：意识峰顶' : v < 50 ? '梦之审查边界' : '第一拓扑：深海潜意识',
                  body: depthZone,
                  nodeSlug: v < 50 ? 'dream-work' : 'unconscious',
                });
              }}
              className="h-2 w-full cursor-pointer accent-[var(--accent-gold)]"
            />
            <p className="mt-1 text-[14px] text-[var(--text-muted)]">{depthZone}</p>
          </div>

          <div>
            <div className="mb-1.5 text-[14px] text-[var(--text-primary)]">切换弗洛伊德拓扑模型</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(
                [
                  ['first', '第一拓扑：意识/前意识/潜意识'],
                  ['second', '第二拓扑：本我/自我/超我'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  data-testid={`iceberg-topo-${key}`}
                  onClick={() => {
                    setTopology(key);
                    setExploded(true);
                    setActivePartId(key === 'second' ? 'id-ego-superego' : 'unconscious');
                    experimentSfx.chimePulse(soundEnabledRef.current, key === 'second' ? 520 : 390);
                    setTeachingNote({
                      title: key === 'second' ? '第二拓扑：三重冲突' : '第一拓扑：深度层次',
                      body:
                        key === 'second'
                          ? '本我（快乐原则）与超我（道德审查）跨越深浅层碰撞，自我（现实原则）在交界处维持平衡。'
                          : '从可觉察的意识表层向下穿行，经历前意识储备，直抵无意识深层记忆。',
                      nodeSlug: key === 'second' ? 'id-ego-superego' : 'unconscious',
                    });
                    setRenderTrigger((k) => k + 1);
                  }}
                  className={`cursor-pointer rounded-[var(--radius-control)] border px-2.5 py-2 text-left text-[14px] transition ${
                    topology === key
                      ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--accent-gold-light)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[14px] text-[var(--text-primary)]">防御机制作用带</div>
            <div className="flex flex-wrap gap-1.5">
              {DEFENSE_LIST.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setActiveDefense(d.id);
                    setActivePartId('defense-ring');
                    experimentSfx.chimePulse(soundEnabledRef.current, 620);
                    setTeachingNote({
                      title: d.name,
                      body: d.desc,
                      nodeSlug: 'defense-mechanisms',
                    });
                  }}
                  className={`cursor-pointer rounded-[var(--radius-tag)] border px-2.5 py-1 text-[14px] transition ${
                    activeDefense === d.id
                      ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] text-[var(--accent-gold-light)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {d.name.split('（')[0]}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[14px] text-[var(--text-muted)]">{currentDefense.desc}</p>
          </div>
        </div>
      }
    />
  );
}
