import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
    cameraPos: [2.15, 1.35, 2.35],
    cameraTarget: [0.76, 0.52, 0.14],
  },
  {
    id: 'pellet-chute',
    label: '食丸分配槽',
    concept: '效果律与正强化',
    explanation: '紧随杠杆反应掉落的食丸作为正强化物，验证桑代克与斯金纳总结的后果塑形原理。',
    nodeSlug: 'law-of-effect',
    cameraPos: [2.25, 1.32, 1.95],
    cameraTarget: [0.85, 0.62, -0.22],
  },
  {
    id: 'signal-lamp',
    label: '辨别信号灯',
    concept: '辨别刺激与泛化',
    explanation: '上方信号灯亮起时按压才可能获益，说明前因线索如何获得控制行为发生的辨别功能。',
    nodeSlug: 'stimulus-generalization',
    cameraPos: [2.05, 1.65, 2.35],
    cameraTarget: [0.82, 1.0, 0.14],
  },
  {
    id: 'recorder',
    label: '累积记录器',
    concept: '间歇强化程序',
    explanation: '外接纸带以恒速走纸、每次反应上移一格；斜率越陡表示此刻反应越快，水平线表示无反应。',
    nodeSlug: 'reinforcement-schedules',
    cameraPos: [-2.35, 1.68, 2.55],
    cameraTarget: [-1.14, 0.72, 0.04],
  },
  {
    id: 'grid-floor',
    label: '栅格地板',
    concept: '消退与行为塑造',
    explanation: '可控栅格地板与模块化箱体隔绝外界干扰，使强化与消退实验得失分离、精确测量。',
    nodeSlug: 'extinction-and-shaping',
    cameraPos: [1.85, 1.45, 2.75],
    cameraTarget: [0.22, 0.34, 0.0],
  },
  {
    id: 'chamber',
    label: '斯金纳箱体',
    concept: '伯尔赫斯·斯金纳',
    explanation: '斯金纳将心理测量重心由「刺激-反射」转向「行为-后果（三项应急）」的可控实验室范式。',
    nodeSlug: 'bf-skinner',
    cameraPos: [1.85, 2.15, 4.15],
    cameraTarget: [-0.18, 0.74, 0.0],
  },
];

