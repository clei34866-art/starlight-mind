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
    organ: '控制主干分叉枝伸展',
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
    organ: '控制玻璃剖面根系延展与锚定',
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
    label: 'P · 主枝伸展',
    concept: '拓展与建构理论',
    explanation: 'P 维度驱动多级分支结构舒展，体现积极情绪拓宽思路与复原储备的效应。',
    nodeSlug: 'broaden-and-build',
    cameraPos: [3.15, 1.75, 3.85],
    cameraTarget: [0.0, 1.02, 0.0],
  },
  {
    id: 'tree-leaves',
    label: 'E · 投入之叶',
    concept: '心流（Flow）',
    explanation: '高投入带来时间感消失与认知吸收，化作层层向光伸展的多边形铜版叶片。',
    nodeSlug: 'flow',
    cameraPos: [2.65, 2.05, 3.15],
    cameraTarget: [0.0, 1.56, 0.0],
  },
  {
    id: 'tree-blossoms',
    label: 'R · 关系繁花',
    concept: 'PERMA 幸福模型',
    explanation: '关系维度（R）控制枝顶金花绽放比例，映照积极人际支持在持久繁荣中的关键权重。',
    nodeSlug: 'perma-model',
    cameraPos: [2.45, 2.15, 2.95],
    cameraTarget: [0.0, 1.5, 0.0],
  },
  {
    id: 'tree-roots',
    label: 'M · 玻璃根箱',
    concept: '品格优势与美德',
    explanation: '透明植物培育缸下暴露的五条主根对应意义感（M）与 VIA 品格根基，向上输送养分光球。',
    nodeSlug: 'character-strengths',
    cameraPos: [2.45, 0.72, 2.85],
    cameraTarget: [0.0, 0.28, 0.0],
  },
  {
    id: 'tree-aura',
    label: 'A · 成就光环',
    concept: '塞利格曼蓬勃理论',
    explanation: '成就维度（A）驱动树冠上方双层黄铜圆环扩张旋转，代表经过刻意练习积累的胜任体验。',
    nodeSlug: 'martin-seligman',
    cameraPos: [2.95, 2.45, 3.45],
    cameraTarget: [0.0, 1.72, 0.0],
  },
];

