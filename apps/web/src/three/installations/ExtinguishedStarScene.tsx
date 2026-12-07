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

interface PhaseSpec {
  id: 'god-dead' | 'revaluation' | 'recurrence';
  label: string;
  targetProgress: number;
  title: string;
  body: string;
  nodeSlug: string;
}

const PHASES: PhaseSpec[] = [
  {
    id: 'god-dead',
    label: 'Ⅰ · 上帝死了（0–33%）',
    targetProgress: 18,
    title: '旧有最高价值崩裂（《快乐的科学》§125）',
    body: '星体表面裂开细密裂纹与失重余烬：曾经担保一切意义的超验权威退场后，原本固定的方向坐标随之松动。',
    nodeSlug: 'death-of-god',
  },
  {
    id: 'revaluation',
    label: 'Ⅱ · 价值重估（34–66%）',
    targetProgress: 52,
    title: '燃尽旧壳与积极虚无主义',
    body: '碎片向外崩塌、余温逐渐褪去，既不再幻想外在彼岸，也拒绝消极倦怠，而在废墟中亲手为生存确立衡量尺度。',
    nodeSlug: 'active-vs-passive-nihilism',
  },
  {
    id: 'recurrence',
    label: 'Ⅲ · 永恒轮回（67–100%）',
    targetProgress: 92,
    title: '碎片聚拢为永恒轮回之环（§341）',
    body: '散落星骸沿着圆满闭环缓缓运行并重新点亮：你愿不愿将当下的这一个瞬间，无限次地活出并肯定？',
    nodeSlug: 'eternal-recurrence',
  },
];

const PARTS: InstallationPartInfo[] = [
  {
    id: 'star-core',
    label: '四角星裂隙核心',
    concept: '上帝已死与价值重估',
    explanation: '居中的四芒星核心从完整受热开裂，直观象征超验终极答案失效后意义基底出现的缝隙。',
    nodeSlug: 'death-of-god',
    cameraPos: [2.75, 1.85, 3.15],
    cameraTarget: [0.0, 1.18, 0.0],
  },
  {
    id: 'shards-outer',
    label: '散射星骸碎片',
    concept: '积极虚无 vs 消极虚无',
    explanation: '同一批崩裂碎片在消极虚无中坠入停滞，而在积极虚无中转为重塑新秩序的材料。',
    nodeSlug: 'active-vs-passive-nihilism',
    cameraPos: [3.45, 2.05, 3.75],
    cameraTarget: [0.0, 1.18, 0.0],
  },
  {
    id: 'recurrence-ring',
    label: '永恒轮回循环环',
    concept: '永恒轮回与命运之爱',
    explanation: '演进末段所有碎片首尾相接聚成运转的金色循环之环，对应尼采「最大的重负」思想实验。',
    nodeSlug: 'eternal-recurrence',
    cameraPos: [0.55, 2.85, 3.85],
    cameraTarget: [0.0, 1.18, 0.0],
  },
  {
    id: 'ember-plinth',
    label: '虚无暗基台',
    concept: '弗里德里希·尼采',
    explanation: '深近黑虚无底座对照星体余烬，提示危机不只是破坏，也迫使创造者承担自身立法的重量。',
    nodeSlug: 'friedrich-nietzsche',
    cameraPos: [2.95, 1.45, 3.45],
    cameraTarget: [0.0, 0.45, 0.0],
  },
];

