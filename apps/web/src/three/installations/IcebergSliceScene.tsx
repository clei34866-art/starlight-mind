import { useCallback, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  COPPERPLATE_DEFAULTS,
  createEngravingLineMaterial,
  setCopperplateHighlight,
} from '../copperplate/copperplateShader';
import {
  CopperplateViewport,
  type CopperplateSceneHooks,
  type CopperplateSceneSetupContext,
} from '../copperplate/CopperplateViewport';
import { createEngravedMesh, tagPart } from '../copperplate/copperplateHelpers';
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
    cameraPos: [3.6, 2.2, 3.8],
    cameraTarget: [0, 0.6, 0],
  },
  {
    id: 'waterline',
    label: '水线 · 梦与审查阈值',
    concept: '显隐梦与审查机制',
    explanation: '水面边界象征潜意识材料升入意识前经过的筛选与伪装——梦的凝缩与移置正发生于此边界。',
    nodeSlug: 'dream-work',
    cameraPos: [4.2, 1.3, 4.1],
    cameraTarget: [0, 0, 0],
  },
  {
    id: 'unconscious',
    label: '水下 · 潜意识深基',
    concept: '潜意识驱动',
    explanation: '冰山主体深藏海底，保存被压抑的记忆、创伤情结与原初欲望，虽不可直接自省却持续牵引行为。',
    nodeSlug: 'unconscious',
    cameraPos: [4.2, -0.8, 4.4],
    cameraTarget: [0, -1.0, 0],
  },
  {
    id: 'id-ego-superego',
    label: '本我 / 自我 / 超我核心',
    concept: '第二拓扑三维冲突',
    explanation: '1923 年弗洛伊德提出第二拓扑：本我遵循快乐原则，超我代表内化道德规范，自我在三者张力中遵循现实原则协调。',
    nodeSlug: 'id-ego-superego',
    cameraPos: [3.4, 0.6, 3.8],
    cameraTarget: [0, -0.45, 0],
  },
  {
    id: 'defense-ring',
    label: '防御机制环带',
    concept: '心理防御机制',
    explanation: '安娜·弗洛伊德于 1936 年系统梳理：自我在本我冲动与超我谴责交锋处启动压抑、投射或升华等防线。',
    nodeSlug: 'defense-mechanisms',
    cameraPos: [3.8, 0.3, 4.0],
    cameraTarget: [0, -0.25, 0],
  },
];

