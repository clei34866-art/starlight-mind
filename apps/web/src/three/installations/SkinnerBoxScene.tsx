import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

type ScheduleKind = 'FR' | 'VR' | 'FI' | 'VI' | 'EXT';

interface RecorderPoint {
  t: number;
  cum: number;
  reinforced?: boolean;
}

const SCHEDULE_META: Record<
  ScheduleKind,
  { label: string; short: string; title: string; body: string }
> = {
  FR: {
    label: 'FR 固定比率',
    short: '每 4 次反应给食 1 次',
    title: '固定比率强化（FR-4）',
    body: '每完成固定次数按压后立即获得食丸。累积记录曲线呈「高斜率阶梯形」，每次获食后常见短暂的强化后停顿（post-reinforcement pause）。',
  },
  VR: {
    label: 'VR 可变比率',
    short: '平均每 4 次随机给食',
    title: '可变比率强化（VR-4）',
    body: '强化所需反应次数围绕均值随机波动。由于无法预测下一次何时落丸，反应率保持高而稳定的直线斜率，且最抗消退。',
  },
  FI: {
    label: 'FI 固定时距',
    short: '每隔 5 秒后首次按压给食',
    title: '固定时距强化（FI-5s）',
    body: '上一丸落下并经过固定时长后的第一次按压才获强化。受试者在时距初段停顿，临近末段加速，绘出经典的「扇贝形（Scalloping）」累积曲线。',
  },
  VI: {
    label: 'VI 可变时距',
    short: '随机时距均值 4 秒后给食',
    title: '可变时距强化（VI-4s）',
    body: '可获得强化的最短等待时间随机波动，带来持续、平稳且中速的稳定反应斜率，几乎没有明显暂停。',
  },
  EXT: {
    label: 'EXT 消退',
    short: '切断食丸供给',
    title: '消退程序（Extinction）',
    body: '切断强化后往往先出现短暂的「消退爆发」（短时高频按压），随后反应斜率逐渐放缓直至趋于水平线。',
  },
};

const PARTS: InstallationPartInfo[] = [
  {
    id: 'lever',
    label: '操作杠杆',
    concept: '操作性条件作用',
    explanation: '受试者主动按压杠杆改变了环境后果；当按压带来食丸，这一行为在后续情境中概率上升。',
    nodeSlug: 'operant-conditioning',
    cameraPos: [3.2, 1.8, 3.0],
    cameraTarget: [0.55, 0.2, 0.25],
  },
  {
    id: 'pellet-chute',
    label: '食丸分配槽',
    concept: '效果律与正强化',
    explanation: '紧随杠杆反应掉落的食丸作为正强化物，验证桑代克与斯金纳总结的后果塑形原理。',
    nodeSlug: 'law-of-effect',
    cameraPos: [3.3, 1.5, 2.7],
    cameraTarget: [0.7, -0.35, -0.35],
  },
  {
    id: 'signal-lamp',
    label: '辨别信号灯',
    concept: '辨别刺激与泛化',
    explanation: '上方信号灯亮起时按压才可能获益，说明前因线索如何获得控制行为发生的辨别功能。',
    nodeSlug: 'stimulus-generalization',
    cameraPos: [2.8, 2.6, 3.2],
    cameraTarget: [0.6, 0.95, 0.2],
  },
  {
    id: 'recorder',
    label: '累积记录器',
    concept: '间歇强化程序',
    explanation: '外接纸带以恒速走纸、每次反应上移一格；斜率越陡表示此刻反应越快，水平线表示无反应。',
    nodeSlug: 'reinforcement-schedules',
    cameraPos: [-3.3, 1.9, 3.4],
    cameraTarget: [-1.85, 0.05, 0.15],
  },
  {
    id: 'grid-floor',
    label: '栅格地板',
    concept: '消退与行为塑造',
    explanation: '可控栅格地板与模块化箱体隔绝外界干扰，使强化与消退实验得失分离、精确测量。',
    nodeSlug: 'extinction-and-shaping',
    cameraPos: [2.4, 2.1, 3.9],
    cameraTarget: [0, -0.75, 0],
  },
  {
    id: 'chamber',
    label: '斯金纳箱体',
    concept: '伯尔赫斯·斯金纳',
    explanation: '斯金纳将心理测量重心由「刺激-反射」转向「行为-后果（三项应急）」的可控实验室范式。',
    nodeSlug: 'bf-skinner',
    cameraPos: [4.4, 2.8, 4.6],
    cameraTarget: [-0.3, 0.15, 0],
  },
];

