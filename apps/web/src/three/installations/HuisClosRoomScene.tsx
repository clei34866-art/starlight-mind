import { useCallback, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  COPPERPLATE_DEFAULTS,
  createEngravingLineMaterial,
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

const PARTS: InstallationPartInfo[] = [
  {
    id: 'sofa-crimson',
    label: '酒红 / 深蓝 / 菠菜绿三沙发',
    concept: '他者与目光三角',
    explanation: '第二帝国封闭客厅摆放三张不同色彩沙发，三人彼此构成永不合眼的凝视循环——「他人即地狱」。',
    nodeSlug: 'the-other',
    cameraPos: [3.45, 2.55, 3.85],
    cameraTarget: [0.02, 0.78, -0.08],
  },
  {
    id: 'mantel-no-mirror',
    label: '无镜壁炉',
    concept: '失去镜中自证与「自欺」',
    explanation: '壁炉上方特意不设任何镜子：人不再能靠自恋式独照确认自己是谁，只能在他人的注视里辨认或逃避自我。',
    nodeSlug: 'bad-faith',
    cameraPos: [2.15, 1.92, 2.85],
    cameraTarget: [0.0, 1.16, -0.98],
  },
  {
    id: 'bronze-statue',
    label: '巴伯迪安铜像',
    concept: '凝固化为物（自欺）',
    explanation: '萨特在剧中把壁炉台上的铜像当作沉重不变、拒绝自由的「自在存在」对照，反衬人无法逃避自我抉择的处境。',
    nodeSlug: 'bad-faith',
    cameraPos: [1.55, 1.68, 2.15],
    cameraTarget: [0.0, 1.24, -1.0],
  },
  {
    id: 'paper-knife',
    label: '桌上的裁纸刀',
    concept: '无法终结的绝对自由',
    explanation: '桌上的裁纸刀象征对决或终结幻想，但亡灵已无法彼此杀死——逃向“不可能的终结”无济于事，人必须面对自由重担。',
    nodeSlug: 'radical-freedom',
    cameraPos: [1.75, 1.38, 1.85],
    cameraTarget: [0.0, 0.48, 0.05],
  },
  {
    id: 'salon-door',
    label: '敞开而不离开的大门',
    concept: '存在先于本质',
    explanation: '剧终前沉重客厅大门自行打开，然而三人仍留在这间没有刑具的房间里——枷锁来自他们对他人目光的依赖与怯懦，而非门锁。',
    nodeSlug: 'existence-precedes-essence',
    cameraPos: [-1.45, 1.72, 2.95],
    cameraTarget: [1.15, 0.88, -0.15],
  },
];

const TOUR_STOPS: TourStop[] = [
  {
    title: '没有镜子与窗户的第二帝国客厅',
    narration: '全剧发生在 1944 年首演的封闭客厅里：无窗、无镜、无拷打刑具，只剩三张色彩各异的沙发。',
    partId: 'mantel-no-mirror',
    cameraPos: [2.15, 1.92, 2.85],
    cameraTarget: [0.0, 1.16, -0.98],
    durationSec: 10,
  },
  {
    title: '三枚平面剪影与他者凝视三角',
    narration: '在加尔森、伊内丝与埃丝黛尔的三角注视中，每人都在别人眼里沦为被定型的客体，无从通过照镜子逃逸。',
    partId: 'sofa-crimson',
    cameraPos: [3.45, 2.55, 3.85],
    cameraTarget: [0.02, 0.78, -0.08],
    durationSec: 10,
  },
  {
    title: '裁纸刀与铜像：无法杀死他人的困局',
    narration: '举起桌上的裁纸刀刺向彼此却毫发无损，铜像般凝固的目光才是让人无处可逃的真正惩罚。',
    partId: 'paper-knife',
    cameraPos: [1.75, 1.38, 1.85],
    cameraTarget: [0.0, 0.48, 0.05],
    durationSec: 9,
  },
  {
    title: '门已打开，为什么依然留步？',
    narration: '客厅大门轰然敞开，却无一人迈出——当自由选择太令人眩晕，「留在他人的定义里」反而成了习惯性的自欺。',
    partId: 'salon-door',
    cameraPos: [-1.45, 1.72, 2.95],
    cameraTarget: [1.15, 0.88, -0.15],
    durationSec: 9,
  },
];

const GAZE_TRIANGLE_CURVE = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(-0.82, 0.82, -0.34),
    new THREE.Vector3(0.72, 0.82, -0.3),
    new THREE.Vector3(0.0, 0.82, 0.68),
  ],
  true,
);

