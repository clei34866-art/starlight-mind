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

type PermaKey = 'P' | 'E' | 'R' | 'M' | 'A';

const PERMA_SPECS: Array<{
  key: PermaKey;
  label: string;
  organ: string;
  partId: string;
  nodeSlug: string;
  source: string;
  desc: string;
}> = [
  {
    key: 'P',
    label: 'P · Positive Emotion（积极情绪）',
    organ: '控制 L-system 主干分叉枝伸展',
    partId: 'tree-branches',
    nodeSlug: 'broaden-and-build',
    source: 'Fredrickson (2001) 拓展与建构理论',
    desc: '愉悦、感恩与希望并非转瞬即逝的消遣，而是拓展注意广度与行为库存的枝干养分。',
  },
  {
    key: 'E',
    label: 'E · Engagement（投入与心流）',
    organ: '控制铜版线刻叶片茂密程度',
    partId: 'tree-leaves',
    nodeSlug: 'flow',
    source: 'Csikszentmihalyi (1990)《心流》',
    desc: '挑战与技能恰好咬合时进入忘我全神投入，为树冠铺展绵密承光叶片。',
  },
  {
    key: 'R',
    label: 'R · Relationships（积极关系）',
    organ: '控制树冠花朵簇绽放幅度',
    partId: 'tree-blossoms',
    nodeSlug: 'perma-model',
    source: 'Seligman (2011)《持续的幸福》',
    desc: '深度信任与互惠联结是人类幸福最稳定的预测因子，令枝梢绽放协同共鸣之花。',
  },
  {
    key: 'M',
    label: 'M · Meaning（意义与归属）',
    organ: '控制地下根系延展与锚定',
    partId: 'tree-roots',
    nodeSlug: 'character-strengths',
    source: 'Peterson & Seligman (2004) VIA 品格优势',
    desc: '服务高于自我的价值使命把人深牢扎根在泥土，决定风暴中是否稳立不倾。',
  },
  {
    key: 'A',
    label: 'A · Accomplishment（成就与胜任）',
    organ: '控制周身金色光环与上升微光',
    partId: 'tree-aura',
    nodeSlug: 'martin-seligman',
    source: 'Seligman (2011) Flourish PERMA 五维模型',
    desc: '独立确立并达成有分量的目标赋予清晰胜任感，在树冠上方聚作温暖金色冠环。',
  },
];

const PARTS: InstallationPartInfo[] = [
  {
    id: 'tree-branches',
    label: 'P · L-system 主枝',
    concept: '拓展与建构理论',
    explanation: 'P 维度驱动递归分支结构不断生发次级枝条，体现积极情绪拓宽思路与复原储备的效应。',
    nodeSlug: 'broaden-and-build',
    cameraPos: [3.6, 2.0, 4.4],
    cameraTarget: [0, 0.35, 0],
  },
  {
    id: 'tree-leaves',
    label: 'E · 投入之叶',
    concept: '心流（Flow）',
    explanation: '高投入带来时间感消失与认知吸收，化作层层向光伸展的多边形铜版叶片。',
    nodeSlug: 'flow',
    cameraPos: [3.1, 2.5, 3.8],
    cameraTarget: [0, 0.85, 0],
  },
  {
    id: 'tree-blossoms',
    label: 'R · 关系繁花',
    concept: 'PERMA 幸福模型',
    explanation: '关系维度（R）控制枝顶金花绽放比例，映照积极人际支持在持久繁荣中的关键权重。',
    nodeSlug: 'perma-model',
    cameraPos: [2.8, 2.9, 3.6],
    cameraTarget: [0, 1.15, 0],
  },
  {
    id: 'tree-roots',
    label: 'M · 意义深根',
    concept: '品格优势与美德',
    explanation: '向下伸延的锚定根系对应意义感（M）与 VIA 品格根基，使树体在逆境波动下稳固。',
    nodeSlug: 'character-strengths',
    cameraPos: [3.4, -0.4, 4.2],
    cameraTarget: [0, -0.95, 0],
  },
  {
    id: 'tree-aura',
    label: 'A · 成就光环',
    concept: '塞利格曼蓬勃理论',
    explanation: '成就维度（A）驱动树冠上方金色圆环与光粒环绕，代表经过刻意练习积累的胜任体验。',
    nodeSlug: 'martin-seligman',
    cameraPos: [3.2, 2.8, 4.0],
    cameraTarget: [0, 1.35, 0],
  },
];