const TOUR_STOPS: TourStop[] = [
  {
    title: '隔音箱与光点剪影',
    narration: '斯金纳箱隔离了无关噪声；按约定箱内不建写实动物模型，以光点表示主动探索的有机体。',
    partId: 'chamber',
    cameraPos: [4.4, 2.8, 4.6],
    cameraTarget: [-0.3, 0.15, 0],
    durationSec: 9,
  },
  {
    title: '信号灯与操作杠杆',
    narration: '辨别信号灯亮起形成前因（SD），光点主动压下杠杆（R）触发记录脉冲。',
    partId: 'lever',
    cameraPos: [3.2, 1.8, 3.0],
    cameraTarget: [0.55, 0.2, 0.25],
    durationSec: 9,
  },
  {
    title: '食丸槽与后果强化',
    narration: '当满足当前程序（FR/VR/FI/VI），分配器投入金光食丸（S+），形成三项应急闭环。',
    partId: 'pellet-chute',
    cameraPos: [3.3, 1.5, 2.7],
    cameraTarget: [0.7, -0.35, -0.35],
    durationSec: 9,
  },
  {
    title: '累积记录纸带斜率',
    narration: '旁侧纸鼓连续滚动：VR 拉出持续高斜率直线，FI 画出经典「扇贝形」脉冲波纹。',
    partId: 'recorder',
    cameraPos: [-3.3, 1.9, 3.4],
    cameraTarget: [-1.85, 0.05, 0.15],
    durationSec: 9,
  },
];

function generateInitialCurve(sched: ScheduleKind): RecorderPoint[] {
  const pts: RecorderPoint[] = [{ t: 0, cum: 0 }];
  let cum = 0;
  for (let i = 1; i <= 24; i += 1) {
    let delta = 1;
    let reinforced = false;
    if (sched === 'FR') {
      delta = i % 5 === 0 ? 0.25 : 1.25;
      reinforced = i % 5 === 4;
    } else if (sched === 'VR') {
      delta = 1.45;
      reinforced = i === 3 || i === 8 || i === 12 || i === 18 || i === 23;
    } else if (sched === 'FI') {
      const phase = i % 8;
      delta = phase < 3 ? 0.15 : phase < 6 ? 0.75 : 1.85;
      reinforced = phase === 7;
    } else if (sched === 'VI') {
      delta = 0.85;
      reinforced = i === 5 || i === 11 || i === 16 || i === 22;
    } else {
      delta = i < 6 ? 1.5 : i < 12 ? 0.65 : 0.12;
      reinforced = false;
    }
    cum += delta;
    pts.push({ t: i, cum, reinforced });
  }
  return pts;
}