function tagObjectTree(obj: THREE.Object3D, partId: string, buckets: Map<string, THREE.Object3D[]>) {
  obj.traverse((child) => {
    child.userData.partId = partId;
  });
  const arr = buckets.get(partId) ?? [];
  arr.push(obj);
  buckets.set(partId, arr);
}

export default function HuisClosRoomScene({
  ism,
  copperplateWorld,
  webglAvailable,
  onWebGLUnavailable,
  onOpenNodeSlug,
  onOpenExperiment,
}: InstallationCommonProps) {
  const [exploded, setExploded] = useState(true);
  const [doorOpen, setDoorOpen] = useState(false);
  const [gazeFocus, setGazeFocus] = useState(true);
  const [activePartId, setActivePartId] = useState<string | null>('sofa-crimson');
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [fps, setFps] = useState<number | null>(null);
  const [renderTrigger, setRenderTrigger] = useState(0);
  const [teachingNote, setTeachingNote] = useState<TeachingNote>({
    title: '《禁闭》的房间 · 舞台核对笔记',
    body: '对照萨特 1944 年原剧舞台说明：三张沙发（法语通行本记酒红、菠菜绿、深蓝，中译颜色措辞：待人工核对）、巴伯迪安铜像、裁纸刀，客厅无镜子，剧终门打开但无人离开。',
    nodeSlug: 'the-other',
  });

  const soundEnabledRef = useRef(false);
  soundEnabledRef.current = soundEnabled;

  const sceneStateRef = useRef({
    exploded: true,
    doorOpen: false,
    gazeFocus: true,
    activePartId: 'sofa-crimson' as string | null,
  });

  sceneStateRef.current.exploded = exploded;
  sceneStateRef.current.doorOpen = doorOpen;
  sceneStateRef.current.gazeFocus = gazeFocus;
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
    if (stop.partId === 'salon-door') setDoorOpen(true);
    const part = PARTS.find((p) => p.id === stop.partId);
    setTeachingNote({
      title: stop.title,
      body: stop.narration,
      nodeSlug: part?.nodeSlug ?? 'the-other',
    });
    setRenderTrigger((k) => k + 1);
  }, []);

  const setupScene = useCallback(
    ({ scene, requestRender }: CopperplateSceneSetupContext): CopperplateSceneHooks => {
      let disposed = false;
      let loadedDispose: (() => void) | null = null;
      const partGroups = new Map<string, THREE.Object3D[]>();

      let leftWall: THREE.Object3D | undefined;
      let ceilingRing: THREE.Object3D | undefined;
      let doorLeaf: THREE.Object3D | undefined;
      let doorVoid: THREE.Object3D | undefined;

      // Crimson-gold triangular gaze beams & orbiting gaze beads connecting all 3 silhouettes
      const gazePts = [
        new THREE.Vector3(-0.82, 0.82, -0.34),
        new THREE.Vector3(0.72, 0.82, -0.3),
        new THREE.Vector3(0.0, 0.82, 0.68),
      ];
      const gazeMat = createEngravingLineMaterial({ color: '#E0635A', opacity: 0.9 });
      const gazeTriangle = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(gazePts), gazeMat);
      scene.add(gazeTriangle);

      const gazeBeads: Array<{ mesh: THREE.Mesh; offset: number }> = [];
      for (let i = 0; i < 3; i += 1) {
        const bGeo = new THREE.SphereGeometry(0.028, 10, 8);
        const bMat = new THREE.MeshBasicMaterial({
          color: '#E0635A',
          transparent: true,
          opacity: 0.9,
        });
        const bead = new THREE.Mesh(bGeo, bMat);
        scene.add(bead);
        gazeBeads.push({ mesh: bead, offset: i / 3 });
      }

      void loadCopperplateModel('/models/inst-existentialism.glb', copperplateWorld)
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
          leftWall = res.byName.get('anim_wall_left');
          ceilingRing = res.byName.get('anim_ceiling_ring');
          doorLeaf = res.byName.get('anim_door_leaf');
          doorVoid = res.byName.get('anim_door_void_noedge');

          if (leftWall) tagObjectTree(leftWall, 'mantel-no-mirror', partGroups);
          if (ceilingRing) tagObjectTree(ceilingRing, 'mantel-no-mirror', partGroups);
          if (doorLeaf) tagObjectTree(doorLeaf, 'salon-door', partGroups);
          if (doorVoid) {
            tagObjectTree(doorVoid, 'salon-door', partGroups);
            setCopperplateSignalColor(doorVoid, '#F5C76A');
          }

          requestRender();
        })
        .catch(() => {});

      let explodeT = 1;
      let doorAngle = 0;
      const tmpVec = new THREE.Vector3();

      return {
        update: (dt, elapsed) => {
          const st = sceneStateRef.current;

          const targetExp = st.exploded ? 1 : 0;
          explodeT += (targetExp - explodeT) * Math.min(1, dt * 6);
          if (leftWall) leftWall.position.x = -1.46 - explodeT * 0.56;
          if (ceilingRing) ceilingRing.position.y = 1.91 + explodeT * 0.58;

          // Hinge door swings outward (+Y rotation carries +Z edge -> +X exterior void)
          const targetDoor = st.doorOpen ? Math.PI * 0.48 : 0;
          doorAngle += (targetDoor - doorAngle) * Math.min(1, dt * 4.8);
          if (doorLeaf) doorLeaf.rotation.y = doorAngle;
          if (doorVoid) {
            setCopperplateEmissive(doorVoid, st.doorOpen ? 1.15 : 0.02);
            setCopperplateDim(doorVoid, st.doorOpen ? 1.35 : 0.2);
          }

          // Triangular inescapable gaze stays active even when the door stands wide open!
          gazeTriangle.visible = st.gazeFocus;
          gazeMat.opacity = st.doorOpen ? 0.94 : 0.55 + 0.35 * Math.sin(elapsed * 2.5);

          const tSafe = Math.max(0, elapsed);
          for (const gb of gazeBeads) {
            gb.mesh.visible = st.gazeFocus;
            if (!st.gazeFocus) continue;
            const u = (((tSafe * 0.38 + gb.offset) % 1) + 1) % 1;
            GAZE_TRIANGLE_CURVE.getPointAt(u, tmpVec);
            gb.mesh.position.copy(tmpVec);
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
          gazeTriangle.geometry.dispose();
          gazeMat.dispose();
          for (const gb of gazeBeads) {
            gb.mesh.geometry.dispose();
            (gb.mesh.material as THREE.Material).dispose();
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
        id: 'huis-gaze',
        worldPos: [-0.82, 1.08, -0.34],
        label: '他者凝视三角',
        sublabel: gazeFocus ? '三人目光锁死中央 · 无法自证' : '已隐藏视线（结构仍存）',
        tone: 'crimson',
        visible: activePartId === 'sofa-crimson' || doorOpen,
      },
      {
        id: 'huis-mirror',
        worldPos: [0.0, 1.66, -1.04],
        label: '无镜空框',
        sublabel: '没有镜子——只能在他眼中见己',
        tone: 'gold',
        visible: activePartId === 'mantel-no-mirror' || activePartId === 'bronze-statue',
      },
      {
        id: 'huis-knife',
        worldPos: [0.0, 0.62, 0.05],
        label: '桌上裁纸刀',
        sublabel: '无法杀死彼此的“绝对自由”困境',
        tone: 'gold',
        visible: activePartId === 'paper-knife',
      },
      {
        id: 'huis-door',
        worldPos: [1.44, 1.46, 0.02],
        label: doorOpen ? '大门已彻底敞开' : '沉重客厅大门',
        sublabel: doorOpen ? '无门锁阻拦，却无人站起离开' : '点击右下按钮推开大门',
        tone: doorOpen ? 'gold' : 'muted',
        visible: true,
      },
    ];
  }, [activePartId, gazeFocus, doorOpen]);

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
      title="《禁闭》的房间"
      subtitle="1944 第二帝国客厅 · 无镜空间、三色沙发、铜像与裁纸刀"
      sourceRef="Sartre (1944)《禁闭》舞台文本（中译色彩细分待人工核对）"
      parts={PARTS}
      tourStops={TOUR_STOPS}
      activePartId={activePartId}
      exploded={exploded}
      webglAvailable={webglAvailable}
      fps={fps}
      teachingNote={teachingNote}
      linkedExperiment={{ id: 'milgram', label: '前往米尔格拉姆权威服从实验' }}
      stageTag={doorOpen ? '大门已敞开 · 为何三人仍未离座？' : `${activePart.label} · ${activePart.concept}`}
      stageNotice={teachingNote.body}
      soundEnabled={soundEnabled}
      onToggleSound={() => setSoundEnabled((s) => !s)}
      onToggleExplode={() => setExploded((v) => !v)}
      onSelectPart={handleSelectPart}
      onResetView={() => {
        setExploded(true);
        setActivePartId('sofa-crimson');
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
          ariaLabel="存在主义《禁闭》客厅 3D 思想装置"
          testId="installation-viewport"
          setupScene={setupScene}
          onFpsSample={setFps}
          onWebGLUnavailable={onWebGLUnavailable}
        />
      }
      fallback2D={
        <svg viewBox="0 0 360 220" className="mx-auto h-52 w-full max-w-[380px]">
          <rect x="44" y="24" width="272" height="170" fill="#0B112B" stroke="#D9A441" strokeWidth="1.4" />
          <line x1="100" y1="68" x2="260" y2="68" stroke="#E0635A" strokeDasharray={gazeFocus ? 'none' : '4 4'} />
          <line x1="100" y1="68" x2="180" y2="154" stroke="#E0635A" />
          <line x1="260" y1="68" x2="180" y2="154" stroke="#E0635A" />
          <rect x="76" y="54" width="48" height="26" rx="4" fill="#3A1822" stroke="#D97B86" />
          <rect x="236" y="54" width="48" height="26" rx="4" fill="#173322" stroke="#7BC99A" />
          <rect x="156" y="142" width="48" height="26" rx="4" fill="#172844" stroke="#82AEE6" />
          <circle cx="180" cy="102" r="10" fill="none" stroke="#E8C47A" />
          <text x="180" y="38" textAnchor="middle" fill="#E8C47A" fontSize="14">
            {doorOpen ? '大门已敞开 · 三人均未离座' : '无镜客厅 · 他者三角凝视'}
          </text>
        </svg>
      }
      controls={
        <div className="space-y-3">
          <div className="text-[14px] font-medium text-[var(--text-primary)]">
            舞台情境控制（与《禁闭》剧本联动）
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              data-testid="huisclos-gaze-btn"
              onClick={() => {
                setGazeFocus((v) => !v);
                setActivePartId('sofa-crimson');
                experimentSfx.chimePulse(soundEnabledRef.current, 440);
                setTeachingNote({
                  title: '三角凝视与「他人即地狱」',
                  body: '客厅没有镜子也没有刑具，每个人借他人目光不断把彼此固化为物件——即便没有任何物理惩罚，凝视本身已是囚笼。',
                  nodeSlug: 'the-other',
                });
                setRenderTrigger((k) => k + 1);
              }}
              className={`cursor-pointer rounded-[var(--radius-control)] border px-3 py-2 text-left text-[14px] transition ${
                gazeFocus
                  ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] text-[var(--accent-gold-light)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              {gazeFocus ? '隐藏 / 聚焦：他者三角凝视线（已开启）' : '显示：他者三角凝视线'}
            </button>

            <button
              type="button"
              data-testid="huisclos-door-btn"
              onClick={() => {
                const next = !doorOpen;
                setDoorOpen(next);
                setActivePartId('salon-door');
                experimentSfx.chimePulse(soundEnabledRef.current, next ? 587 : 330);
                setTeachingNote({
                  title: next ? '剧终门已打开 · 为何三人均未离开' : '客厅大门重新合拢',
                  body: next
                    ? '门打开后既无人推门出走，彼此视线依然锁死在房间中央：逃避选择责任、将自我定义外包给他人评价，才是真正的自欺。'
                    : '紧闭的大门最初看似物理困局，实则是内在依赖关系的戏剧外化。',
                  nodeSlug: 'existence-precedes-essence',
                });
                setRenderTrigger((k) => k + 1);
              }}
              className={`cursor-pointer rounded-[var(--radius-control)] border px-3 py-2 text-left text-[14px] transition ${
                doorOpen
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)] font-semibold text-[var(--text-on-accent)]'
                  : 'border-[var(--accent-gold-border)] bg-[var(--gold-veil)] text-[var(--accent-gold-light)]'
              }`}
            >
              {doorOpen ? '关闭大门（复原封闭客厅）' : '打开大门（看三人是否离开）'}
            </button>

            <button
              type="button"
              onClick={() => handleSelectPart('paper-knife', false)}
              className="cursor-pointer rounded-[var(--radius-control)] border border-[var(--border-subtle)] px-3 py-2 text-left text-[14px] text-[var(--text-secondary)] hover:border-[var(--accent-gold-border)] hover:text-[var(--text-primary)]"
            >
              检视无镜壁炉、铜像与裁纸刀
            </button>
          </div>
        </div>
      }
    />
  );
}