const TOUR_STOPS: TourStop[] = [
  {
    title: '完整四角星与裂纹萌生（上帝死了）',
    narration: '从星体裂出第一道缝隙出发：当既定价值体系不再自明，人第一次面对无底的虚空感。',
    partId: 'star-core',
    cameraPos: [2.75, 1.85, 3.15],
    cameraTarget: [0.0, 1.18, 0.0],
    durationSec: 9,
  },
  {
    title: '中段崩塌与重估十字路口',
    narration: '碎片向外退散、余焰明暗交替，既可能滑向倦怠否定一切，也可成为价值重估的起点。',
    partId: 'shards-outer',
    cameraPos: [3.45, 2.05, 3.75],
    cameraTarget: [0.0, 1.18, 0.0],
    durationSec: 9,
  },
  {
    title: '末段聚拢为永恒轮回循环环',
    narration: '进入第三阶段，所有碎块并入环形轨道缓慢自转——没有终局救赎，唯留反复肯定此生的勇气。',
    partId: 'recurrence-ring',
    cameraPos: [0.55, 2.85, 3.85],
    cameraTarget: [0.0, 1.18, 0.0],
    durationSec: 9,
  },
  {
    title: '在深黑底色之上重新立标',
    narration: '暗色虚无底座托起金环：在意义并非先天赐予的地方，个人选择才有真正的创造分量。',
    partId: 'ember-plinth',
    cameraPos: [2.95, 1.45, 3.45],
    cameraTarget: [0.0, 0.45, 0.0],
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

export default function ExtinguishedStarScene({
  ism,
  copperplateWorld,
  webglAvailable,
  onWebGLUnavailable,
  onOpenNodeSlug,
  onOpenExperiment,
}: InstallationCommonProps) {
  const [exploded, setExploded] = useState(false);
  const [progress, setProgress] = useState(48);
  const [activePartId, setActivePartId] = useState<string | null>('shards-outer');
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [fps, setFps] = useState<number | null>(null);
  const [renderTrigger, setRenderTrigger] = useState(0);
  const [teachingNote, setTeachingNote] = useState<TeachingNote>({
    title: PHASES[1].title,
    body: PHASES[1].body,
    nodeSlug: PHASES[1].nodeSlug,
  });

  const soundEnabledRef = useRef(false);
  soundEnabledRef.current = soundEnabled;

  const sceneStateRef = useRef({
    exploded: false,
    progress: 48,
    activePartId: 'star-core' as string | null,
  });

  sceneStateRef.current.exploded = exploded;
  sceneStateRef.current.progress = progress;
  sceneStateRef.current.activePartId = activePartId;

  const callbacksRef = useRef({ onOpenNodeSlug });
  callbacksRef.current.onOpenNodeSlug = onOpenNodeSlug;

  const applyProgress = useCallback((rawVal: number) => {
    const val = Math.max(0, Math.min(100, Math.round(rawVal)));
    setProgress(val);
    const phase = val < 34 ? PHASES[0] : val < 67 ? PHASES[1] : PHASES[2];
    setActivePartId(val < 34 ? 'star-core' : val < 67 ? 'shards-outer' : 'recurrence-ring');
    setTeachingNote({
      title: phase.title,
      body: phase.body,
      nodeSlug: phase.nodeSlug,
    });
    setRenderTrigger((k) => k + 1);
  }, []);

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
    if (stop.partId === 'star-core') setProgress(18);
    else if (stop.partId === 'shards-outer') setProgress(52);
    else if (stop.partId === 'recurrence-ring') setProgress(92);

    setActivePartId(stop.partId);
    const part = PARTS.find((p) => p.id === stop.partId);
    setTeachingNote({
      title: stop.title,
      body: stop.narration,
      nodeSlug: part?.nodeSlug ?? 'eternal-recurrence',
    });
    setRenderTrigger((k) => k + 1);
  }, []);

  const setupScene = useCallback(
    ({ scene, requestRender }: CopperplateSceneSetupContext): CopperplateSceneHooks => {
      let disposed = false;
      let loadedDispose: (() => void) | null = null;
      const partGroups = new Map<string, THREE.Object3D[]>();

      let starCore: THREE.Object3D | undefined;
      let coreGlow: THREE.Object3D | undefined;
      let emberPlate: THREE.Object3D | undefined;
      let ringOuter: THREE.Object3D | undefined;
      let ringMid: THREE.Object3D | undefined;
      let ringInner: THREE.Object3D | undefined;

      const shards: Array<{
        mesh: THREE.Object3D;
        basePos: THREE.Vector3;
        dir: THREE.Vector3;
        index: number;
      }> = [];

      const centerAnchor = new THREE.Vector3(0, 1.18, 0);

      void loadCopperplateModel('/models/inst-nihilism.glb', copperplateWorld)
        .then((res) => {
          if (disposed) {
            res.dispose();
            return;
          }
          loadedDispose = res.dispose;
          scene.add(res.root);

          for (const [pid, list] of res.parts.entries()) {
            partGroups.set(pid, [...list]);
          }

          starCore = res.byName.get('anim_star_core');
          coreGlow = res.byName.get('anim_core_glow_noedge');
          emberPlate = res.byName.get('part_ember-plinth__ember_plate_noedge');
          ringOuter = res.byName.get('anim_ring_outer');
          ringMid = res.byName.get('anim_ring_mid');
          ringInner = res.byName.get('anim_ring_inner');

          if (starCore) tagObjectTree(starCore, 'star-core', partGroups);
          if (coreGlow) tagObjectTree(coreGlow, 'star-core', partGroups);
          if (ringOuter) tagObjectTree(ringOuter, 'recurrence-ring', partGroups);
          if (ringMid) tagObjectTree(ringMid, 'recurrence-ring', partGroups);
          if (ringInner) tagObjectTree(ringInner, 'recurrence-ring', partGroups);

          for (let i = 0; i < 14; i += 1) {
            const m = res.byName.get(`anim_shard_${i}`);
            if (!m) continue;
            tagObjectTree(m, 'shards-outer', partGroups);
            const basePos = m.position.clone();
            const dir = basePos.clone().sub(centerAnchor);
            if (dir.lengthSq() < 1e-4) dir.set(0, 1, 0);
            dir.normalize();
            shards.push({ mesh: m, basePos, dir, index: i });
          }

          requestRender();
        })
        .catch(() => {});

      let explodeT = 0;

      return {
        update: (dt, elapsed) => {
          const st = sceneStateRef.current;

          const targetExp = st.exploded ? 1 : 0;
          explodeT += (targetExp - explodeT) * Math.min(1, dt * 6);

          const p = st.progress / 100;
          // scatterAmt peaks in phase 2 (~0.52), ringGather ramps smoothly 0 -> 1 across phase 3 (0.62 -> 0.92)
          const scatterAmt =
            p < 0.5 ? p * 1.45 : Math.max(0, 1 - (p - 0.5) / 0.34) * 0.72;
          const ringGather = Math.max(0, Math.min(1, (p - 0.58) / 0.32));

          // 1. Star core & inner ember heart transition: crimson burnout -> radiant eternal recurrence
          if (starCore) {
            starCore.rotation.y += dt * (0.2 + ringGather * 0.65);
            const coreScale = 0.85 + (1 - scatterAmt) * 0.22;
            starCore.scale.setScalar(coreScale);
          }
          if (coreGlow) {
            setCopperplateSignalColor(
              coreGlow,
              p < 0.62 ? '#E0635A' : '#F5C76A',
            );
            const boost = p < 0.34 ? 0.85 : p < 0.67 ? 0.18 : 1.15;
            setCopperplateEmissive(coreGlow, boost);
            coreGlow.scale.setScalar(p < 0.67 && p >= 0.34 ? 0.65 : 1.05);
          }
          if (emberPlate) {
            setCopperplateSignalColor(emberPlate, p < 0.65 ? '#7A2824' : '#D9A441');
            setCopperplateEmissive(emberPlate, 0.18);
          }

          // 2. 14 Shards morph between cracked star -> outer chaotic drift -> aligned Eternal Recurrence orbital crown
          for (const sh of shards) {
            const chaosRadius = scatterAmt * 0.65 + explodeT * 0.48;
            const scattered = sh.basePos.clone().addScaledVector(sh.dir, chaosRadius);

            const orbAng = (sh.index / 14) * Math.PI * 2 + elapsed * 0.42;
            const ringPos = new THREE.Vector3(
              Math.cos(orbAng) * 0.94,
              1.18 + Math.sin(orbAng * 2 + elapsed) * 0.06,
              Math.sin(orbAng) * 0.94,
            );
            sh.mesh.position.lerpVectors(scattered, ringPos, ringGather);
            sh.mesh.rotation.x = scatterAmt * (sh.index % 2 === 0 ? 0.55 : -0.45);
            sh.mesh.rotation.y += dt * (0.18 + scatterAmt * 0.65);
            setCopperplateDim(sh.mesh, p >= 0.34 && p < 0.67 ? 0.72 : 1.05);
          }

          // 3. 3-Axis Armillary Rings synchronize cleanly in Eternal Recurrence
          if (ringOuter) {
            ringOuter.rotation.y += dt * (0.16 + ringGather * 0.42);
            ringOuter.rotation.z = Math.sin(elapsed * 0.4) * 0.08 * (1 - ringGather * 0.5);
          }
          if (ringMid) {
            ringMid.rotation.x += dt * (0.14 + ringGather * 0.38);
          }
          if (ringInner) {
            ringInner.rotation.z -= dt * (0.18 + ringGather * 0.45);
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
        },
      };
    },
    [copperplateWorld],
  );

  const activePhase = progress < 34 ? PHASES[0] : progress < 67 ? PHASES[1] : PHASES[2];
  const activePart = PARTS.find((p) => p.id === activePartId) ?? PARTS[0];

  const annotations = useMemo<SpatialAnnotation[]>(() => {
    return [
      {
        id: 'nihil-core',
        worldPos: [-0.36, 1.56, 0.0],
        label: activePhase.id === 'god-dead' ? 'Ⅰ · 旧价值核心龟裂' : activePhase.id === 'revaluation' ? 'Ⅱ · 余烬冷却十字路口' : 'Ⅲ · 黄金核心重新立标',
        sublabel: `演进进度 ${progress}%`,
        tone: activePhase.id === 'recurrence' ? 'gold' : 'crimson',
        visible: true,
      },
      {
        id: 'nihil-shards',
        worldPos: [1.10, 1.12, 0.0],
        label: activePhase.id === 'recurrence' ? '14 枚星骸并入圆环' : '14 枚散射碎片',
        sublabel: activePhase.id === 'recurrence' ? '永恒轮回轨道稳定自转' : '消极停滞 vs 积极重估',
        tone: activePhase.id === 'recurrence' ? 'cyan' : 'muted',
        visible: true,
      },
    ];
  }, [activePhase.id, progress]);

  const viewportParams = useMemo(
    () => ({
      ...COPPERPLATE_DEFAULTS,
      bloomStrength: 0.36,
    }),
    [],
  );

  return (
    <InstallationFrame
      ism={ism}
      title="虚无主义 · 熄灭的四角星"
      subtitle="滚轮或滑杆推进三阶段进程 · 开裂 → 崩塌燃尽 → 碎片聚拢永恒轮回"
      sourceRef="Nietzsche《快乐的科学》§125 / §341 &《查拉图斯特拉如是说》"
      parts={PARTS}
      tourStops={TOUR_STOPS}
      activePartId={activePartId}
      exploded={exploded}
      webglAvailable={webglAvailable}
      fps={fps}
      teachingNote={teachingNote}
      linkedExperiment={{ id: 'milgram', label: '前往米尔格拉姆权威服从实验' }}
      stageTag={`${activePhase.label} · 进度 ${progress}%`}
      stageNotice={activePhase.body}
      soundEnabled={soundEnabled}
      onToggleSound={() => setSoundEnabled((s) => !s)}
      onToggleExplode={() => setExploded((v) => !v)}
      onSelectPart={handleSelectPart}
      onResetView={() => {
        setExploded(false);
        setActivePartId('star-core');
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
          ariaLabel="虚无主义熄灭四角星 3D 思想装置"
          testId="installation-viewport"
          setupScene={setupScene}
          onFpsSample={setFps}
          onWebGLUnavailable={onWebGLUnavailable}
        />
      }
      fallback2D={
        <svg viewBox="0 0 360 200" className="mx-auto h-48 w-full max-w-[380px]">
          <circle
            cx="180"
            cy="100"
            r="68"
            fill="none"
            stroke="#D9A441"
            strokeOpacity={0.25 + (progress / 100) * 0.75}
            strokeDasharray={progress > 66 ? 'none' : '5 5'}
            strokeWidth="2"
          />
          <polygon
            points={`180,${36 - (progress / 100) * 10} 196,84 ${244 + (progress / 100) * 14},100 196,116 180,${164 + (progress / 100) * 10} 164,116 ${116 - (progress / 100) * 14},100 164,84`}
            fill="none"
            stroke="#F2DCA8"
            strokeWidth="1.5"
            strokeOpacity={Math.max(0.25, 1 - progress / 120)}
          />
          <text x="180" y="104" textAnchor="middle" fill="#F2DCA8" fontSize="14">
            演进进度 {progress}%
          </text>
        </svg>
      }
      controls={
        <div
          className="space-y-3"
          data-testid="nihilism-scroll-track"
          onWheel={(e) => {
            if (Math.abs(e.deltaY) > 0) {
              applyProgress(progress + (e.deltaY > 0 ? 5 : -5));
            }
          }}
        >
          <div className="flex items-center justify-between text-[14px]">
            <label htmlFor="nihilism-progress-slider" className="font-medium text-[var(--text-primary)]">
              星体崩解与轮回进程（支持滚轮/滑杆控制）
            </label>
            <span className="num text-[var(--accent-gold-light)]">{progress}%</span>
          </div>
          <input
            id="nihilism-progress-slider"
            data-testid="nihilism-progress-slider"
            type="range"
            min={0}
            max={100}
            value={progress}
            onChange={(e) => applyProgress(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-[var(--accent-gold)]"
          />
          <div className="grid grid-cols-1 gap-1.5">
            {PHASES.map((ph) => (
              <button
                key={ph.id}
                type="button"
                data-testid={`nihilism-phase-${ph.id}`}
                onClick={() => {
                  applyProgress(ph.targetProgress);
                  experimentSfx.chimePulse(
                    soundEnabledRef.current,
                    ph.id === 'god-dead' ? 310 : ph.id === 'revaluation' ? 420 : 587,
                  );
                }}
                className={`cursor-pointer rounded-[var(--radius-control)] border px-3 py-1.5 text-left text-[14px] transition ${
                  (ph.id === 'god-dead' && progress < 34) ||
                  (ph.id === 'revaluation' && progress >= 34 && progress < 67) ||
                  (ph.id === 'recurrence' && progress >= 67)
                    ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--accent-gold-light)]'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {ph.label}
              </button>
            ))}
          </div>
        </div>
      }
    />
  );
}
