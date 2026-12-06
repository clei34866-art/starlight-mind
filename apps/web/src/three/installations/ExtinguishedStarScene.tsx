import { useCallback, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  COPPERPLATE_DEFAULTS,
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
    cameraPos: [3.2, 2.2, 3.6],
    cameraTarget: [0, 0.4, 0],
  },
  {
    id: 'shards-outer',
    label: '散射星骸碎片',
    concept: '积极虚无 vs 消极虚无',
    explanation: '同一批崩裂碎片在消极虚无中坠入停滞，而在积极虚无中转为重塑新秩序的材料。',
    nodeSlug: 'active-vs-passive-nihilism',
    cameraPos: [4.2, 2.4, 4.4],
    cameraTarget: [0, 0.45, 0],
  },
  {
    id: 'recurrence-ring',
    label: '永恒轮回循环环',
    concept: '永恒轮回与命运之爱',
    explanation: '演进末段所有碎片首尾相接聚成运转的金色循环之环，对应尼采「最大的重负」思想实验。',
    nodeSlug: 'eternal-recurrence',
    cameraPos: [0.4, 3.6, 4.6],
    cameraTarget: [0, 0.35, 0],
  },
  {
    id: 'ember-plinth',
    label: '虚无暗基台',
    concept: '弗里德里希·尼采',
    explanation: '深近黑虚无底座对照星体余烬，提示危机不只是破坏，也迫使创造者承担自身立法的重量。',
    nodeSlug: 'friedrich-nietzsche',
    cameraPos: [3.5, 1.5, 4.2],
    cameraTarget: [0, -0.75, 0],
  },
];