const TOUR_STOPS: TourStop[] = [
  {
    title: '隔音箱与光点剪影',
    narration: '斯金纳箱隔离了无关噪声；按约定箱内不建写实动物模型，以光点表示主动探索的有机体。',
    partId: 'chamber',
    cameraPos: [2.95, 2.05, 3.65],
    cameraTarget: [-0.08, 0.74, 0.0],
    durationSec: 9,
  },
  {
    title: '信号灯与操作杠杆',
    narration: '辨别信号灯亮起形成前因（SD），光点主动压下杠杆（R）触发记录脉冲。',
    partId: 'lever',
    cameraPos: [2.15, 1.35, 2.35],
    cameraTarget: [0.76, 0.52, 0.14],
    durationSec: 9,
  },
  {
    title: '食丸槽与后果强化',
    narration: '当满足当前程序（FR/VR/FI/VI），分配器投入青光食丸（S+），形成三项应急闭环。',
    partId: 'pellet-chute',
    cameraPos: [2.25, 1.32, 1.95],
    cameraTarget: [0.85, 0.62, -0.22],
    durationSec: 9,
  },
  {
    title: '累积记录纸带斜率',
    narration: '旁侧纸鼓连续滚动：VR 拉出持续高斜率直线，FI 画出经典「扇贝形」脉冲波纹。',
    partId: 'recorder',
    cameraPos: [-2.35, 1.68, 2.55],
    cameraTarget: [-1.14, 0.72, 0.04],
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

function tagObjectTree(obj: THREE.Object3D, partId: string, buckets: Map<string, THREE.Object3D[]>) {
  obj.traverse((child) => {
    child.userData.partId = partId;
  });
  const arr = buckets.get(partId) ?? [];
  arr.push(obj);
  buckets.set(partId, arr);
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
  const [activePartId, setActivePartId] = useState<string | null>('chamber');
  const [fps, setFps] = useState<number | null>(null);
  const [autoRunning, setAutoRunning] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [renderTrigger, setRenderTrigger] = useState(0);
  const [responses, setResponses] = useState(12);
  const [reinforcements, setReinforcements] = useState(3);
  const [curve, setCurve] = useState<RecorderPoint[]>(() => generateInitialCurve('FI'));
  const [teachingNote, setTeachingNote] = useState<TeachingNote>({
    title: SCHEDULE_META.FI.title,
    body: SCHEDULE_META.FI.body,
    nodeSlug: 'reinforcement-schedules',
  });

  const soundEnabledRef = useRef(false);
  soundEnabledRef.current = soundEnabled;

  const sceneStateRef = useRef({
    exploded: false,
    activePartId: 'lever' as string | null,
    schedule: 'FI' as ScheduleKind,
    pressPulse: 0,
    pelletPulse: 0,
    lampOn: true,
    cumLevel: 12,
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
    viInterval: 3800,
    tickTime: 24,
  });

  const triggerResponse = useCallback((sched: ScheduleKind, manual: boolean) => {
    const now = performance.now();
    const s = scheduleStepStateRef.current;
    s.tickTime += 1;
    s.ratioCount += 1;

    let rewarded = false;
    if (sched === 'FR') {
      if (s.ratioCount >= 4) {
        rewarded = true;
        s.ratioCount = 0;
      }
    } else if (sched === 'VR') {
      if (s.ratioCount >= s.vrTarget) {
        rewarded = true;
        s.ratioCount = 0;
        s.vrTarget = 2 + Math.floor(Math.random() * 5);
      }
    } else if (sched === 'FI') {
      if (now - s.lastRewardAt >= 4800) {
        rewarded = true;
        s.lastRewardAt = now;
      }
    } else if (sched === 'VI') {
      if (now - s.lastRewardAt >= s.viInterval) {
        rewarded = true;
        s.lastRewardAt = now;
        s.viInterval = 2200 + Math.floor(Math.random() * 3600);
      }
    } else {
      rewarded = false;
    }

    sceneStateRef.current.pressPulse = 1.0;
    if (rewarded) {
      sceneStateRef.current.pelletPulse = 1.0;
    }
    sceneStateRef.current.cumLevel += 1;
    if (manual) {
      experimentSfx.leverSnap(soundEnabledRef.current, rewarded);
    }

    setResponses((r) => r + 1);
    if (rewarded) {
      setReinforcements((f) => f + 1);
    }
    setCurve((prev) => {
      const lastCum = prev[prev.length - 1]?.cum ?? 0;
      const stepDelta = sched === 'EXT' ? Math.max(0.1, 0.9 - prev.length * 0.02) : 1.0;
      const next = [...prev, { t: s.tickTime, cum: lastCum + stepDelta, reinforced: rewarded }];
      return next.length > 36 ? next.slice(next.length - 36) : next;
    });

    if (manual) {
      setRenderTrigger((k) => k + 1);
    }
  }, []);

  useEffect(() => {
    if (!autoRunning) return;
    const intervalMs =
      schedule === 'FR'
        ? 950
        : schedule === 'VR'
          ? 760
          : schedule === 'FI'
            ? 1250
            : schedule === 'VI'
              ? 980
              : 1700;
    const timer = window.setInterval(() => {
      triggerResponse(schedule, false);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [autoRunning, schedule, triggerResponse]);

  const handleSelectSchedule = (next: ScheduleKind) => {
    setSchedule(next);
    sceneStateRef.current.lampOn = next !== 'EXT';
    setCurve(generateInitialCurve(next));
    scheduleStepStateRef.current = {
      ratioCount: 0,
      vrTarget: 3,
      lastRewardAt: performance.now(),
      viInterval: 3400,
      tickTime: 24,
    };
    const meta = SCHEDULE_META[next];
    setTeachingNote({
      title: meta.title,
      body: meta.body,
      nodeSlug: next === 'EXT' ? 'extinction-and-shaping' : 'reinforcement-schedules',
    });
    experimentSfx.lampClick(soundEnabledRef.current);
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
      nodeSlug: part?.nodeSlug ?? 'operant-conditioning',
    });
    setRenderTrigger((k) => k + 1);
  }, []);

  const setupScene = useCallback(
    ({ scene, requestRender }: CopperplateSceneSetupContext): CopperplateSceneHooks => {
      let disposed = false;
      let loadedDispose: (() => void) | null = null;
      const partGroups = new Map<string, THREE.Object3D[]>();
      const stageObjs: THREE.Object3D[] = [];

      let frontGlass: THREE.Object3D | undefined;
      let leftGlass: THREE.Object3D | undefined;
      let roof: THREE.Object3D | undefined;
      let leverArm: THREE.Object3D | undefined;
      let pelletBead: THREE.Object3D | undefined;
      let signalBulb: THREE.Object3D | undefined;
      let organismCore: THREE.Object3D | undefined;
      let recorderDrum: THREE.Object3D | undefined;
      let recorderPen: THREE.Object3D | undefined;

      // Live glowing 3D ink-trace curve attached to Cumulative Recorder drum
      const traceCount = 48;
      const tracePositions = new Float32Array(traceCount * 3);
      const traceGeo = new THREE.BufferGeometry();
      traceGeo.setAttribute('position', new THREE.BufferAttribute(tracePositions, 3));
      const traceMat = new THREE.LineBasicMaterial({
        color: '#9DE2DC',
        transparent: true,
        opacity: 0.92,
      });
      const drumTrace = new THREE.Line(traceGeo, traceMat);

      void loadCopperplateModel('/models/inst-behaviorism.glb', copperplateWorld)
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

          frontGlass = res.byName.get('anim_chamber_front_noedge');
          leftGlass = res.byName.get('anim_chamber_left_noedge');
          roof = res.byName.get('anim_chamber_roof');
          leverArm = res.byName.get('anim_lever_arm');
          pelletBead = res.byName.get('anim_pellet_bead_noedge');
          signalBulb = res.byName.get('anim_signal_bulb_noedge');
          organismCore = res.byName.get('anim_organism_core_noedge');
          recorderDrum = res.byName.get('anim_recorder_drum');
          recorderPen = res.byName.get('anim_recorder_pen');

          if (frontGlass) tagObjectTree(frontGlass, 'chamber', partGroups);
          if (leftGlass) tagObjectTree(leftGlass, 'chamber', partGroups);
          if (roof) tagObjectTree(roof, 'chamber', partGroups);
          if (organismCore) {
            tagObjectTree(organismCore, 'chamber', partGroups);
            setCopperplateSignalColor(organismCore, '#F5C76A');
          }
          if (leverArm) tagObjectTree(leverArm, 'lever', partGroups);
          if (pelletBead) {
            tagObjectTree(pelletBead, 'pellet-chute', partGroups);
            setCopperplateSignalColor(pelletBead, '#9DE2DC');
          }
          if (signalBulb) tagObjectTree(signalBulb, 'signal-lamp', partGroups);
          if (recorderDrum) {
            tagObjectTree(recorderDrum, 'recorder', partGroups);
            recorderDrum.add(drumTrace);
          }
          if (recorderPen) {
            tagObjectTree(recorderPen, 'recorder', partGroups);
            setCopperplateSignalColor(recorderPen, '#9DE2DC');
          }

          requestRender();
        })
        .catch(() => {});

      let explodeT = 0;

      return {
        update: (dt, elapsed) => {
          const st = sceneStateRef.current;

          stageObjs.forEach((o) => setCopperplateDim(o, 0.56));

          const targetExp = st.exploded ? 1 : 0;
          explodeT += (targetExp - explodeT) * Math.min(1, dt * 6);
          if (frontGlass) frontGlass.position.z = 0.54 + explodeT * 0.56;
          if (leftGlass) leftGlass.position.x = -0.49 - explodeT * 0.48;
          if (roof) roof.position.y = 1.395 + explodeT * 0.58;

          // Lever depression pulse (tips down around Z pivot)
          st.pressPulse = Math.max(0, st.pressPulse - dt * 3.0);
          st.pelletPulse = Math.max(0, st.pelletPulse - dt * 1.15);
          if (leverArm) {
            leverArm.rotation.z = st.pressPulse * 0.36;
          }

          // Light-point abstract organism hops smoothly toward lever
          if (organismCore) {
            const hopX = 0.1 + st.pressPulse * 0.42 + Math.sin(elapsed * 1.6) * 0.1;
            const hopY = 0.38 + Math.sin(elapsed * 2.8) * 0.04 + st.pressPulse * 0.14;
            const hopZ = Math.cos(elapsed * 1.3) * 0.12 + st.pressPulse * 0.1;
            organismCore.position.set(hopX, hopY, hopZ);
            organismCore.rotation.y += dt * 1.3;
          }

          // Falling silver-cyan food pellet drop along chute mouth
          if (pelletBead) {
            if (st.pelletPulse > 0.01) {
              const p = 1.0 - st.pelletPulse;
              const s = Math.sin(Math.min(1, st.pelletPulse) * Math.PI * 0.55);
              pelletBead.scale.setScalar(Math.max(0.05, s * 1.15));
              pelletBead.position.y = 0.62 - p * 0.3;
              setCopperplateEmissive(pelletBead, 0.85 + st.pelletPulse * 0.5);
            } else {
              pelletBead.scale.setScalar(0.01);
              setCopperplateEmissive(pelletBead, 0.05);
            }
          }

          // Discriminative Signal Lamp: warm gold in conditioning, crimson warning in EXT
          if (signalBulb) {
            setCopperplateSignalColor(signalBulb, st.lampOn ? '#F5C76A' : '#E0635A');
            setCopperplateEmissive(
              signalBulb,
              st.lampOn ? 0.65 + 0.25 * Math.sin(elapsed * 3.2) : 0.32,
            );
          }

          // Cumulative Recorder drum rotation + stylus climbing + live 3D spiral curve
          if (recorderDrum) {
            recorderDrum.rotation.y += dt * (st.schedule === 'EXT' ? 0.25 : 0.62);
            const posAttr = traceGeo.getAttribute('position') as THREE.BufferAttribute;
            for (let i = 0; i < traceCount; i += 1) {
              const frac = i / (traceCount - 1);
              const ang = frac * Math.PI * 1.9;
              const stair =
                st.schedule === 'FI'
                  ? Math.pow(frac, 2.2)
                  : st.schedule === 'EXT'
                    ? 1 - Math.exp(-frac * 3.2)
                    : frac;
              const yOff = 0.06 + stair * 0.36;
              posAttr.setXYZ(i, Math.cos(ang) * 0.206, yOff, Math.sin(ang) * 0.206);
            }
            posAttr.needsUpdate = true;
          }
          if (recorderPen) {
            const climb = ((st.cumLevel % 14) / 14) * 0.36;
            recorderPen.position.y = 0.66 + climb + st.pressPulse * 0.04;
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
          traceGeo.dispose();
          traceMat.dispose();
        },
      };
    },
    [copperplateWorld],
  );

  const activePart = PARTS.find((p) => p.id === activePartId) ?? PARTS[0];

  const annotations = useMemo<SpatialAnnotation[]>(() => {
    return [
      {
        id: 'skinner-lamp',
        worldPos: [0.92, 1.12, 0.14],
        label: schedule === 'EXT' ? '辨别灯转暗 · 消退期' : 'SD 辨别信号灯开启',
        sublabel: schedule === 'EXT' ? '按压不再强化' : '允许获益时窗',
        tone: schedule === 'EXT' ? 'crimson' : 'gold',
        visible: activePartId === 'signal-lamp' || activePartId === 'grid-floor',
      },
      {
        id: 'skinner-lever',
        worldPos: [0.82, 0.52, 0.18],
        label: `操作杠杆 · R = ${responses}`,
        sublabel: '按压记录瞬时行为率',
        tone: 'gold',
        visible: true,
      },
      {
        id: 'skinner-pellet',
        worldPos: [1.12, 1.34, -0.22],
        label: `S+ 食丸强化 ×${reinforcements}`,
        sublabel: schedule === 'EXT' ? '已切断投丸' : SCHEDULE_META[schedule].label,
        tone: schedule === 'EXT' ? 'crimson' : 'cyan',
        visible: activePartId === 'pellet-chute' || activePartId === 'chamber' || activePartId === 'lever',
      },
      {
        id: 'skinner-recorder',
        worldPos: [-1.16, 1.22, -0.04],
        label: '哈佛累积记录器',
        sublabel: '实时描记累积反应斜率',
        tone: 'cyan',
        visible: activePartId === 'recorder' || activePartId === 'chamber' || activePartId === 'grid-floor',
      },
    ];
  }, [activePartId, schedule, responses, reinforcements]);

  const viewportParams = useMemo(
    () => ({
      ...COPPERPLATE_DEFAULTS,
      bloomStrength: 0.34,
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
        <span className="num text-[#9DE2DC]">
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
        <path d={chartPath.line} fill="none" stroke="#9DE2DC" strokeWidth="2.2" />
        {chartPath.dots.map((d, i) => (
          <circle
            key={i}
            cx={d.x}
            cy={d.y}
            r="3.2"
            fill="#F5C76A"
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
      stageTag={`${activePart.label} · ${SCHEDULE_META[schedule].label}`}
      stageNotice={teachingNote.body}
      soundEnabled={soundEnabled}
      onToggleSound={() => setSoundEnabled((s) => !s)}
      onToggleExplode={() => setExploded((v) => !v)}
      onSelectPart={handleSelectPart}
      onResetView={() => {
        setExploded(false);
        setActivePartId('chamber');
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