const TOUR_STOPS: TourStop[] = [
  {
    title: '透明根箱：M（意义）与品格根基',
    narration: '一切生发先从玻璃剖面土层之下的意义深根出发（Peterson & Seligman, 2004）。',
    partId: 'tree-roots',
    cameraPos: [2.45, 0.72, 2.85],
    cameraTarget: [0.0, 0.28, 0.0],
    durationSec: 8,
  },
  {
    title: '向上生长的树干：P（积极情绪）',
    narration: '主干与分枝随积极情绪维度拉伸出更多探索通道与行动库存。',
    partId: 'tree-branches',
    cameraPos: [3.15, 1.75, 3.85],
    cameraTarget: [0.0, 1.02, 0.0],
    durationSec: 8,
  },
  {
    title: '向光铺展之叶：E（心流与全情投入）',
    narration: '提升投入滑杆，10 枚多面铜版叶片沿着分枝末梢密集舒展（Csikszentmihalyi, 1990）。',
    partId: 'tree-leaves',
    cameraPos: [2.65, 2.05, 3.15],
    cameraTarget: [0.0, 1.56, 0.0],
    durationSec: 8,
  },
  {
    title: '协同盛放：R（积极人际关系）',
    narration: '关系（R）点亮枝梢 5 朵星花，让心理繁荣具有彼此托举的温暖质感。',
    partId: 'tree-blossoms',
    cameraPos: [2.45, 2.15, 2.95],
    cameraTarget: [0.0, 1.5, 0.0],
    durationSec: 8,
  },
  {
    title: '金色光环：A（成就与持续幸福）',
    narration: '顶环光晕映照 Seligman (2011)《持续的幸福》五维全貌——幸福不是单一瞬间，而是生长中的系统。',
    partId: 'tree-aura',
    cameraPos: [2.95, 2.45, 3.45],
    cameraTarget: [0.0, 1.72, 0.0],
    durationSec: 8,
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
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [fps, setFps] = useState<number | null>(null);
  const [renderTrigger, setRenderTrigger] = useState(0);
  const [teachingNote, setTeachingNote] = useState<TeachingNote>({
    title: 'PERMA 生长之树 · 五维联动调节',
    body: '拖动 P（枝）、E（叶）、R（花）、M（根）、A（光）五组滑杆，观察玻璃根箱与铜版树冠如何按心理学构念同步生长与输送养分。',
    nodeSlug: 'perma-model',
  });

  const soundEnabledRef = useRef(false);
  soundEnabledRef.current = soundEnabled;

  const sceneStateRef = useRef({
    exploded: false,
    perma: { P: 78, E: 72, R: 68, M: 76, A: 74 },
    activePartId: 'tree-branches' as string | null,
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
      title: `${spec.label} · ${val}%`,
      body: `${spec.organ}。${spec.desc}（来源：${spec.source}）`,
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
    setRenderTrigger((k) => k + 1);
  }, []);

  const setupScene = useCallback(
    ({ scene, requestRender }: CopperplateSceneSetupContext): CopperplateSceneHooks => {
      let disposed = false;
      let loadedDispose: (() => void) | null = null;
      const partGroups = new Map<string, THREE.Object3D[]>();
      const stageObjs: THREE.Object3D[] = [];

      const roots: THREE.Object3D[] = [];
      let trunk: THREE.Object3D | undefined;
      const leaves: THREE.Object3D[] = [];
      const blossoms: THREE.Object3D[] = [];
      let aura0: THREE.Object3D | undefined;
      let aura1: THREE.Object3D | undefined;

      // Ascending silver-cyan nutrient orbs traveling from 5 cutaway glass roots -> trunk -> crown
      const nutrientCurves: THREE.CatmullRomCurve3[] = [];
      const nutrientOrbs: Array<{ mesh: THREE.Mesh; curveIdx: number; offset: number }> = [];
      for (let i = 0; i < 5; i += 1) {
        const ang = i * ((Math.PI * 2) / 5) + 0.15;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(ca * 0.65, 0.16, -sa * 0.65),
          new THREE.Vector3(ca * 0.16, 0.44, -sa * 0.16),
          new THREE.Vector3(0.0, 0.96, 0.0),
          new THREE.Vector3(ca * 0.54, 1.52, -sa * 0.54),
        ]);
        nutrientCurves.push(curve);

        const oGeo = new THREE.SphereGeometry(0.025, 10, 8);
        const oMat = new THREE.MeshBasicMaterial({
          color: '#9DE2DC',
          transparent: true,
          opacity: 0.88,
        });
        const orb = new THREE.Mesh(oGeo, oMat);
        scene.add(orb);
        nutrientOrbs.push({ mesh: orb, curveIdx: i, offset: i * 0.2 });
      }

      void loadCopperplateModel('/models/inst-positive-psychology.glb', copperplateWorld)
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

          for (let i = 0; i < 5; i += 1) {
            const r = res.byName.get(`anim_root_${i}`);
            if (r) {
              tagObjectTree(r, 'tree-roots', partGroups);
              roots.push(r);
            }
            const bl = res.byName.get(`anim_blossom_${i}_noedge`);
            if (bl) {
              tagObjectTree(bl, 'tree-blossoms', partGroups);
              setCopperplateSignalColor(bl, '#F5C76A');
              blossoms.push(bl);
            }
          }

          trunk = res.byName.get('anim_tree_trunk');
          if (trunk) tagObjectTree(trunk, 'tree-branches', partGroups);

          for (let i = 0; i < 10; i += 1) {
            const lf = res.byName.get(`anim_leaf_${i}`);
            if (lf) {
              tagObjectTree(lf, 'tree-leaves', partGroups);
              leaves.push(lf);
            }
          }

          aura0 = res.byName.get('anim_aura_ring_0');
          aura1 = res.byName.get('anim_aura_ring_1');
          if (aura0) tagObjectTree(aura0, 'tree-aura', partGroups);
          if (aura1) tagObjectTree(aura1, 'tree-aura', partGroups);

          requestRender();
        })
        .catch(() => {});

      let explodeT = 0;
      const tmpOrbPos = new THREE.Vector3();

      return {
        update: (dt, elapsed) => {
          const st = sceneStateRef.current;

          stageObjs.forEach((o) => setCopperplateDim(o, 0.54));

          const targetExp = st.exploded ? 1 : 0;
          explodeT += (targetExp - explodeT) * Math.min(1, dt * 6);

          const pNorm = st.perma.P / 100;
          const eNorm = st.perma.E / 100;
          const rNorm = st.perma.R / 100;
          const mNorm = st.perma.M / 100;
          const aNorm = st.perma.A / 100;

          // M -> Root thickness & terracotta highlight inside cutaway glass soil cylinder
          roots.forEach((rt, idx) => {
            const s = 0.72 + mNorm * 0.44;
            rt.scale.set(s, s, s);
            setCopperplateHighlight(rt, mNorm > 0.55 || st.activePartId === 'tree-roots');
            if (idx % 2 === 0) setCopperplateDim(rt, 0.8 + mNorm * 0.45);
          });

          // P -> Trunk & boughs expand organically (+ exploded strata lift)
          if (trunk) {
            const bs = 0.74 + pNorm * 0.38;
            trunk.scale.setScalar(bs);
            trunk.position.y = 0.44 + explodeT * 0.16;
          }

          // E -> 10 Copperplate Leaves scale, luminous emerald pop & gentle flow sway
          leaves.forEach((lf, idx) => {
            const ls = 0.52 + eNorm * 0.95;
            lf.scale.setScalar(ls);
            lf.rotation.y = Math.sin(elapsed * 1.4 + idx) * 0.08;
            setCopperplateEmissive(lf, 0.24 + eNorm * 0.42);
            if (explodeT > 0.01) {
              lf.position.y = 1.66 + (idx % 2 === 0 ? 0.14 : 0) + explodeT * 0.32;
            }
          });

          // R -> 5 Star Blossoms scale, rotate & beam golden warmth
          blossoms.forEach((bl, idx) => {
            const bs = 0.38 + rNorm * 0.92;
            bl.scale.setScalar(bs);
            bl.rotation.y += dt * (0.45 + idx * 0.06);
            setCopperplateEmissive(bl, 0.35 + rNorm * 0.95);
          });

          // A -> Crown Dual Brass Flourishing Halos spin & expand
          if (aura0) {
            aura0.scale.setScalar(0.64 + aNorm * 0.52);
            aura0.position.y = 1.84 + explodeT * 0.46;
            aura0.rotation.y += dt * (0.28 + aNorm * 0.45);
          }
          if (aura1) {
            aura1.scale.setScalar(0.62 + aNorm * 0.5);
            aura1.position.y = 1.84 + explodeT * 0.58;
            aura1.rotation.y -= dt * (0.34 + aNorm * 0.45);
          }

          // M + P ascending silver-cyan nutrient flow orbs inside glass roots -> blossoms
          const flowSpeed = 0.28 + (mNorm + pNorm) * 0.34;
          const tSafe = Math.max(0, elapsed);
          for (const orb of nutrientOrbs) {
            const t = (((tSafe * flowSpeed + orb.offset) % 1) + 1) % 1;
            nutrientCurves[orb.curveIdx].getPointAt(t, tmpOrbPos);
            orb.mesh.position.copy(tmpOrbPos);
            const mat = orb.mesh.material as THREE.MeshBasicMaterial;
            mat.opacity = mNorm > 0.2 ? Math.sin(t * Math.PI) * 0.85 : 0.15;
          }

          for (const [id, objs] of partGroups.entries()) {
            const active =
              st.activePartId === id ||
              (id === 'tree-roots' && mNorm > 0.55) ||
              (id === 'tree-canopy' && eNorm > 0.45);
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
          for (const orb of nutrientOrbs) {
            orb.mesh.geometry.dispose();
            (orb.mesh.material as THREE.Material).dispose();
          }
        },
      };
    },
    [copperplateWorld],
  );

  const activePart = PARTS.find((p) => p.id === activePartId) ?? PARTS[0];

  const annotations = useMemo<SpatialAnnotation[]>(() => {
    return [
      {
        id: 'perma-aura',
        worldPos: [0.92, 2.08, -0.25],
        label: `A 成就光环 ${perma.A}% · R 繁花 ${perma.R}%`,
        sublabel: '胜任成就感与积极人际支持',
        tone: 'gold',
        visible: true,
      },
      {
        id: 'perma-canopy',
        worldPos: [-1.28, 1.46, 0.25],
        label: `P 主枝 ${perma.P}% · E 叶片 ${perma.E}%`,
        sublabel: '拓展行为库存 × 心流全身心投入',
        tone: 'cyan',
        visible: true,
      },
      {
        id: 'perma-roots',
        worldPos: [0.82, 0.28, 0.42],
        label: `M 意义根系 ${perma.M}%`,
        sublabel: '玻璃根箱：青色养分自地下根须上输',
        tone: 'cyan',
        visible: true,
      },
    ];
  }, [perma]);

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
      title="积极心理学 · PERMA 生长之树"
      subtitle="程序化枝干与玻璃剖面根箱（枝 · 叶 · 花 · 根 · 光）"
      sourceRef="Seligman (2011) / Csikszentmihalyi (1990) / Peterson & Seligman (2004)"
      parts={PARTS}
      tourStops={TOUR_STOPS}
      activePartId={activePartId}
      exploded={exploded}
      webglAvailable={webglAvailable}
      fps={fps}
      teachingNote={teachingNote}
      linkedExperiment={{ id: 'hawthorne', label: '前往霍桑效应现场实验' }}
      stageTag={`${activePart.label} · 综合繁荣度 ${Math.round((perma.P + perma.E + perma.R + perma.M + perma.A) / 5)}%`}
      stageNotice={teachingNote.body}
      soundEnabled={soundEnabled}
      onToggleSound={() => setSoundEnabled((s) => !s)}
      onToggleExplode={() => setExploded((v) => !v)}
      onSelectPart={handleSelectPart}
      onResetView={() => {
        setExploded(false);
        setActivePartId('tree-branches');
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
          <circle cx="180" cy="78" r={18 + perma.E * 0.35} fill="#0B3D44" fillOpacity="0.6" stroke="#9DE2DC" />
          <circle cx="132" cy="72" r={6 + perma.R * 0.12} fill="#F5C76A" fillOpacity="0.65" />
          <circle cx="228" cy="72" r={6 + perma.R * 0.12} fill="#F5C76A" fillOpacity="0.65" />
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
                onChange={(e) => {
                  const val = Number(e.target.value);
                  updatePerma(sp.key, val);
                  experimentSfx.chimePulse(soundEnabledRef.current, 420 + val * 2.5);
                }}
                className="h-1.5 w-full cursor-pointer accent-[var(--accent-gold)]"
              />
            </div>
          ))}
        </div>
      }
    />
  );
}