const TOUR_STOPS: TourStop[] = [
  {
    title: '完整四角星与裂纹萌生（上帝死了）',
    narration: '从星体裂出第一道缝隙出发：当既定价值体系不再自明，人第一次面对无底的虚空感。',
    partId: 'star-core',
    cameraPos: [3.2, 2.2, 3.6],
    cameraTarget: [0, 0.4, 0],
    durationSec: 9,
  },
  {
    title: '中段崩塌与重估十字路口',
    narration: '碎片向外退散、余焰明暗交替，既可能滑向倦怠否定一切，也可成为价值重估的起点。',
    partId: 'shards-outer',
    cameraPos: [4.2, 2.4, 4.4],
    cameraTarget: [0, 0.45, 0],
    durationSec: 9,
  },
  {
    title: '末段聚拢为永恒轮回循环环',
    narration: '进入第三阶段，所有碎块并入环形轨道缓慢自转——没有终局救赎，唯留反复肯定此生的勇气。',
    partId: 'recurrence-ring',
    cameraPos: [0.4, 3.6, 4.6],
    cameraTarget: [0, 0.35, 0],
    durationSec: 9,
  },
  {
    title: '在深黑底色之上重新立标',
    narration: '暗色虚无底座托起金环：在意义并非先天赐予的地方，个人选择才有真正的创造分量。',
    partId: 'ember-plinth',
    cameraPos: [3.5, 1.5, 4.2],
    cameraTarget: [0, -0.75, 0],
    durationSec: 9,
  },
];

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
  const [activePartId, setActivePartId] = useState<string | null>('star-core');
  const [fps, setFps] = useState<number | null>(null);
  const [renderTrigger, setRenderTrigger] = useState(0);
  const [teachingNote, setTeachingNote] = useState<TeachingNote>({
    title: PHASES[1].title,
    body: PHASES[1].body,
    nodeSlug: PHASES[1].nodeSlug,
  });

  const sceneStateRef = useRef({
    exploded: false,
    progress: 48,
    activePartId: 'star-core' as string | null,
    pendingFlyTo: null as { pos: [number, number, number]; target: [number, number, number] } | null,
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
      sceneStateRef.current.pendingFlyTo = { pos: part.cameraPos, target: part.cameraTarget };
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

    // Dark nihilism altar plinth
    const plinth = createEngravedMesh(
      new THREE.CylinderGeometry(1.75, 2.05, 0.24, 16),
      copperplateWorld,
      { partId: 'ember-plinth', toneBias: -0.2 },
    );
    plinth.position.set(0, -1.05, 0);
    scene.add(plinth);
    reg('ember-plinth', plinth);

    // 16 fracture shards: 4 inner core blades + 12 outer star shards forming Eternal Recurrence ring at p=1
    interface ShardInfo {
      mesh: THREE.Mesh;
      basePos: THREE.Vector3;
      crackDir: THREE.Vector3;
      ringAngle: number;
      isCore: boolean;
    }

    const shards: ShardInfo[] = [];
    const shardGroup = new THREE.Group();
    shardGroup.position.set(0, 0.35, 0);
    scene.add(shardGroup);

    for (let i = 0; i < 16; i += 1) {
      const isCore = i < 4;
      const geo = isCore
        ? new THREE.OctahedronGeometry(0.32, 0)
        : new THREE.ConeGeometry(0.22, 0.68, 4);
      const partId = isCore ? 'star-core' : 'shards-outer';
      const mesh = createEngravedMesh(geo, copperplateWorld, {
        partId,
        toneBias: isCore ? 0.2 : 0.08,
        emissiveBoost: isCore ? 0.2 : 0.12,
      });

      const angle = isCore ? (i * Math.PI) / 2 : ((i - 4) / 12) * Math.PI * 2;
      const basePos = isCore
        ? new THREE.Vector3(Math.cos(angle) * 0.24, Math.sin(angle) * 0.24, 0)
        : new THREE.Vector3(Math.cos(angle) * 0.72, Math.sin(angle) * 0.72, ((i % 3) - 1) * 0.14);
      if (!isCore) {
        mesh.rotation.z = angle - Math.PI / 2;
      }

      const crackDir = new THREE.Vector3(
        Math.cos(angle + 0.15),
        Math.sin(angle + 0.15),
        ((i % 2) * 2 - 1) * 0.45,
      ).normalize();

      mesh.position.copy(basePos);
      shardGroup.add(mesh);
      reg(partId, mesh);
      shards.push({
        mesh,
        basePos,
        crackDir,
        ringAngle: (i / 16) * Math.PI * 2,
        isCore,
      });
    }

    // Eternal Recurrence orbital torus ring
    const ringMesh = createEngravedMesh(
      new THREE.TorusGeometry(1.75, 0.045, 10, 64),
      copperplateWorld,
      { partId: 'recurrence-ring', toneBias: 0.26, emissiveBoost: 0.22 },
    );
    ringMesh.position.set(0, 0.35, 0);
    ringMesh.rotation.x = Math.PI * 0.34;
    scene.add(ringMesh);
    reg('recurrence-ring', ringMesh);

    let explodeT = 0;

    return {
      update: (dt, elapsed) => {
        const st = sceneStateRef.current;
        if (st.pendingFlyTo) {
          flyTo(st.pendingFlyTo.pos, st.pendingFlyTo.target);
          st.pendingFlyTo = null;
        }

        const p = st.progress / 100;
        const targetExp = st.exploded ? 1 : 0;
        explodeT += (targetExp - explodeT) * Math.min(1, dt * 6);

        // Phase weights: crack (0-0.34), scatter/burnout (0.34-0.67), eternal recurrence ring (0.67-1.0)
        const crackAmt = Math.min(1, p / 0.34);
        const scatterAmt = Math.sin(Math.min(1, Math.max(0, (p - 0.15) / 0.65)) * Math.PI);
        const ringGather = Math.max(0, (p - 0.56) / 0.44);

        ringMesh.scale.setScalar(0.68 + ringGather * 0.32);
        ringMesh.rotation.z += dt * (0.12 + ringGather * 0.55);

        const ringMat = ringMesh.material as THREE.ShaderMaterial;
        if (ringMat.uniforms?.uEmissiveBoost) {
          ringMat.uniforms.uEmissiveBoost.value = 0.04 + ringGather * 0.24;
        }

        for (let i = 0; i < shards.length; i += 1) {
          const s = shards[i];
          const cracked = s.basePos
            .clone()
            .addScaledVector(s.crackDir, crackAmt * 0.28 + scatterAmt * 0.92 + explodeT * 0.65);

          // Target position along tilted recurrence orbit ring
          const theta = s.ringAngle + elapsed * 0.38;
          const r = 1.75;
          const orb = new THREE.Vector3(
            Math.cos(theta) * r,
            Math.sin(theta) * r * Math.cos(Math.PI * 0.34),
            Math.sin(theta) * r * Math.sin(Math.PI * 0.34),
          );

          s.mesh.position.lerpVectors(cracked, orb, ringGather);
          s.mesh.rotation.x += dt * (0.25 + scatterAmt * 0.8);
          s.mesh.rotation.y += dt * (0.35 + ringGather * 0.4);

          const mat = s.mesh.material as THREE.ShaderMaterial;
          if (mat.uniforms?.uEmissiveBoost) {
            // Burn-out dim in phase 2, re-kindled in eternal recurrence phase 3
            mat.uniforms.uEmissiveBoost.value =
              s.isCore
                ? 0.26 - scatterAmt * 0.2 + ringGather * 0.22
                : 0.12 - scatterAmt * 0.08 + ringGather * 0.22;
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
    };
  }, [copperplateWorld]);

  const viewportParams = useMemo(
    () => ({
      ...COPPERPLATE_DEFAULTS,
      bloomStrength: 0.38,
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
      onToggleExplode={() => setExploded((v) => !v)}
      onSelectPart={handleSelectPart}
      onResetView={() => {
        sceneStateRef.current.pendingFlyTo = { pos: [3.8, 2.3, 4.4], target: [0, 0.25, 0] };
        setExploded(false);
        setRenderTrigger((k) => k + 1);
      }}
      onOpenNodeSlug={onOpenNodeSlug}
      onOpenExperiment={onOpenExperiment}
      onTourStepChange={handleTourStepChange}
      viewport3D={
        <CopperplateViewport
          world={copperplateWorld}
          params={viewportParams}
          cameraPosition={[3.8, 2.3, 4.4]}
          cameraTarget={[0, 0.25, 0]}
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
          <text x="180" y="104" textAnchor="middle" fill="#F2DCA8" fontSize="12">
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
                onClick={() => applyProgress(ph.targetProgress)}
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