const TOUR_STOPS: TourStop[] = [
  {
    title: '露出的微末一角：意识层',
    narration: '水线之上可见的雪峰只是意识；先指出处说明：冰山图示源于费希纳启发并由后世教材普及（具体定型年份：待人工核对）。',
    partId: 'conscious',
    cameraPos: [3.6, 2.2, 3.8],
    cameraTarget: [0, 0.6, 0],
    durationSec: 9,
  },
  {
    title: '穿越水线：前意识与梦的边界',
    narration: '拖动剖切深度环从水面向下推进，日常可回想的前意识逐渐过渡至阻隔审查的梦之边界。',
    partId: 'waterline',
    cameraPos: [4.2, 1.3, 4.1],
    cameraTarget: [0, 0, 0],
    durationSec: 9,
  },
  {
    title: '解剖内心三重结构（1923）',
    narration: '切入第二拓扑视角：水下深核是盲目的本我（Id），贯穿水线的中央菱柱是自我（Ego），顶冠是超我（Superego）。',
    partId: 'id-ego-superego',
    cameraPos: [3.4, 0.6, 3.8],
    cameraTarget: [0, -0.45, 0],
    durationSec: 9,
  },
  {
    title: '冲突交界处的防御环带',
    narration: '金色防御环标示自我在内在冲突爆发前的应对策略：从扭曲现实的压抑，到创造性的升华。',
    partId: 'defense-ring',
    cameraPos: [3.8, 0.3, 4.0],
    cameraTarget: [0, -0.25, 0],
    durationSec: 9,
  },
];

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
  const [fps, setFps] = useState<number | null>(null);
  const [renderTrigger, setRenderTrigger] = useState(0);
  const [teachingNote, setTeachingNote] = useState<TeachingNote>({
    title: '第二拓扑 · 本我 / 自我 / 超我联动',
    body: '拖动剖切滑杆可从水面下探至潜意识深层；「冰山」可视化系费希纳启发下的经典教学隐喻，并非弗洛伊德原著唯一物理绘图（定型年份：待人工核对）。',
    nodeSlug: 'id-ego-superego',
  });

  const sceneStateRef = useRef({
    exploded: true,
    topology: 'second' as TopologyMode,
    sliceDepth: 46,
    activePartId: 'id-ego-superego' as string | null,
    pendingFlyTo: null as { pos: [number, number, number]; target: [number, number, number] } | null,
  });

  sceneStateRef.current.exploded = exploded;
  sceneStateRef.current.topology = topology;
  sceneStateRef.current.sliceDepth = sliceDepth;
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
      sceneStateRef.current.pendingFlyTo = { pos: part.cameraPos, target: part.cameraTarget };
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
    sceneStateRef.current.pendingFlyTo = { pos: stop.cameraPos, target: stop.cameraTarget };
  }, []);

  const setupScene = useCallback(
    ({ scene, flyTo }: CopperplateSceneSetupContext): CopperplateSceneHooks => {
    const partGroups = new Map<string, THREE.Object3D[]>();
    const reg = (id: string, obj: THREE.Object3D) => {
      tagPart(obj, id);
      const arr = partGroups.get(id) ?? [];
      arr.push(obj);
      partGroups.set(id, arr);
    };

    // Left & right iceberg cutaway shells
    const leftShell = new THREE.Group();
    const rightShell = new THREE.Group();
    scene.add(leftShell, rightShell);

    const makeHalfIceberg = (sideSign: -1 | 1, parent: THREE.Group) => {
      // Top conscious peak
      const peakGeo = new THREE.ConeGeometry(0.92, 1.35, 6);
      const peak = createEngravedMesh(peakGeo, copperplateWorld, {
        partId: 'conscious',
        toneBias: 0.24,
        emissiveBoost: 0.14,
      });
      peak.position.set(sideSign * 0.22, 0.72, 0);
      peak.scale.set(0.55, 1, 0.92);
      parent.add(peak);
      reg('conscious', peak);

      // Submerged unconscious deep hull
      const deepGeo = new THREE.CylinderGeometry(1.12, 0.36, 2.15, 7);
      const deep = createEngravedMesh(deepGeo, copperplateWorld, {
        partId: 'unconscious',
        toneBias: -0.1,
      });
      deep.position.set(sideSign * 0.28, -1.12, 0);
      deep.scale.set(0.55, 1, 0.96);
      parent.add(deep);
      reg('unconscious', deep);
    };
    makeHalfIceberg(-1, leftShell);
    makeHalfIceberg(1, rightShell);

    // Translucent golden waterline octagon
    const waterGeo = new THREE.RingGeometry(1.15, 2.75, 24);
    const waterMat = createEngravingLineMaterial({ color: '#8FE0DC', opacity: 0.42 });
    const waterMesh = new THREE.Mesh(
      waterGeo,
      new THREE.MeshBasicMaterial({
        color: '#0D434A',
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    waterMesh.rotation.x = -Math.PI / 2;
    tagPart(waterMesh, 'waterline');
    const waterRing = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(
        Array.from({ length: 32 }, (_, i) => {
          const a = (i / 32) * Math.PI * 2;
          return new THREE.Vector3(Math.cos(a) * 2.75, 0, Math.sin(a) * 2.75);
        }),
      ),
      waterMat,
    );
    scene.add(waterMesh, waterRing);
    reg('waterline', waterMesh);

    // Dynamic horizontal slice laser ring
    const sliceRingPts = Array.from({ length: 48 }, (_, i) => {
      const a = (i / 48) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * 1.65, 0, Math.sin(a) * 1.65);
    });
    const sliceRing = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(sliceRingPts),
      createEngravingLineMaterial({ color: '#F2DCA8', opacity: 0.95 }),
    );
    scene.add(sliceRing);

    // Inner Second Topography Nested Cores
    const innerGroup = new THREE.Group();
    scene.add(innerGroup);

    const superegoCore = createEngravedMesh(
      new THREE.OctahedronGeometry(0.42, 0),
      copperplateWorld,
      { partId: 'id-ego-superego', toneBias: 0.25, emissiveBoost: 0.22 },
    );
    superegoCore.position.set(0, 0.36, 0);

    const egoCore = createEngravedMesh(new THREE.BoxGeometry(0.68, 0.72, 0.54), copperplateWorld, {
      partId: 'id-ego-superego',
      toneBias: 0.12,
      emissiveBoost: 0.16,
    });
    egoCore.position.set(0, -0.26, 0);

    const idCore = createEngravedMesh(
      new THREE.DodecahedronGeometry(0.58, 0),
      copperplateWorld,
      { partId: 'id-ego-superego', toneBias: -0.05, emissiveBoost: 0.2 },
    );
    idCore.position.set(0, -1.18, 0);

    innerGroup.add(superegoCore, egoCore, idCore);
    reg('id-ego-superego', superegoCore);
    reg('id-ego-superego', egoCore);
    reg('id-ego-superego', idCore);

    // Defense Mechanism boundary rings around Ego
    const defenseGroup = new THREE.Group();
    const defRing1 = createEngravedMesh(
      new THREE.TorusGeometry(0.82, 0.022, 8, 48),
      copperplateWorld,
      { partId: 'defense-ring', toneBias: 0.28, emissiveBoost: 0.25, addEdges: false },
    );
    defRing1.rotation.x = Math.PI / 2 - 0.18;
    const defRing2 = createEngravedMesh(
      new THREE.TorusGeometry(0.95, 0.018, 8, 48),
      copperplateWorld,
      { partId: 'defense-ring', toneBias: 0.22, emissiveBoost: 0.18, addEdges: false },
    );
    defRing2.rotation.x = Math.PI / 2 + 0.22;
    defenseGroup.add(defRing1, defRing2);
    defenseGroup.position.set(0, -0.26, 0);
    scene.add(defenseGroup);
    reg('defense-ring', defenseGroup);

    let explodeT = 1;

    return {
      update: (dt, elapsed) => {
        const st = sceneStateRef.current;
        if (st.pendingFlyTo) {
          flyTo(st.pendingFlyTo.pos, st.pendingFlyTo.target);
          st.pendingFlyTo = null;
        }

        const targetExp = st.exploded ? 1 : 0;
        explodeT += (targetExp - explodeT) * Math.min(1, dt * 6);
        leftShell.position.x = -explodeT * 0.72;
        rightShell.position.x = explodeT * 0.72;

        // Slice plane vertical height from 0% (+1.1) down to 100% (-1.9)
        const targetSliceY = 1.1 - (st.sliceDepth / 100) * 3.0;
        sliceRing.position.y += (targetSliceY - sliceRing.position.y) * Math.min(1, dt * 8);

        innerGroup.visible = st.topology === 'second' || explodeT > 0.2;
        superegoCore.rotation.y += dt * 0.35;
        idCore.rotation.y -= dt * 0.25;
        idCore.scale.setScalar(1 + 0.05 * Math.sin(elapsed * 2.2));

        defenseGroup.visible = st.topology === 'second';
        defenseGroup.rotation.z = Math.sin(elapsed * 0.8) * 0.12;
        defRing1.rotation.z += dt * 0.45;
        defRing2.rotation.z -= dt * 0.35;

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
    };
  }, [copperplateWorld]);

  const viewportParams = useMemo(
    () => ({
      ...COPPERPLATE_DEFAULTS,
      bloomStrength: 0.36,
    }),
    [],
  );

  const depthZone =
    sliceDepth < 28
      ? '水上意识层（Conscious）· 此刻可直觉觉察的思维表层'
      : sliceDepth < 48
        ? '水线与前意识边界（Preconscious / 梦境审查阈值）'
        : '深海潜意识区（Unconscious）· 压抑情结与本我驱动力之海';

  const currentDefense = DEFENSE_LIST.find((d) => d.id === activeDefense) ?? DEFENSE_LIST[0];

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
      onToggleExplode={() => setExploded((v) => !v)}
      onSelectPart={handleSelectPart}
      onResetView={() => {
        sceneStateRef.current.pendingFlyTo = { pos: [4.2, 0.9, 4.4], target: [0, -0.35, 0] };
        setExploded(true);
        setRenderTrigger((k) => k + 1);
      }}
      onOpenNodeSlug={onOpenNodeSlug}
      onOpenExperiment={onOpenExperiment}
      onTourStepChange={handleTourStepChange}
      viewport3D={
        <CopperplateViewport
          world={copperplateWorld}
          params={viewportParams}
          cameraPosition={[4.2, 0.9, 4.4]}
          cameraTarget={[0, -0.35, 0]}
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
          <line x1="20" y1="78" x2="340" y2="78" stroke="#8FE0DC" strokeDasharray="4 4" strokeWidth="1.2" />
          <polygon points="180,18 142,78 218,78" fill="#10363D" stroke="#E8C47A" strokeWidth="1.5" />
          <polygon points="142,78 218,78 242,140 198,205 152,200 118,136" fill="#062029" stroke="#D9A441" strokeWidth="1.5" />
          <line
            x1="80"
            y1={20 + (sliceDepth / 100) * 182}
            x2="280"
            y2={20 + (sliceDepth / 100) * 182}
            stroke="#F2DCA8"
            strokeWidth="2"
          />
          <text x="180" y="64" textAnchor="middle" fill="#F2DCA8" fontSize="12">意识（约 1/7）</text>
          <text x="180" y="102" textAnchor="middle" fill="#E8C47A" fontSize="12">前意识 · 防御环带</text>
          <text x="180" y="160" textAnchor="middle" fill="#E8C47A" fontSize="13">潜意识与本我深核</text>
        </svg>
      }
      controls={
        <div className="space-y-3.5">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[14px]">
              <label htmlFor="iceberg-slice-slider" className="text-[var(--text-primary)]">
                拖动剖切水线深度
              </label>
              <span className="num text-[var(--accent-gold-light)]">{sliceDepth}%</span>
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
            <div className="grid grid-cols-2 gap-2">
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