export default function SkinnerBoxScene({
  ism,
  copperplateWorld,
  webglAvailable,
  onWebGLUnavailable,
  onOpenNodeSlug,
  onOpenExperiment,
}: InstallationCommonProps) {
  const [exploded, setExploded] = useState(false);
  const [schedule, setSchedule] = useState<ScheduleKind>('FI');
  const [activePartId, setActivePartId] = useState<string | null>('lever');
  const [fps, setFps] = useState<number | null>(null);
  const [autoRunning, setAutoRunning] = useState(true);
  const [renderTrigger, setRenderTrigger] = useState(0);
  const [responses, setResponses] = useState(12);
  const [reinforcements, setReinforcements] = useState(3);
  const [curve, setCurve] = useState<RecorderPoint[]>(() => generateInitialCurve('FI'));
  const [teachingNote, setTeachingNote] = useState<TeachingNote>({
    title: SCHEDULE_META.FI.title,
    body: SCHEDULE_META.FI.body,
    nodeSlug: 'reinforcement-schedules',
  });

  const sceneStateRef = useRef({
    exploded: false,
    activePartId: 'lever' as string | null,
    schedule: 'FI' as ScheduleKind,
    pressPulse: 0,
    pelletPulse: 0,
    lampOn: true,
    cumLevel: 12,
    pendingFlyTo: null as { pos: [number, number, number]; target: [number, number, number] } | null,
  });

  sceneStateRef.current.exploded = exploded;
  sceneStateRef.current.activePartId = activePartId;
  sceneStateRef.current.schedule = schedule;

  const callbacksRef = useRef({ onOpenNodeSlug });
  callbacksRef.current.onOpenNodeSlug = onOpenNodeSlug;

  const scheduleStepStateRef = useRef({
    ratioCount: 0,
    vrTarget: 3,
    lastRewardAt: 0,
    viTargetMs: 3600,
    timeStep: 24,
  });

  const triggerResponse = useCallback(
    (sched: ScheduleKind, manual: boolean) => {
      const st = scheduleStepStateRef.current;
      const now = performance.now();
      st.timeStep += 1;
      st.ratioCount += 1;

      let gotReward = false;
      let stepSlope = 1;

      if (sched === 'FR') {
        if (st.ratioCount >= 4) {
          gotReward = true;
          st.ratioCount = 0;
        }
        stepSlope = 1.2;
      } else if (sched === 'VR') {
        if (st.ratioCount >= st.vrTarget) {
          gotReward = true;
          st.ratioCount = 0;
          st.vrTarget = 2 + Math.floor((st.timeStep * 7) % 5);
        }
        stepSlope = 1.45;
      } else if (sched === 'FI') {
        const elapsedMs = now - st.lastRewardAt;
        if (elapsedMs >= 5000) {
          gotReward = true;
          st.lastRewardAt = now;
        }
        stepSlope = elapsedMs < 1800 ? 0.18 : elapsedMs < 3600 ? 0.72 : 1.75;
      } else if (sched === 'VI') {
        const elapsedMs = now - st.lastRewardAt;
        if (elapsedMs >= st.viTargetMs) {
          gotReward = true;
          st.lastRewardAt = now;
          st.viTargetMs = 2600 + ((st.timeStep * 530) % 2800);
        }
        stepSlope = 0.85;
      } else {
        gotReward = false;
        stepSlope = manual ? 0.65 : 0.08;
      }

      sceneStateRef.current.pressPulse = 1.0;
      if (gotReward) {
        sceneStateRef.current.pelletPulse = 1.0;
        setReinforcements((r) => r + 1);
      }
      setResponses((n) => n + 1);
      setCurve((prev) => {
        const last = prev[prev.length - 1] ?? { t: 0, cum: 0 };
        const nextPt: RecorderPoint = {
          t: last.t + 1,
          cum: Number((last.cum + stepSlope).toFixed(2)),
          reinforced: gotReward,
        };
        const updated = [...prev, nextPt];
        return updated.length > 36 ? updated.slice(updated.length - 36) : updated;
      });
      setRenderTrigger((k) => k + 1);
    },
    [],
  );

  // Subtle periodic simulation steps when autoRunning is active
  useEffect(() => {
    if (!autoRunning) return;
    const ms = schedule === 'VR' ? 520 : schedule === 'FR' ? 680 : schedule === 'EXT' ? 1400 : 760;
    const id = window.setInterval(() => {
      triggerResponse(schedule, false);
    }, ms);
    return () => window.clearInterval(id);
  }, [autoRunning, schedule, triggerResponse]);

  const handleSelectSchedule = (next: ScheduleKind) => {
    setSchedule(next);
    setCurve(generateInitialCurve(next));
    scheduleStepStateRef.current = {
      ratioCount: 0,
      vrTarget: 3,
      lastRewardAt: performance.now(),
      viTargetMs: 3200,
      timeStep: 24,
    };
    sceneStateRef.current.lampOn = next !== 'EXT';
    setTeachingNote({
      title: SCHEDULE_META[next].title,
      body: SCHEDULE_META[next].body,
      nodeSlug: next === 'EXT' ? 'extinction-and-shaping' : 'reinforcement-schedules',
    });
    setActivePartId('recorder');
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
      sceneStateRef.current.pendingFlyTo = {
        pos: part.cameraPos,
        target: part.cameraTarget,
      };
      if (openDrawer) {
        onOpenNodeSlug(part.nodeSlug);
      }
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
      nodeSlug: part?.nodeSlug ?? 'operant-conditioning',
    });
    sceneStateRef.current.pendingFlyTo = {
      pos: stop.cameraPos,
      target: stop.cameraTarget,
    };
  }, []);

  const setupScene = useCallback(
    ({ scene, flyTo }: CopperplateSceneSetupContext): CopperplateSceneHooks => {
    const partGroups = new Map<string, THREE.Object3D[]>();
    const registerPart = (id: string, obj: THREE.Object3D) => {
      tagPart(obj, id);
      const list = partGroups.get(id) ?? [];
      list.push(obj);
      partGroups.set(id, list);
    };

    const boxGroup = new THREE.Group();
    scene.add(boxGroup);

    // Base plinth + grid floor
    const plinth = createEngravedMesh(new THREE.BoxGeometry(2.8, 0.22, 2.2), copperplateWorld, {
      partId: 'grid-floor',
      toneBias: -0.05,
    });
    plinth.position.set(0.25, -0.92, 0);
    boxGroup.add(plinth);
    registerPart('grid-floor', plinth);

    const gridBars = new THREE.Group();
    for (let i = -5; i <= 5; i += 1) {
      const bar = createEngravedMesh(
        new THREE.CylinderGeometry(0.025, 0.025, 1.78, 8),
        copperplateWorld,
        { partId: 'grid-floor', toneBias: 0.14, addEdges: false },
      );
      bar.rotation.x = Math.PI / 2;
      bar.position.set(0.25 + i * 0.2, -0.78, 0);
      gridBars.add(bar);
    }
    boxGroup.add(gridBars);
    registerPart('grid-floor', gridBars);

    // Chamber frame & back walls
    const backWall = createEngravedMesh(
      new THREE.BoxGeometry(2.55, 1.85, 0.08),
      copperplateWorld,
      { partId: 'chamber', toneBias: -0.14 },
    );
    backWall.position.set(0.25, 0.14, -0.95);
    boxGroup.add(backWall);

    const rightWall = createEngravedMesh(
      new THREE.BoxGeometry(0.08, 1.85, 1.9),
      copperplateWorld,
      { partId: 'chamber', toneBias: 0.02 },
    );
    rightWall.position.set(1.5, 0.14, 0);
    boxGroup.add(rightWall);

    const leftWall = createEngravedMesh(
      new THREE.BoxGeometry(0.08, 1.85, 1.9),
      copperplateWorld,
      { partId: 'chamber', toneBias: -0.08 },
    );
    leftWall.position.set(-1.0, 0.14, 0);
    boxGroup.add(leftWall);

    const roof = createEngravedMesh(new THREE.BoxGeometry(2.68, 0.1, 2.04), copperplateWorld, {
      partId: 'chamber',
      toneBias: 0.06,
    });
    roof.position.set(0.25, 1.12, 0);
    boxGroup.add(roof);

    // Front glass wireframe ribs (transparent look via clean lines)
    const frontFrame = createEngravedMesh(
      new THREE.BoxGeometry(2.58, 1.85, 1.94),
      copperplateWorld,
      { partId: 'chamber', addEdges: true, edgeOpacity: 0.55 },
    );
    frontFrame.position.set(0.25, 0.14, 0);
    const wireframeMat = (frontFrame.material as THREE.ShaderMaterial);
    wireframeMat.transparent = true;
    // Keep back faces invisible, draw crisp chamber outline bars via pillars
    frontFrame.visible = false;
    boxGroup.add(frontFrame);

    for (const [px, pz] of [
      [-1.0, 0.94],
      [1.5, 0.94],
    ]) {
      const pillar = createEngravedMesh(
        new THREE.CylinderGeometry(0.04, 0.04, 1.88, 10),
        copperplateWorld,
        { partId: 'chamber', toneBias: 0.16, addEdges: false },
      );
      pillar.position.set(px, 0.14, pz);
      boxGroup.add(pillar);
    }
    registerPart('chamber', backWall);
    registerPart('chamber', rightWall);
    registerPart('chamber', leftWall);
    registerPart('chamber', roof);

    // Lever Assembly
    const leverPivot = new THREE.Group();
    leverPivot.position.set(1.42, 0.05, 0.25);
    const leverPlate = createEngravedMesh(
      new THREE.BoxGeometry(0.08, 0.34, 0.36),
      copperplateWorld,
      { partId: 'lever', toneBias: 0.12 },
    );
    leverPivot.add(leverPlate);

    const leverArm = createEngravedMesh(
      new THREE.BoxGeometry(0.42, 0.05, 0.24),
      copperplateWorld,
      { partId: 'lever', toneBias: 0.22, emissiveBoost: 0.16 },
    );
    leverArm.position.set(-0.22, 0, 0);
    leverPivot.add(leverArm);
    boxGroup.add(leverPivot);
    registerPart('lever', leverPivot);

    // Food Pellet Chute & Tray
    const chuteGroup = new THREE.Group();
    chuteGroup.position.set(1.26, -0.35, -0.45);
    const chuteTube = createEngravedMesh(
      new THREE.CylinderGeometry(0.09, 0.07, 0.85, 12),
      copperplateWorld,
      { partId: 'pellet-chute', toneBias: 0.1 },
    );
    chuteTube.position.set(0.06, 0.35, 0);
    chuteTube.rotation.z = 0.25;
    chuteGroup.add(chuteTube);

    const hopper = createEngravedMesh(
      new THREE.CylinderGeometry(0.18, 0.1, 0.28, 12),
      copperplateWorld,
      { partId: 'pellet-chute', toneBias: 0.18 },
    );
    hopper.position.set(0.18, 0.84, 0);
    chuteGroup.add(hopper);

    const dish = createEngravedMesh(
      new THREE.CylinderGeometry(0.18, 0.14, 0.12, 16),
      copperplateWorld,
      { partId: 'pellet-chute', toneBias: 0.15 },
    );
    dish.position.set(-0.08, -0.22, 0);
    chuteGroup.add(dish);

    const pelletBead = createEngravedMesh(
      new THREE.SphereGeometry(0.065, 12, 10),
      copperplateWorld,
      { partId: 'pellet-chute', toneBias: 0.3, emissiveBoost: 0.28, addEdges: false },
    );
    pelletBead.position.set(-0.08, -0.14, 0);
    pelletBead.scale.setScalar(0.01);
    chuteGroup.add(pelletBead);

    boxGroup.add(chuteGroup);
    registerPart('pellet-chute', chuteGroup);

    // Discriminative Signal Lamp
    const lampGroup = new THREE.Group();
    lampGroup.position.set(1.36, 0.68, 0.25);
    const lampSocket = createEngravedMesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.12, 14),
      copperplateWorld,
      { partId: 'signal-lamp', toneBias: 0.08 },
    );
    lampSocket.rotation.z = Math.PI / 2;
    lampGroup.add(lampSocket);

    const lampBulb = createEngravedMesh(
      new THREE.SphereGeometry(0.12, 16, 12),
      copperplateWorld,
      { partId: 'signal-lamp', toneBias: 0.28, emissiveBoost: 0.22, addEdges: false },
    );
    lampBulb.position.set(-0.09, 0, 0);
    lampGroup.add(lampBulb);
    boxGroup.add(lampGroup);
    registerPart('signal-lamp', lampGroup);

    // Light-point Organism (STRICTLY NO 3D animal mesh)
    const subjectGroup = new THREE.Group();
    subjectGroup.position.set(0.2, -0.52, 0.15);
    const subjectCore = createEngravedMesh(
      new THREE.OctahedronGeometry(0.15, 0),
      copperplateWorld,
      { partId: 'chamber', toneBias: 0.3, emissiveBoost: 0.28 },
    );
    const subjectHalo = createEngravedMesh(
      new THREE.TorusGeometry(0.24, 0.014, 8, 32),
      copperplateWorld,
      { partId: 'chamber', toneBias: 0.25, emissiveBoost: 0.18, addEdges: false },
    );
    subjectHalo.rotation.x = Math.PI / 2;
    subjectGroup.add(subjectCore, subjectHalo);
    boxGroup.add(subjectGroup);

    // Cumulative Recorder Unit (outside left)
    const recorderGroup = new THREE.Group();
    recorderGroup.position.set(-1.92, -0.22, 0.15);
    const recorderHousing = createEngravedMesh(
      new THREE.BoxGeometry(0.95, 0.92, 1.05),
      copperplateWorld,
      { partId: 'recorder', toneBias: -0.02 },
    );
    recorderHousing.position.set(0, -0.22, 0);
    recorderGroup.add(recorderHousing);

    const paperDrum = createEngravedMesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.72, 24),
      copperplateWorld,
      { partId: 'recorder', toneBias: 0.2 },
    );
    paperDrum.rotation.z = Math.PI / 2;
    paperDrum.position.set(0, 0.38, 0);
    recorderGroup.add(paperDrum);

    const stylusArm = createEngravedMesh(
      new THREE.BoxGeometry(0.55, 0.035, 0.045),
      copperplateWorld,
      { partId: 'recorder', toneBias: 0.28, emissiveBoost: 0.2 },
    );
    stylusArm.position.set(0.08, 0.73, 0.28);
    recorderGroup.add(stylusArm);

    scene.add(recorderGroup);
    registerPart('recorder', recorderGroup);

    let explodeT = 0;

    return {
      update: (dt, elapsed) => {
        const st = sceneStateRef.current;

        if (st.pendingFlyTo) {
          flyTo(st.pendingFlyTo.pos, st.pendingFlyTo.target);
          st.pendingFlyTo = null;
        }

        // Smooth exploded-view transition
        const targetExp = st.exploded ? 1 : 0;
        explodeT += (targetExp - explodeT) * Math.min(1, dt * 6);
        roof.position.y = 1.12 + explodeT * 0.78;
        leftWall.position.x = -1.0 - explodeT * 0.42;
        rightWall.position.x = 1.5 + explodeT * 0.48;
        backWall.position.z = -0.95 - explodeT * 0.55;
        recorderGroup.position.x = -1.92 - explodeT * 0.65;
        plinth.position.y = -0.92 - explodeT * 0.28;
        gridBars.position.y = -explodeT * 0.14;

        // Lever press impulse decay
        st.pressPulse = Math.max(0, st.pressPulse - dt * 3.2);
        st.pelletPulse = Math.max(0, st.pelletPulse - dt * 1.4);
        leverPivot.rotation.z = st.pressPulse * 0.38;

        // Light-point organism hops cleanly toward lever when responding
        const hopX = 0.2 + st.pressPulse * 0.78 + Math.sin(elapsed * 1.6) * 0.12;
        const hopY = -0.52 + Math.sin(elapsed * 2.8) * 0.06 + st.pressPulse * 0.28;
        const hopZ = 0.15 + Math.cos(elapsed * 1.3) * 0.14;
        subjectGroup.position.set(hopX, hopY, hopZ);
        subjectCore.rotation.y += dt * 1.4;
        subjectHalo.rotation.z += dt * 0.9;

        // Pellet drop visual
        if (st.pelletPulse > 0.01) {
          const s = Math.sin(Math.min(1, st.pelletPulse) * Math.PI * 0.5);
          pelletBead.scale.setScalar(s);
          pelletBead.position.y = -0.14 + st.pelletPulse * 0.38;
        } else {
          pelletBead.scale.setScalar(0.01);
        }

        // Signal lamp glow (dimmed in Extinction)
        const bulbMat = lampBulb.material as THREE.ShaderMaterial;
        if (bulbMat.uniforms?.uEmissiveBoost) {
          bulbMat.uniforms.uEmissiveBoost.value = st.lampOn
            ? 0.24 + 0.08 * Math.sin(elapsed * 3.0)
            : 0.02;
        }

        // Cumulative recorder drum rotation & stylus oscillation
        paperDrum.rotation.x += dt * 0.55;
        stylusArm.position.x = -0.15 + Math.sin(elapsed * 2.2) * 0.18 + st.pressPulse * 0.14;

        // Apply active highlight across parts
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

  // Build SVG polyline path for Cumulative Recorder chart
  const chartPath = useMemo(() => {
    if (curve.length === 0) return { line: '', dots: [] as Array<{ x: number; y: number }> };
    const maxCum = Math.max(18, curve[curve.length - 1]?.cum ?? 18);
    const minT = curve[0]?.t ?? 0;
    const spanT = Math.max(12, (curve[curve.length - 1]?.t ?? 12) - minT);
    const coords = curve.map((pt) => {
      const x = 14 + ((pt.t - minT) / spanT) * 282;
      const y = 104 - (pt.cum / maxCum) * 88;
      return { x, y, reinforced: pt.reinforced };
    });
    const line = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const dots = coords.filter((c) => c.reinforced);
    return { line, dots };
  }, [curve]);

  const cumulativeSvg = (
    <div className="rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 p-3">
      <div className="mb-1.5 flex items-center justify-between text-[14px]">
        <span className="text-[var(--accent-gold-light)]">
          累积记录曲线 · {SCHEDULE_META[schedule].label}
        </span>
        <span className="num text-[var(--text-muted)]">
          反应 {responses} · 强化 {reinforcements}
        </span>
      </div>
      <svg
        viewBox="0 0 310 116"
        className="h-28 w-full"
        aria-label="斯金纳箱累积记录器实时反应曲线"
        data-testid="skinner-cumulative-svg"
      >
        <line x1="14" y1="104" x2="296" y2="104" stroke="#E8C47A" strokeOpacity="0.3" strokeWidth="1" />
        <line x1="14" y1="14" x2="14" y2="104" stroke="#E8C47A" strokeOpacity="0.3" strokeWidth="1" />
        <path d={chartPath.line} fill="none" stroke="#D9A441" strokeWidth="2" />
        {chartPath.dots.map((d, i) => (
          <circle
            key={i}
            cx={d.x}
            cy={d.y}
            r="3.2"
            fill="#F2DCA8"
            stroke="#04141C"
            strokeWidth="1"
          />
        ))}
      </svg>
      <p className="mt-1 text-[14px] text-[var(--text-muted)]">
        {SCHEDULE_META[schedule].short}（金色圆点代表获得一次食丸强化）
      </p>
    </div>
  );

  return (
    <InstallationFrame
      ism={ism}
      title="斯金纳箱与累积记录器"
      subtitle="操作性条件作用装置 · 箱内仅以光点示意受试有机体"
      sourceRef="Skinner (1938) / Ferster & Skinner (1957)"
      parts={PARTS}
      tourStops={TOUR_STOPS}
      activePartId={activePartId}
      exploded={exploded}
      webglAvailable={webglAvailable}
      fps={fps}
      teachingNote={teachingNote}
      linkedExperiment={{ id: 'pavlov', label: '前往巴甫洛夫条件反射实验' }}
      onToggleExplode={() => setExploded((v) => !v)}
      onSelectPart={handleSelectPart}
      onResetView={() => {
        sceneStateRef.current.pendingFlyTo = { pos: [4.4, 2.8, 4.6], target: [-0.3, 0.15, 0] };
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
          cameraPosition={[4.4, 2.8, 4.6]}
          cameraTarget={[-0.3, 0.15, 0]}
          renderTrigger={renderTrigger}
          ariaLabel="斯金纳箱与累积记录器 3D 思想装置"
          testId="installation-viewport"
          setupScene={setupScene}
          onFpsSample={setFps}
          onWebGLUnavailable={onWebGLUnavailable}
        />
      }
      fallback2D={cumulativeSvg}
      controls={
        <div className="space-y-3">
          <div className="text-[14px] font-medium text-[var(--text-primary)]">
            切换强化程序（实时绘制反应曲线）
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {(['FR', 'VR', 'FI', 'VI', 'EXT'] as ScheduleKind[]).map((key) => {
              const active = schedule === key;
              return (
                <button
                  key={key}
                  type="button"
                  data-testid={`skinner-sched-${key}`}
                  onClick={() => handleSelectSchedule(key)}
                  className={`cursor-pointer rounded-[var(--radius-control)] border px-2 py-1.5 text-[14px] transition ${
                    active
                      ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--accent-gold-light)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {key}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="skinner-press-lever-btn"
              onClick={() => triggerResponse(schedule, true)}
              className="cursor-pointer rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-3.5 py-1.5 text-[14px] font-semibold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-gold-light)]"
            >
              按压一次杠杆
            </button>
            <button
              type="button"
              onClick={() => setAutoRunning((v) => !v)}
              className="cursor-pointer rounded-[var(--radius-control)] border border-[var(--border-subtle)] px-3 py-1.5 text-[14px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {autoRunning ? '暂停自动尝试' : '恢复自动尝试'}
            </button>
          </div>

          {webglAvailable && cumulativeSvg}
        </div>
      }
    />
  );
}