const TOUR_STOPS: TourStop[] = [
  {
    title: '地下根系：M（意义）与品格根基',
    narration: '一切生发先从可见水面/土表之下的意义深根出发（Peterson & Seligman, 2004）。',
    partId: 'tree-roots',
    cameraPos: [4.4, 0.8, 5.2],
    cameraTarget: [0, 0.15, 0],
    durationSec: 8,
  },
  {
    title: '递归生长的主干：P（积极情绪）',
    narration: 'L-system 程序化分支随积极情绪维度拉伸出更多探索通道与行动库存。',
    partId: 'tree-branches',
    cameraPos: [3.6, 2.0, 4.4],
    cameraTarget: [0, 0.35, 0],
    durationSec: 8,
  },
  {
    title: '向光铺展之叶：E（心流与全情投入）',
    narration: '提升投入滑杆，高密度多面叶片沿着分枝末梢密集生长（Csikszentmihalyi, 1990）。',
    partId: 'tree-leaves',
    cameraPos: [3.1, 2.5, 3.8],
    cameraTarget: [0, 0.85, 0],
    durationSec: 8,
  },
  {
    title: '协同盛放：R（积极人际关系）',
    narration: '关系（R）把零散细枝联结成舒展的花冠，让心理繁荣具有彼此托举的质感。',
    partId: 'tree-blossoms',
    cameraPos: [2.8, 2.9, 3.6],
    cameraTarget: [0, 1.15, 0],
    durationSec: 8,
  },
  {
    title: '金色光环：A（成就与持续幸福）',
    narration: '顶环光晕映照 Seligman (2011)《持续的幸福》五维全貌——幸福不是单一瞬间，而是生长中的系统。',
    partId: 'tree-aura',
    cameraPos: [3.2, 2.8, 4.0],
    cameraTarget: [0, 1.35, 0],
    durationSec: 8,
  },
];

// Deterministic L-system string expansion for branching morphology
function buildLSystemBranches() {
  let str = 'F';
  for (let i = 0; i < 2; i += 1) {
    str = str.replace(/F/g, 'F[+F][-F]');
  }
  return str;
}

