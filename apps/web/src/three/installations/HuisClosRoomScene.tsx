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
import {
  createEngravedMesh,
  createSilhouettePlane,
  tagPart,
} from '../copperplate/copperplateHelpers';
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
    cameraPos: [4.2, 2.7, 4.6],
    cameraTarget: [0, 0.25, 0],
  },
  {
    id: 'mantel-no-mirror',
    label: '无镜壁炉',
    concept: '失去镜中自证与「自欺」',
    explanation: '壁炉上方特意不设任何镜子：人不再能靠自恋式独照确认自己是谁，只能在他人的注视里辨认或逃避自我。',
    nodeSlug: 'bad-faith',
    cameraPos: [3.2, 2.1, 3.8],
    cameraTarget: [0, 0.65, -1.55],
  },
  {
    id: 'bronze-statue',
    label: '巴伯迪安铜像',
    concept: '凝固化为物（自欺）',
    explanation: '萨特在剧中把壁炉台上的铜像当作沉重不变、拒绝自由的「自在存在」对照，反衬人无法逃避自我抉择的处境。',
    nodeSlug: 'bad-faith',
    cameraPos: [2.2, 1.85, 2.8],
    cameraTarget: [0, 1.0, -1.55],
  },
  {
    id: 'paper-knife',
    label: '桌上的裁纸刀',
    concept: '无法终结的绝对自由',
    explanation: '桌上的裁纸刀象征对决或终结幻想，但亡灵已无法彼此杀死——逃向“不可能的终结”无济于事，人必须面对自由重担。',
    nodeSlug: 'radical-freedom',
    cameraPos: [2.4, 1.75, 2.5],
    cameraTarget: [0, 0.35, 0.05],
  },
  {
    id: 'salon-door',
    label: '敞开而不离开的大门',
    concept: '存在先于本质',
    explanation: '剧终前沉重客厅大门自行打开，然而三人仍留在这间没有刑具的房间里——枷锁来自他们对他人目光的依赖与怯懦，而非门锁。',
    nodeSlug: 'existence-precedes-essence',
    cameraPos: [-2.8, 2.2, 4.2],
    cameraTarget: [1.55, 0.65, -1.6],
  },
];

const TOUR_STOPS: TourStop[] = [
  {
    title: '没有镜子与窗户的第二帝国客厅',
    narration: '全剧发生在 1944 年首演的封闭客厅里：无窗、无镜、无拷打刑具，只剩三张色彩各异的沙发。',
    partId: 'mantel-no-mirror',
    cameraPos: [3.2, 2.1, 3.8],
    cameraTarget: [0, 0.65, -1.55],
    durationSec: 10,
  },
  {
    title: '三枚平面剪影与他者凝视三角',
    narration: '在加尔森、伊内丝与埃丝黛尔的三角注视中，每人都在别人眼里沦为被定型的客体，无从通过照镜子逃逸。',
    partId: 'sofa-crimson',
    cameraPos: [4.2, 2.7, 4.6],
    cameraTarget: [0, 0.25, 0],
    durationSec: 10,
  },
  {
    title: '裁纸刀与铜像：无法杀死他人的困局',
    narration: '举起桌上的裁纸刀刺向彼此却毫发无损，铜像般凝固的目光才是让人无处可逃的真正惩罚。',
    partId: 'paper-knife',
    cameraPos: [2.4, 1.75, 2.5],
    cameraTarget: [0, 0.35, 0.05],
    durationSec: 9,
  },
  {
    title: '门已打开，为什么依然留步？',
    narration: '客厅大门轰然敞开，却无一人迈出——当自由选择太令人眩晕，「留在他人的定义里」反而成了习惯性的自欺。',
    partId: 'salon-door',
    cameraPos: [-2.8, 2.2, 4.2],
    cameraTarget: [1.55, 0.65, -1.6],
    durationSec: 9,
  },
];