export default function PermaTreeScene({
  ism,
  copperplateWorld,
  webglAvailable,
  onWebGLUnavailable,
  onOpenNodeSlug,
  onOpenExperiment,
}: InstallationCommonProps) {
  const [exploded, setExploded] = useState(false);
  const [perma, setPerma] = useState<Record<PermaKey, number>>({
    P: 78,
    E: 72,
    R: 68,
    M: 76,
    A: 74,
  });
  const [activePartId, setActivePartId] = useState<string | null>('tree-branches');
  const [fps, setFps] = useState<number | null>(null);
  const [renderTrigger, setRenderTrigger] = useState(0);
  const [teachingNote, setTeachingNote] = useState<TeachingNote>({
    title: 'PERMA 生长之树 · 五维联动调节',
    body: '拖动 P（枝）、E（叶）、R（花）、M（根）、A（光）五组滑杆，观察 L-system 程序化树体如何按真实心理学构念同步生长与丰盈。',
    nodeSlug: 'perma-model',
  });

  const sceneStateRef = useRef({
    exploded: false,
    perma: { P: 78, E: 72, R: 68, M: 76, A: 74 },
    activePartId: 'tree-branches' as string | null,
    pendingFlyTo: null as { pos: [number, number, number]; target: [number, number, number] } | null,
  });

  sceneStateRef.current.exploded = exploded;
  sceneStateRef.current.perma = perma;
  sceneStateRef.current.activePartId = activePartId;

  const callbacksRef = useRef({ onOpenNodeSlug });
  callbacksRef.current.onOpenNodeSlug = onOpenNodeSlug;

  const updatePerma = (key: PermaKey, val: number) => {
    setPerma((prev) => ({ ...prev, [key]: val }));
    const spec = PERMA_SPECS.find((s) => s.key === key)!;
    setActivePartId(spec.partId);
    setTeachingNote({
      title: `${spec.label} (${val}%)`,
      body: `${spec.desc}（出处：${spec.source}）`,
      nodeSlug: spec.nodeSlug,
    });
    setRenderTrigger((k) => k + 1);
  };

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
    const part = PARTS.find((p) => p.id === stop.partId);
    setTeachingNote({
      title: stop.title,
      body: stop.narration,
      nodeSlug: part?.nodeSlug ?? 'perma-model',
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

    const rootsGroup = new THREE.Group();
    const branchesGroup = new THREE.Group();
    const leavesGroup = new THREE.Group();
    const blossomsGroup = new THREE.Group();
    const auraGroup = new THREE.Group();

    scene.add(rootsGroup, branchesGroup, leavesGroup, blossomsGroup, auraGroup);

    // Base soil/waterline plinth
    const groundPlate = createEngravedMesh(
      new THREE.CylinderGeometry(1.5, 1.65, 0.14, 24),
      copperplateWorld,
      { partId: 'tree-roots', toneBias: -0.32, emissiveBoost: 0.02 },
    );
    groundPlate.position.set(0, -0.58, 0);
    rootsGroup.add(groundPlate);
    reg('tree-roots', groundPlate);

    // Subterranean root veins (M)
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      const len = 0.55 + (i % 3) * 0.25;
      const rootMesh = createEngravedMesh(
        new THREE.ConeGeometry(0.055, len, 6),
        copperplateWorld,
        { partId: 'tree-roots', toneBias: -0.02 },
      );
      rootMesh.position.set(Math.cos(a) * 0.36, -0.78 - (i % 2) * 0.14, Math.sin(a) * 0.36);
      rootMesh.rotation.z = Math.PI + Math.cos(a) * 0.55;
      rootMesh.rotation.x = Math.sin(a) * 0.55;
      rootsGroup.add(rootMesh);
      reg('tree-roots', rootMesh);
    }

    // L-system procedural turtle interpreting expanded grammar across 3 azimuthal tiers
    const program = buildLSystemBranches();
    const tipAnchors: Array<{ pos: THREE.Vector3; depth: number }> = [];

    for (let plane = 0; plane < 3; plane += 1) {
      const yaw = (plane / 3) * Math.PI;
      const stack: Array<{ pos: THREE.Vector3; dir: THREE.Vector3; depth: number }> = [];
      let pos = new THREE.Vector3(0, -0.5, 0);
      let dir = new THREE.Vector3(0, 1, 0);
      let depth = 0;

      for (let idx = 0; idx < program.length; idx += 1) {
        const ch = program[idx];
        if (ch === 'F') {
          const segLen = depth === 0 ? 0.58 : depth === 1 ? 0.44 : 0.34;
          const radius = Math.max(0.028, 0.095 - depth * 0.022);
          const nextPos = pos.clone().addScaledVector(dir, segLen);
          const mid = pos.clone().lerp(nextPos, 0.5);

          const cyl = createEngravedMesh(
            new THREE.CylinderGeometry(radius * 0.78, radius, segLen, 8),
            copperplateWorld,
            { partId: 'tree-branches', toneBias: 0.08 + depth * 0.04 },
          );
          cyl.position.copy(mid);
          cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
          cyl.userData.depth = depth;
          branchesGroup.add(cyl);
          reg('tree-branches', cyl);

          pos = nextPos;
          if (depth >= 1) {
            tipAnchors.push({ pos: pos.clone(), depth });
          }
        } else if (ch === '+') {
          const axis = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)).normalize();
          dir.applyAxisAngle(axis, 0.44);
          dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.42);
        } else if (ch === '-') {
          const axis = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)).normalize();
          dir.applyAxisAngle(axis, -0.44);
          dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.38);
        } else if (ch === '[') {
          stack.push({ pos: pos.clone(), dir: dir.clone(), depth });
          depth += 1;
        } else if (ch === ']') {
          const top = stack.pop();
          if (top) {
            pos = top.pos;
            dir = top.dir;
            depth = top.depth;
          }
        }
      }
    }

    // Foliage leaves (E) & Blossoms (R) anchored at L-system tips
    const leaves: THREE.Mesh[] = [];
    const blossoms: THREE.Mesh[] = [];
    tipAnchors.forEach((tip, i) => {
      const leaf = createEngravedMesh(
        new THREE.OctahedronGeometry(0.11, 0),
        copperplateWorld,
        { partId: 'tree-leaves', toneBias: 0.14, addEdges: false },
      );
      leaf.position.copy(tip.pos).add(new THREE.Vector3(0, 0.06, 0));
      leaf.scale.set(1.2, 0.6, 0.85);
      leaf.userData.threshold = (i / Math.max(1, tipAnchors.length)) * 0.88;
      leavesGroup.add(leaf);
      reg('tree-leaves', leaf);
      leaves.push(leaf);

      if (i % 2 === 0) {
        const blossom = createEngravedMesh(
          new THREE.IcosahedronGeometry(0.1, 0),
          copperplateWorld,
          { partId: 'tree-blossoms', toneBias: 0.28, emissiveBoost: 0.22 },
        );
        blossom.position.copy(tip.pos).add(new THREE.Vector3(0, 0.14, 0));
        blossom.userData.threshold = (i / Math.max(1, tipAnchors.length)) * 0.9;
        blossomsGroup.add(blossom);
        reg('tree-blossoms', blossom);
        blossoms.push(blossom);
      }
    });

    // Aura rings & ascending accomplishment motes (A)
    const haloOuter = createEngravedMesh(
      new THREE.TorusGeometry(1.15, 0.028, 8, 48),
      copperplateWorld,
      { partId: 'tree-aura', toneBias: 0.28, emissiveBoost: 0.24 },
    );
    haloOuter.position.set(0, 1.48, 0);
    haloOuter.rotation.x = Math.PI * 0.44;
    auraGroup.add(haloOuter);
    reg('tree-aura', haloOuter);

    const motes: THREE.Mesh[] = [];
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      const mote = createEngravedMesh(new THREE.OctahedronGeometry(0.055, 0), copperplateWorld, {
        partId: 'tree-aura',
        toneBias: 0.32,
        emissiveBoost: 0.26,
        addEdges: false,
      });
      mote.position.set(Math.cos(a) * 1.15, 1.48 + (i % 3) * 0.18, Math.sin(a) * 1.15);
      mote.userData.phase = i * 0.45;
      auraGroup.add(mote);
      reg('tree-aura', mote);
      motes.push(mote);
    }

    let explodeT = 0;

    return {
      update: (dt, elapsed) => {
        const st = sceneStateRef.current;
        if (st.pendingFlyTo) {
          flyTo(st.pendingFlyTo.pos, st.pendingFlyTo.target);
          st.pendingFlyTo = null;
        }

        const targetExp = st.exploded ? 1 : 0;
        explodeT += (targetExp - explodeT) * Math.min(1, dt * 6);

        // 5-strata exploded view separation
        rootsGroup.position.y = -explodeT * 0.34;
        branchesGroup.position.y = 0;
        leavesGroup.position.y = explodeT * 0.24;
        blossomsGroup.position.y = explodeT * 0.44;
        auraGroup.position.y = explodeT * 0.62;

        const pNorm = st.perma.P / 100;
        const eNorm = st.perma.E / 100;
        const rNorm = st.perma.R / 100;
        const mNorm = st.perma.M / 100;
        const aNorm = st.perma.A / 100;

        branchesGroup.scale.setScalar(0.58 + pNorm * 0.56);
        rootsGroup.scale.set(0.6 + mNorm * 0.55, 0.55 + mNorm * 0.65, 0.6 + mNorm * 0.55);

        leaves.forEach((leaf) => {
          const active = eNorm >= (leaf.userData.threshold as number);
          const targetS = active ? 0.4 + eNorm * 0.95 : 0.01;
          leaf.scale.set(targetS * 1.25, targetS * 0.6, targetS * 0.9);
        });

        blossoms.forEach((blossom) => {
          const active = rNorm >= (blossom.userData.threshold as number);
          const s = active ? 0.45 + rNorm * 1.05 : 0.01;
          blossom.scale.setScalar(s);
          blossom.rotation.y += dt * 0.6;
        });

        haloOuter.scale.setScalar(0.45 + aNorm * 0.72);
        haloOuter.rotation.z += dt * (0.25 + aNorm * 0.55);
        motes.forEach((m, idx) => {
          const vis = idx / motes.length <= aNorm;
          m.visible = vis;
          m.position.y = 1.48 + Math.sin(elapsed * 2 + (m.userData.phase as number)) * 0.22;
        });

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

  return (
    <InstallationFrame
      ism={ism}
      title="积极心理学 · PERMA 生长之树"
      subtitle="L-system 程序化枝干与五维生长模型（枝 · 叶 · 花 · 根 · 光）"
      sourceRef="Seligman (2011) / Csikszentmihalyi (1990) / Peterson & Seligman (2004)"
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
        sceneStateRef.current.pendingFlyTo = { pos: [4.5, 2.2, 5.2], target: [0, 0.3, 0] };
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
          cameraPosition={[4.5, 2.2, 5.2]}
          cameraTarget={[0, 0.3, 0]}
          renderTrigger={renderTrigger}
          ariaLabel="积极心理学 PERMA 生长之树 3D 思想装置"
          testId="installation-viewport"
          setupScene={setupScene}
          onFpsSample={setFps}
          onWebGLUnavailable={onWebGLUnavailable}
        />
      }
      fallback2D={
        <svg viewBox="0 0 360 220" className="mx-auto h-52 w-full max-w-[380px]">
          <ellipse
            cx="180"
            cy="64"
            rx={30 + perma.A * 0.45}
            ry={14 + perma.A * 0.18}
            fill="none"
            stroke="#F2DCA8"
            strokeOpacity={0.25 + (perma.A / 100) * 0.7}
            strokeDasharray="4 4"
          />
          <line x1="180" y1="158" x2="180" y2={130 - perma.P * 0.55} stroke="#D9A441" strokeWidth="4" />
          <line x1="180" y1="120" x2={135 - perma.P * 0.25} y2={84 - perma.P * 0.25} stroke="#D9A441" strokeWidth="2.5" />
          <line x1="180" y1="120" x2={225 + perma.P * 0.25} y2={84 - perma.P * 0.25} stroke="#D9A441" strokeWidth="2.5" />
          <circle cx="180" cy="78" r={18 + perma.E * 0.35} fill="#0B3D44" fillOpacity="0.6" stroke="#8FE0DC" />
          <circle cx="132" cy="72" r={6 + perma.R * 0.12} fill="#E8C47A" fillOpacity="0.55" />
          <circle cx="228" cy="72" r={6 + perma.R * 0.12} fill="#E8C47A" fillOpacity="0.55" />
          <path
            d={`M 180 158 L ${150 - perma.M * 0.25} ${186 + perma.M * 0.15} M 180 158 L ${210 + perma.M * 0.25} ${186 + perma.M * 0.15}`}
            stroke="#9A7432"
            strokeWidth="2"
          />
        </svg>
      }
      controls={
        <div className="space-y-2.5">
          <div className="text-[14px] font-medium text-[var(--text-primary)]">
            PERMA 五维成长参数（对应 5 处树体结构）
          </div>
          {PERMA_SPECS.map((sp) => (
            <div key={sp.key}>
              <div className="flex items-center justify-between text-[14px]">
                <label htmlFor={`perma-slider-${sp.key}`} className="text-[var(--text-primary)]">
                  {sp.label}
                </label>
                <span className="num text-[var(--accent-gold-light)]">{perma[sp.key]}%</span>
              </div>
              <input
                id={`perma-slider-${sp.key}`}
                data-testid={`perma-slider-${sp.key}`}
                type="range"
                min={10}
                max={100}
                value={perma[sp.key]}
                onChange={(e) => updatePerma(sp.key, Number(e.target.value))}
                className="h-1.5 w-full cursor-pointer accent-[var(--accent-gold)]"
              />
            </div>
          ))}
        </div>
      }
    />
  );
}