// Simple seated silhouette polygon (flat plane cutout, strictly NO 3D human model)
const SEATED_SILHOUETTE_PTS: Array<[number, number]> = [
  [-0.14, 0],
  [0.14, 0],
  [0.17, 0.44],
  [0.1, 0.62],
  [0.09, 0.82],
  [0.0, 0.9],
  [-0.09, 0.82],
  [-0.1, 0.62],
  [-0.17, 0.44],
];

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
  const [fps, setFps] = useState<number | null>(null);
  const [renderTrigger, setRenderTrigger] = useState(0);
  const [teachingNote, setTeachingNote] = useState<TeachingNote>({
    title: '《禁闭》的房间 · 舞台核对笔记',
    body: '对照萨特 1944 年原剧舞台说明：三张沙发（法语通行本记酒红、菠菜绿、深蓝，中译颜色措辞：待人工核对）、巴伯迪安铜像、裁纸刀，客厅无镜子，剧终门打开但无人离开。',
    nodeSlug: 'the-other',
  });

  const sceneStateRef = useRef({
    exploded: true,
    doorOpen: false,
    gazeFocus: true,
    activePartId: 'sofa-crimson' as string | null,
    pendingFlyTo: null as { pos: [number, number, number]; target: [number, number, number] } | null,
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
      sceneStateRef.current.pendingFlyTo = { pos: part.cameraPos, target: part.cameraTarget };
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

    const room = new THREE.Group();
    scene.add(room);

    // Floor & wainscot walls
    const floor = createEngravedMesh(new THREE.BoxGeometry(4.6, 0.14, 3.8), copperplateWorld, {
      partId: 'sofa-crimson',
      toneBias: -0.14,
    });
    floor.position.set(0, -0.5, 0);
    room.add(floor);

    const backWall = createEngravedMesh(
      new THREE.BoxGeometry(4.6, 2.3, 0.12),
      copperplateWorld,
      { partId: 'mantel-no-mirror', toneBias: -0.06 },
    );
    backWall.position.set(0, 0.72, -1.86);
    room.add(backWall);

    const leftWall = createEngravedMesh(
      new THREE.BoxGeometry(0.12, 2.3, 3.8),
      copperplateWorld,
      { partId: 'mantel-no-mirror', toneBias: -0.08 },
    );
    leftWall.position.set(-2.26, 0.72, 0);
    room.add(leftWall);

    const rightWall = createEngravedMesh(
      new THREE.BoxGeometry(0.12, 2.3, 3.8),
      copperplateWorld,
      { partId: 'mantel-no-mirror', toneBias: -0.08 },
    );
    rightWall.position.set(2.26, 0.72, 0);
    room.add(rightWall);

    // Ceiling chandelier ring (lifts up on exploded cutaway)
    const ceilingRing = createEngravedMesh(
      new THREE.TorusGeometry(0.65, 0.03, 10, 32),
      copperplateWorld,
      { partId: 'mantel-no-mirror', toneBias: 0.2, emissiveBoost: 0.16 },
    );
    ceilingRing.rotation.x = Math.PI / 2;
    ceilingRing.position.set(0, 1.95, 0);
    room.add(ceilingRing);

    // Mantelpiece + Blank Mirrorless Wall Frame
    const mantel = createEngravedMesh(new THREE.BoxGeometry(1.42, 0.86, 0.36), copperplateWorld, {
      partId: 'mantel-no-mirror',
      toneBias: 0.08,
    });
    mantel.position.set(-0.2, -0.02, -1.62);
    const noMirrorFrame = createEngravedMesh(
      new THREE.BoxGeometry(1.06, 0.92, 0.05),
      copperplateWorld,
      { partId: 'mantel-no-mirror', toneBias: -0.22 },
    );
    noMirrorFrame.position.set(-0.2, 1.05, -1.78);
    room.add(mantel, noMirrorFrame);
    reg('mantel-no-mirror', mantel);
    reg('mantel-no-mirror', noMirrorFrame);

    // Barbedienne Bronze Statue on Mantelpiece
    const statueGroup = new THREE.Group();
    statueGroup.position.set(-0.2, 0.65, -1.6);
    const statuePedestal = createEngravedMesh(
      new THREE.CylinderGeometry(0.14, 0.18, 0.24, 10),
      copperplateWorld,
      { partId: 'bronze-statue', toneBias: 0.1 },
    );
    const statueBody = createEngravedMesh(
      new THREE.IcosahedronGeometry(0.22, 0),
      copperplateWorld,
      { partId: 'bronze-statue', toneBias: 0.24, emissiveBoost: 0.16 },
    );
    statueBody.position.set(0, 0.24, 0);
    statueGroup.add(statuePedestal, statueBody);
    room.add(statueGroup);
    reg('bronze-statue', statueGroup);

    // Hinged Salon Door (Swings open!)
    const doorPivot = new THREE.Group();
    doorPivot.position.set(1.18, 0.42, -1.76);
    const doorLeaf = createEngravedMesh(
      new THREE.BoxGeometry(0.82, 1.72, 0.07),
      copperplateWorld,
      { partId: 'salon-door', toneBias: 0.14, emissiveBoost: 0.12 },
    );
    doorLeaf.position.set(0.41, 0, 0);
    doorPivot.add(doorLeaf);
    room.add(doorPivot);
    reg('salon-door', doorPivot);

    // Three Distinctly Seated Sofas + Edge Hue Markers + 3 Seated Flat Silhouettes
    const makeSofa = (
      x: number,
      z: number,
      rotY: number,
      edgeHex: string,
      silhouetteOutline: string,
    ) => {
      const g = new THREE.Group();
      g.position.set(x, -0.24, z);
      g.rotation.y = rotY;
      const seat = createEngravedMesh(new THREE.BoxGeometry(1.18, 0.34, 0.56), copperplateWorld, {
        partId: 'sofa-crimson',
        toneBias: 0.1,
        edgeColor: edgeHex,
      });
      const back = createEngravedMesh(new THREE.BoxGeometry(1.18, 0.52, 0.14), copperplateWorld, {
        partId: 'sofa-crimson',
        toneBias: 0.14,
        edgeColor: edgeHex,
      });
      back.position.set(0, 0.3, -0.21);
      g.add(seat, back);

      // Flat luminous silhouette seated on the sofa (STRICTLY NO 3D human mesh)
      const fig = createSilhouettePlane(SEATED_SILHOUETTE_PTS, copperplateWorld, 'sofa-crimson', silhouetteOutline);
      fig.position.set(0, 0.18, 0.04);
      g.add(fig);

      room.add(g);
      reg('sofa-crimson', g);
    };

    makeSofa(-1.25, -0.35, Math.PI * 0.32, '#D97B86', '#F2B8BE'); // Wine red
    makeSofa(1.28, -0.22, -Math.PI * 0.34, '#7BC99A', '#BCE8CB'); // Spinach green
    makeSofa(0, 1.15, Math.PI, '#82AEE6', '#C2DAFA'); // Deep blue

    // Central Gueridon Table + Paper Knife
    const tableBase = createEngravedMesh(
      new THREE.CylinderGeometry(0.42, 0.18, 0.62, 16),
      copperplateWorld,
      { partId: 'paper-knife', toneBias: 0.05 },
    );
    tableBase.position.set(0, -0.1, 0.05);
    const paperKnife = createEngravedMesh(
      new THREE.BoxGeometry(0.42, 0.025, 0.06),
      copperplateWorld,
      { partId: 'paper-knife', toneBias: 0.3, emissiveBoost: 0.25 },
    );
    paperKnife.position.set(0.02, 0.23, 0.05);
    paperKnife.rotation.y = 0.52;
    room.add(tableBase, paperKnife);
    reg('paper-knife', paperKnife);
    reg('paper-knife', tableBase);

    // Golden Triangular Gaze Sightlines connecting all 3 silhouettes
    const gazePts = [
      new THREE.Vector3(-1.12, 0.68, -0.28),
      new THREE.Vector3(1.14, 0.68, -0.18),
      new THREE.Vector3(0, 0.68, 1.05),
      new THREE.Vector3(-1.12, 0.68, -0.28),
    ];
    const gazeMat = createEngravingLineMaterial({ color: '#F2DCA8', opacity: 0.88 });
    const gazeTriangle = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(gazePts), gazeMat);
    room.add(gazeTriangle);

    let explodeT = 1;
    let doorAngle = 0;

    return {
      update: (dt, elapsed) => {
        const st = sceneStateRef.current;
        if (st.pendingFlyTo) {
          flyTo(st.pendingFlyTo.pos, st.pendingFlyTo.target);
          st.pendingFlyTo = null;
        }

        const targetExp = st.exploded ? 1 : 0;
        explodeT += (targetExp - explodeT) * Math.min(1, dt * 6);
        leftWall.position.x = -2.26 - explodeT * 0.55;
        rightWall.position.x = 2.26 + explodeT * 0.55;
        ceilingRing.position.y = 1.95 + explodeT * 0.52;

        const targetDoor = st.doorOpen ? -Math.PI * 0.44 : 0;
        doorAngle += (targetDoor - doorAngle) * Math.min(1, dt * 4.5);
        doorPivot.rotation.y = doorAngle;

        gazeTriangle.visible = st.gazeFocus;
        gazeMat.opacity = st.doorOpen
          ? 0.92
          : 0.55 + 0.3 * Math.sin(elapsed * 2.5);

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
      onToggleExplode={() => setExploded((v) => !v)}
      onSelectPart={handleSelectPart}
      onResetView={() => {
        sceneStateRef.current.pendingFlyTo = { pos: [4.5, 3.0, 4.9], target: [0, 0.25, -0.2] };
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
          cameraPosition={[4.5, 3.0, 4.9]}
          cameraTarget={[0, 0.25, -0.2]}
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
          <line x1="100" y1="68" x2="260" y2="68" stroke="#F2DCA8" strokeDasharray={gazeFocus ? 'none' : '4 4'} />
          <line x1="100" y1="68" x2="180" y2="154" stroke="#F2DCA8" />
          <line x1="260" y1="68" x2="180" y2="154" stroke="#F2DCA8" />
          <rect x="76" y="54" width="48" height="26" rx="4" fill="#3A1822" stroke="#D97B86" />
          <rect x="236" y="54" width="48" height="26" rx="4" fill="#173322" stroke="#7BC99A" />
          <rect x="156" y="142" width="48" height="26" rx="4" fill="#172844" stroke="#82AEE6" />
          <circle cx="180" cy="102" r="10" fill="none" stroke="#E8C47A" />
          <text x="180" y="38" textAnchor="middle" fill="#E8C47A" fontSize="11">
            {doorOpen ? '大门已敞开 · 三人均未离座' : '无镜封闭客厅 · 他者三角凝视'}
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
