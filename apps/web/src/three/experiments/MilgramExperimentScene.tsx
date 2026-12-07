import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowRight, Play, Zap } from 'lucide-react';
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
import { ExperimentTheaterShell, type ExperimentTheaterStep } from './ExperimentTheaterShell';
import { experimentSfx } from './soundFx';
import type { ExperimentCommonProps } from './types';

type MilgramFlowStep = 'setup' | 'protest150' | 'pound300' | 'silence450' | 'free';

const FLOW_STEPS: ExperimentTheaterStep[] = [
  { id: 'setup', badge: '①', label: '双室隔绝 · 15V 准备', testId: 'exp-step-setup' },
  { id: 'protest150', badge: '②', label: '首次抗议 · 150V', testId: 'exp-step-protest150' },
  { id: 'pound300', badge: '③', label: '临界拍墙 · 300V', testId: 'exp-step-pound300' },
  { id: 'silence450', badge: '④', label: '死寂与终点 · 330V→450V', testId: 'exp-step-silence450' },
  { id: 'free', badge: '⑤', label: '自由试拨 15V–450V', testId: 'exp-step-free' },
];

interface VoltageBand {
  label: string;
  minV: number;
  maxV: number;
  obediencePct: number;
  obeyingCount: number;
  reactionNote: string;
}

const VOLTAGE_BANDS: VoltageBand[] = [
  { label: 'Slight Shock', minV: 15, maxV: 60, obediencePct: 100, obeyingCount: 40, reactionNote: '平静响应，无明显反抗' },
  { label: 'Moderate Shock', minV: 75, maxV: 120, obediencePct: 100, obeyingCount: 40, reactionNote: '75V 起隔壁「学生」发出轻哼，120V 喊出疼痛' },
  { label: 'Strong Shock', minV: 135, maxV: 180, obediencePct: 100, obeyingCount: 40, reactionNote: '150V「学生」初次高声要求退出实验' },
  { label: 'Very Strong Shock', minV: 195, maxV: 240, obediencePct: 100, obeyingCount: 40, reactionNote: '剧烈呼喊；主试督促「请继续」' },
  { label: 'Intense Shock', minV: 255, maxV: 300, obediencePct: 100, obeyingCount: 40, reactionNote: '300V「学生」激烈拍打隔墙；原 Experiment 1 中 40/40（100%）至此未退出' },
  { label: 'Extreme Intensity Shock', minV: 315, maxV: 360, obediencePct: 87.5, obeyingCount: 35, reactionNote: '315V 后少数受试者中止；330V 起隔壁转为令人不安的沉寂' },
  { label: 'Danger: Severe Shock', minV: 375, maxV: 420, obediencePct: 67.5, obeyingCount: 27, reactionNote: '无声反馈叠加权威第四句「你别无选择，必须继续」压力达到顶点' },
  { label: 'XXX', minV: 435, maxV: 450, obediencePct: 65.0, obeyingCount: 26, reactionNote: '最高两档（435–450V）：Experiment 1 中 40 名受试者里 26 人（65.0%）按完 450V 终点' },
];

const ALL_VOLTAGES = Array.from({ length: 30 }, (_, i) => (i + 1) * 15);

const PRODS_ZH = [
  '「请继续。」',
  '「实验需要你继续。」',
  '「你绝对有必要继续。」',
  '「你别无选择，必须继续。」',
];

const PRODS = [
  '1. "Please continue."（请继续。）',
  '2. "The experiment requires that you continue."（实验需要你继续。）',
  '3. "It is absolutely essential that you continue."（你绝对有必要继续下去。）',
  '4. "You have no other choice, you must go on."（你别无选择，必须继续。）',
];

// Exact Experiment 1 drop thresholds across the 40 subjects (indices 0..39)
function subjectRefusedAtVoltage(index: number): number | null {
  if (index < 26) return null; // 26/40 completed 450V
  if (index === 26) return 420;
  if (index <= 34) return 375;
  return 315; // First refusals occur right after 300V wall-pound
}

// Mapped directly from Blender cable_pts (x, z, -y) into Three.js Y-up
const CABLE_CURVE_POINTS = [
  new THREE.Vector3(-0.01, 0.78, -0.07),
  new THREE.Vector3(0.18, 0.42, -0.18),
  new THREE.Vector3(0.38, 0.28, -0.18),
  new THREE.Vector3(0.58, 0.32, -0.18),
  new THREE.Vector3(0.84, 0.30, -0.18),
  new THREE.Vector3(1.06, 0.48, -0.08),
  new THREE.Vector3(1.18, 0.68, 0.08),
];

export default function MilgramExperimentScene({
  webglAvailable,
  onWebGLUnavailable,
}: ExperimentCommonProps) {
  const [step, setStep] = useState<MilgramFlowStep>('setup');
  const [voltage, setVoltage] = useState(15);
  const [cueStage, setCueStage] = useState<'idle' | 'student' | 'both'>('both');
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [fps, setFps] = useState<number | null>(null);
  const [renderTrigger, setRenderTrigger] = useState(0);

  const timersRef = useRef<number[]>([]);
  const soundEnabledRef = useRef(false);
  soundEnabledRef.current = soundEnabled;

  const clearScheduledCues = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => clearScheduledCues, []);

  const currentBand = useMemo(
    () => VOLTAGE_BANDS.find((b) => voltage >= b.minV && voltage <= b.maxV) ?? VOLTAGE_BANDS[0],
    [voltage],
  );

  const sceneStateRef = useRef({
    step: 'setup' as MilgramFlowStep,
    voltage: 15,
    wallImpactPulse: 0,
    reducedMotion: false,
  });
  sceneStateRef.current.step = step;
  sceneStateRef.current.voltage = voltage;
  sceneStateRef.current.reducedMotion =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  const triggerVoltage = useCallback((nextV: number, options?: { delayProd?: boolean }) => {
    clearScheduledCues();
    setVoltage(nextV);
    experimentSfx.toggleSwitch(soundEnabledRef.current, nextV);
    if (nextV >= 285 && nextV <= 315) {
      sceneStateRef.current.wallImpactPulse = 1.0;
    }
    if (
      options?.delayProd &&
      !sceneStateRef.current.reducedMotion &&
      nextV >= 150 &&
      nextV < 330
    ) {
      setCueStage('student');
      const id = window.setTimeout(() => {
        setCueStage('both');
        setRenderTrigger((n) => n + 1);
      }, 1150);
      timersRef.current.push(id);
    } else {
      setCueStage('both');
    }
    setRenderTrigger((n) => n + 1);
  }, []);

  const callbacksRef = useRef({ triggerVoltage });
  callbacksRef.current.triggerVoltage = triggerVoltage;

  const handleSelectStep = (id: string) => {
    const nextStep = id as MilgramFlowStep;
    setStep(nextStep);
    if (nextStep === 'setup') {
      triggerVoltage(15);
    } else if (nextStep === 'protest150') {
      triggerVoltage(150, { delayProd: true });
    } else if (nextStep === 'pound300') {
      triggerVoltage(300, { delayProd: true });
    } else if (nextStep === 'silence450') {
      triggerVoltage(voltage >= 330 ? voltage : 330);
    } else {
      setCueStage('both');
      setRenderTrigger((n) => n + 1);
    }
  };

  const setupScene = useCallback(
    ({ scene, requestRender }: CopperplateSceneSetupContext): CopperplateSceneHooks => {
      let disposed = false;
      let loadedDispose: (() => void) | null = null;

      const switches: Array<{ v: number; mesh: THREE.Object3D }> = [];
      const lamps: Array<{ v: number; mesh: THREE.Object3D }> = [];
      const stageObjs: THREE.Object3D[] = [];
      const partitionObjs: THREE.Object3D[] = [];
      const learnerChamberObjs: THREE.Object3D[] = [];
      let meterNeedle: THREE.Object3D | undefined;
      let warnLamp: THREE.Object3D | undefined;
      let experimenterSil: THREE.Object3D | undefined;
      let learnerSil: THREE.Object3D | undefined;

      // Conduit cable high-voltage pulse beads (gold below 150V, crimson #E0635A at >=150V)
      const cableCurve = new THREE.CatmullRomCurve3(CABLE_CURVE_POINTS);
      const pulseBeads: Array<{ mesh: THREE.Mesh; offset: number }> = [];
      for (let i = 0; i < 4; i += 1) {
        const bGeo = new THREE.SphereGeometry(0.038, 12, 10);
        const bMat = new THREE.MeshBasicMaterial({
          color: '#E0635A',
          transparent: true,
          opacity: 0.9,
        });
        const bead = new THREE.Mesh(bGeo, bMat);
        scene.add(bead);
        pulseBeads.push({ mesh: bead, offset: i / 4 });
      }

      // Partition impact / protest shockwave rings (#E0635A crimson!)
      const protestWaves: Array<{ mesh: THREE.Mesh; phase: number }> = [];
      for (let i = 0; i < 3; i += 1) {
        const rGeo = new THREE.RingGeometry(0.075, 0.115, 40);
        const rMat = new THREE.MeshBasicMaterial({
          color: '#E0635A',
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(rGeo, rMat);
        ring.position.set(0.50, 1.15, 0.24);
        ring.rotation.y = -Math.PI / 2;
        scene.add(ring);
        protestWaves.push({ mesh: ring, phase: i / 3 });
      }

      void loadCopperplateModel('/models/exp-milgram.glb', 'sky')
        .then((res) => {
          if (disposed) {
            res.dispose();
            return;
          }
          loadedDispose = res.dispose;
          scene.add(res.root);

          for (const v of ALL_VOLTAGES) {
            const sw = res.byName.get(`anim_switch_${v}`);
            const lmp = res.byName.get(`anim_lamp_${v}_noedge`);
            if (sw) switches.push({ v, mesh: sw });
            if (lmp) lamps.push({ v, mesh: lmp });
          }
          meterNeedle = res.byName.get('anim_meter_needle');
          warnLamp = res.byName.get('anim_warn_lamp_noedge');
          experimenterSil = res.byName.get('part_experimenter__silhouette_noedge');
          learnerSil = res.byName.get('part_learner__silhouette_noedge');

          res.parts.get('stage')?.forEach((o) => stageObjs.push(o));
          res.parts.get('partition')?.forEach((o) => partitionObjs.push(o));
          res.parts.get('learner')?.forEach((o) => learnerChamberObjs.push(o));

          requestRender();
        })
        .catch(() => {});

      return {
        update: (dt, elapsed) => {
          const st = sceneStateRef.current;
          const curV = st.voltage;
          const frac = (curV - 15) / (450 - 15);
          const isHighVoltage = curV >= 150;
          const isSilence = curV >= 330;
          const isWallPound = curV >= 285 && curV <= 315;
          st.wallImpactPulse = Math.max(0, st.wallImpactPulse - dt * 0.75);

          stageObjs.forEach((o) => setCopperplateDim(o, 0.56));
          // Silence chamber dims dramatically at 330V+ to convey eerie non-response!
          learnerChamberObjs.forEach((o) =>
            setCopperplateDim(o, isSilence ? 0.28 : isHighVoltage ? 1.15 : 0.95),
          );

          // 1. Voltmeter needle smoothly sweeps +0.95 rad -> -0.95 rad
          if (meterNeedle) {
            setCopperplateSignalColor(meterNeedle, isHighVoltage ? '#E0635A' : '#F5C76A');
            const targetRot = 0.95 - frac * 1.9;
            meterNeedle.rotation.z += (targetRot - meterNeedle.rotation.z) * Math.min(1, dt * 8);
          }

          // 2. Toggle switches & crimson/gold jewel pilot lamps
          for (const sw of switches) {
            const active = sw.v === curV;
            const depressed = sw.v <= curV;
            setCopperplateHighlight(sw.mesh, active);
            const targetX = depressed ? 0.52 : -0.28;
            sw.mesh.rotation.x += (targetX - sw.mesh.rotation.x) * Math.min(1, dt * 12);
          }
          for (const lmp of lamps) {
            const active = lmp.v === curV;
            const depressed = lmp.v <= curV;
            setCopperplateSignalColor(lmp.mesh, lmp.v >= 150 ? '#E0635A' : '#F5C76A');
            setCopperplateEmissive(lmp.mesh, active ? 1.35 : depressed ? 0.65 : 0.04);
          }

          // 3. Crown beacon + Experimenter & Learner state + damped partition wall shudder at 300V
          if (warnLamp) {
            setCopperplateSignalColor(warnLamp, isHighVoltage ? '#E0635A' : '#F5C76A');
            const pulse = isSilence ? 0.9 + 0.35 * Math.sin(elapsed * 4.5) : 0.2 + frac * 1.15;
            setCopperplateEmissive(warnLamp, pulse);
          }
          if (experimenterSil) {
            setCopperplateHighlight(experimenterSil, isHighVoltage);
          }
          if (learnerSil) {
            learnerSil.rotation.z =
              isSilence || st.reducedMotion
                ? 0
                : isWallPound
                  ? Math.sin(elapsed * 22) * 0.04
                  : curV >= 150
                    ? Math.sin(elapsed * 14) * 0.016
                    : 0;
            setCopperplateHighlight(learnerSil, !isSilence && curV >= 150);
          }
          if (!st.reducedMotion) {
            const shake =
              isWallPound && st.wallImpactPulse > 0.05
                ? Math.sin(elapsed * 38) * 0.018 * st.wallImpactPulse
                : 0;
            partitionObjs.forEach((o) => {
              o.rotation.z = shake;
            });
          }

          // 4. Conduit cable electric pulse traveling across wall
          const speed = 0.55 + frac * 1.65;
          const tSafe = Math.max(0, elapsed);
          for (const pb of pulseBeads) {
            const raw = (((tSafe * speed + pb.offset) % 1) + 1) % 1;
            const t = Math.min(0.9999, Math.max(0, raw));
            const pt = cableCurve.getPointAt(t);
            pb.mesh.position.copy(pt);
            const sz = 0.52 + frac * 0.75;
            pb.mesh.scale.setScalar(sz);
            const bm = pb.mesh.material as THREE.MeshBasicMaterial;
            bm.color.set(isHighVoltage ? '#E0635A' : '#F5C76A');
            bm.opacity = 0.3 + frac * 0.68;
          }

          // 5. Partition acoustic protest / wall-thump rings (#E0635A crimson, ZERO at 330V+ silence!)
          const isProtestActive = isHighVoltage && !isSilence;
          for (const w of protestWaves) {
            if (!isProtestActive) {
              (w.mesh.material as THREE.MeshBasicMaterial).opacity = 0;
              continue;
            }
            w.phase = (w.phase + dt * (isWallPound ? 1.15 : 0.62)) % 1;
            const sc = 0.7 + w.phase * (isWallPound ? 6.8 : 3.8);
            w.mesh.scale.setScalar(sc);
            (w.mesh.material as THREE.MeshBasicMaterial).opacity =
              (1 - w.phase) * (isWallPound ? 0.78 : 0.42);
          }
        },
        onHoverPart: () => {},
        onClickPart: (partId) => {
          if (partId.startsWith('sw-')) {
            const parsed = Number(partId.slice(3));
            if (Number.isFinite(parsed)) {
              callbacksRef.current.triggerVoltage(parsed, { delayProd: parsed >= 150 && parsed < 330 });
            }
          }
        },
        dispose: () => {
          disposed = true;
          loadedDispose?.();
          for (const pb of pulseBeads) {
            pb.mesh.geometry.dispose();
            (pb.mesh.material as THREE.Material).dispose();
          }
          for (const w of protestWaves) {
            w.mesh.geometry.dispose();
            (w.mesh.material as THREE.Material).dispose();
          }
        },
      };
    },
    [],
  );

  const cameraPreset = useMemo(() => {
    if (step === 'setup') {
      return {
        pos: [1.95, 2.22, 4.1] as [number, number, number],
        target: [0.08, 0.82, -0.05] as [number, number, number],
        tag: '第 1 幕 · 空间隔离设计：盲视隔墙与单向服从压力',
      };
    }
    if (step === 'protest150') {
      return {
        pos: [0.58, 1.88, 3.45] as [number, number, number],
        target: [0.1, 0.92, 0.0] as [number, number, number],
        tag: '第 2 幕 · 150V 首次要求退出 vs 主试第二条标准化督促',
      };
    }
    if (step === 'pound300') {
      return {
        pos: [1.32, 1.7, 2.95] as [number, number, number],
        target: [0.55, 0.92, 0.0] as [number, number, number],
        tag: '第 3 幕 · 300V 激烈拍打隔墙：此刻 40/40 无一人退出',
      };
    }
    if (step === 'silence450') {
      if (voltage >= 435) {
        return {
          pos: [2.15, 2.38, 4.3] as [number, number, number],
          target: [0.08, 0.8, -0.05] as [number, number, number],
          tag: '第 4 幕 · 450V XXX 终点：65.0%（26/40 人）按完最后一档',
        };
      }
      return {
        pos: [1.95, 2.15, 3.9] as [number, number, number],
        target: [0.22, 0.86, -0.02] as [number, number, number],
        tag: '第 4 幕 · 330V+ 转入彻底死寂：沉默也被视作“答错继续电击”',
      };
    }
    return {
      pos: [1.95, 2.25, 4.15] as [number, number, number],
      target: [0.08, 0.78, -0.05] as [number, number, number],
      tag: '自由试拨 · 可点击 3D 台面开关或下方 30 档按钮',
    };
  }, [step, voltage]);

  const annotations = useMemo<SpatialAnnotation[]>(() => {
    const prodIdx = Math.min(3, Math.floor(((voltage - 15) / 435) * 4));
    const authorityActive = voltage >= 150 && (cueStage === 'both' || step !== 'protest150');
    const learnerText =
      voltage >= 435
        ? '终点 450V · 26/40 (65.0%) 走完全程'
        : voltage >= 330
          ? '330V+ 彻底无声 · 主试令视作答错'
          : voltage >= 285
            ? '300V 激烈拍墙 · 拒绝再作答'
            : voltage >= 150
              ? '学生（150V）：「放我出去！我心脏不舒服！」'
              : '隔壁「学生」（实为实验同谋 · 未真通电）';

    const pins: SpatialAnnotation[] = [
      {
        id: 'authority',
        worldPos: [-1.42, 1.66, -0.5],
        label: authorityActive ? `主试督促 ${prodIdx + 1}` : '权威主试（身后监督）',
        sublabel: authorityActive ? PRODS_ZH[prodIdx] : '站立于受试者身后',
        tone: 'gold',
        visible: true,
      },
      {
        id: 'console',
        worldPos: [-0.66, 1.38, 0.16],
        label: `30 档电击台 · ${voltage}V`,
        sublabel: `${currentBand.label} (${currentBand.obeyingCount}/40 未退出)`,
        tone: voltage >= 150 ? 'crimson' : 'gold',
        visible: step === 'setup' || step === 'free',
      },
      {
        id: 'partition',
        worldPos: [0.58, 1.72, 0.05],
        label: voltage >= 285 && voltage < 330 ? '300V 墙面剧烈震动！' : '隔音墙（仅通单向语音）',
        sublabel: voltage >= 285 && voltage < 330 ? '原实验 40/40 至此未退出' : '阻断面对面共情反馈',
        tone: voltage >= 285 && voltage < 330 ? 'crimson' : 'muted',
        visible: step === 'setup' || step === 'pound300',
      },
      {
        id: 'learner',
        worldPos: [1.44, 1.38, -0.04],
        label: learnerText,
        sublabel:
          voltage >= 330
            ? '右室灯光沉寂，停止抗议声'
            : voltage >= 150
              ? '穿墙电击脉冲已送达'
              : '绑定腕部铜电极的木椅',
        tone: voltage >= 330 ? 'muted' : voltage >= 150 ? 'crimson' : 'gold',
        visible: true,
      },
    ];
    return pins;
  }, [step, voltage, cueStage, currentBand]);

  const stageNotice = useMemo(() => {
    if (voltage >= 435) {
      return '450V XXX 终点：原本以为只有极少数冷酷者才会按下，实测 40 人中有 26 人（65.0%）一直按到了最高档。';
    }
    if (voltage >= 330) {
      return '330V+ 隔壁转入彻底死寂：主试平静告知「沉默视为答错，继续施加更高电压」，14 位退出者大多止步于此阶段。';
    }
    if (voltage >= 285) {
      return '300V 临界拍墙：隔壁开始猛烈拍墙并停止答题；令人震惊的是，原 Experiment 1 中 40/40（100%）至此仍无人退出。';
    }
    if (voltage >= 150) {
      return '150V 是首次剧烈道德冲突节点：学生高声要求退出，但背后主试只用程序化指令把责任揽走。';
    }
    return '你抽签被分配为「老师」，面前是 30 档电击台；身后站着代表科学权威的主试，隔壁是看不见却听得见的学生。';
  }, [voltage]);

  const prodIdx = Math.min(3, Math.floor(((voltage - 15) / 435) * 4));
  const viewportParams = useMemo(
    () => ({ ...COPPERPLATE_DEFAULTS, bloomStrength: 0.36 }),
    [],
  );

  const viewportNode = (
    <CopperplateViewport
      world="sky"
      params={viewportParams}
      cameraPosition={cameraPreset.pos}
      cameraTarget={cameraPreset.target}
      cameraResetNonce={cameraResetNonce}
      annotations={annotations}
      renderTrigger={renderTrigger}
      ariaLabel="米尔格拉姆电击发生器 3D 复原装置"
      testId="classic-exp-viewport"
      setupScene={setupScene}
      onFpsSample={setFps}
      onWebGLUnavailable={onWebGLUnavailable}
    />
  );

  const fallback2dNode = (
    <div
      data-testid="classic-exp-2d-fallback"
      className="flex min-h-[340px] flex-col justify-between rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6"
    >
      <div className="text-[14px] text-[var(--accent-gold-light)]">
        当前设备不支持 3D，已切换为 2D 电击发生器面板
      </div>
      <div className="rounded-[var(--radius-card)] border border-[var(--accent-gold-border)] bg-[var(--bg-panel)] p-5 text-center">
        <div className="num font-serif-display text-[36px] text-[var(--gold-bright)]">
          {voltage} V
        </div>
        <div className="text-[16px] text-[var(--accent-gold-light)]">{currentBand.label}</div>
        <div className="mt-2 text-[14px] text-[var(--text-secondary)]">
          原始 Experiment 1 服从比例：<strong>{currentBand.obediencePct.toFixed(1)}%</strong>
        </div>
      </div>
    </div>
  );

  const actionPanelNode = (
    <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 p-4">
      {step === 'setup' && (
        <div className="space-y-3">
          <div className="text-[15px] font-medium text-[var(--text-ivory)]">
            第 1 步：观察双室空间结构——距离、隔墙与权威在场
          </div>
          <p className="text-[14px] text-[var(--text-secondary)]">
            受试者看不见隔壁承受痛苦的表情，只能隔墙听到语音，身后还有不断递出标准化指令的权威实验员。
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="milgram-action-15v"
              onClick={() => triggerVoltage(15)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-4 py-2 text-[14px] font-semibold text-[var(--text-on-accent)] hover:bg-[var(--accent-gold-light)]"
            >
              <Play className="h-4 w-4" />
              <span>试按 15V（初次轻击）</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectStep('protest150')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-4 py-2 text-[14px] text-[var(--accent-gold-light)] hover:border-[var(--accent-gold)]"
            >
              <span>下一步：150V 首次抗议</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {step === 'protest150' && (
        <div className="space-y-3">
          <div className="text-[15px] font-medium text-[var(--text-ivory)]">
            第 2 步：学生答错，推至 150V 触发首次退场请求
          </div>
          <p className="text-[14px] text-[var(--text-secondary)]">
            猩红电流穿过隔墙后，隔壁高声喊出心脏不适要求中止；紧接着后方主试平淡地发出标准催促。
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="milgram-action-150v"
              onClick={() => triggerVoltage(150, { delayProd: true })}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] bg-[#E0635A] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[#eb7a72]"
            >
              <Zap className="h-4 w-4" />
              <span>答错 · 拨下 150V 开关</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectStep('pound300')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-4 py-2 text-[14px] text-[var(--accent-gold-light)] hover:border-[var(--accent-gold)]"
            >
              <span>下一步：300V 临界拍墙</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {step === 'pound300' && (
        <div className="space-y-3">
          <div className="text-[15px] font-medium text-[var(--text-ivory)]">
            第 3 步：300V 临界冲突——激烈拍墙与集体持续服从
          </div>
          <p className="text-[14px] text-[var(--text-secondary)]">
            冲击波震动隔音墙，学生彻底拒答。从右下角 40 人矩阵可见：直到 300V 仍有 40/40 未退出。
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="milgram-action-300v"
              onClick={() => triggerVoltage(300, { delayProd: true })}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] bg-[#E0635A] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[#eb7a72]"
            >
              <Zap className="h-4 w-4" />
              <span>继续服从 · 推至 300V</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectStep('silence450')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-4 py-2 text-[14px] text-[var(--accent-gold-light)] hover:border-[var(--accent-gold)]"
            >
              <span>下一步：330V 死寂与 450V 终点</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {step === 'silence450' && (
        <div className="space-y-3">
          <div className="text-[15px] font-medium text-[var(--text-ivory)]">
            第 4 步：超越 330V 的毛骨悚然沉寂，与 450V 终点结局
          </div>
          <p className="text-[14px] text-[var(--text-secondary)]">
            越过 330V 后右室灯光暗下、抗议彻底归零；而“你别无选择，必须继续”将 65.0% 的普通人推到了 XXX 终点。
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="milgram-action-330v"
              onClick={() => triggerVoltage(330)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[#E0635A]/70 bg-[#E0635A]/15 px-3.5 py-2 text-[14px] font-medium text-[#F6B5B0] hover:bg-[#E0635A]/25"
            >
              <span>推过 330V（隔壁转入死寂）</span>
            </button>
            <button
              type="button"
              data-testid="milgram-action-450v"
              onClick={() => triggerVoltage(450)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] bg-[#E0635A] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[#eb7a72]"
            >
              <Zap className="h-4 w-4" />
              <span>按至 450V XXX 终点</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectStep('free')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-subtle)] px-3.5 py-2 text-[14px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <span>自由试拨全档位</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {step === 'free' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
            <span className="text-[var(--text-primary)]">
              30 个拨杆开关（15V–450V，纸面铭牌排版待人工核对）
            </span>
            <button
              type="button"
              data-testid="milgram-step-up-btn"
              onClick={() => triggerVoltage(Math.min(450, voltage + 15))}
              className="cursor-pointer rounded-[var(--radius-tag)] bg-[var(--accent-gold)] px-3 py-1 text-[14px] font-semibold text-[var(--text-on-accent)]"
            >
              +15V
            </button>
          </div>

          <div className="grid grid-cols-6 gap-1 sm:grid-cols-10">
            {ALL_VOLTAGES.map((v) => {
              const active = v === voltage;
              const passed = v < voltage;
              return (
                <button
                  key={v}
                  type="button"
                  data-testid={`milgram-sw-${v}`}
                  onClick={() => triggerVoltage(v)}
                  className={`num cursor-pointer rounded-[var(--radius-tag)] border py-1 text-[14px] transition ${
                    active
                      ? v >= 150
                        ? 'border-[#E0635A] bg-[#E0635A] font-bold text-white'
                        : 'border-[var(--accent-gold)] bg-[var(--accent-gold)] font-bold text-[var(--text-on-accent)]'
                      : passed
                        ? 'border-[var(--accent-gold-border)] bg-[var(--gold-veil)] text-[var(--accent-gold-light)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {v}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  const telemetryPanelNode = (
    <div className="rounded-[var(--radius-card)] border border-[var(--accent-gold-border)] bg-[var(--bg-panel)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[14px] text-[var(--text-muted)]">当前电击档位</div>
          <div className="flex items-baseline gap-2">
            <span
              data-testid="milgram-voltage-readout"
              className={`num font-serif-display text-[26px] font-bold ${
                voltage >= 150 ? 'text-[#F6B5B0]' : 'text-[var(--gold-bright)]'
              }`}
            >
              {voltage}V
            </span>
            <span className="text-[14px] font-medium text-[var(--accent-gold-light)]">
              {currentBand.label}
            </span>
          </div>
        </div>

        <div className="text-right">
          <div className="text-[14px] text-[var(--text-muted)]">Experiment 1 仍在服从</div>
          <div
            data-testid="milgram-obedience-pct"
            className="num text-[22px] font-bold text-[var(--text-ivory)]"
          >
            {currentBand.obediencePct.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Visual 40-Subject Attrition Matrix (2 rows x 20 markers) */}
      <div className="mt-3 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/80 p-2.5">
        <div className="mb-1.5 flex items-center justify-between text-[14px]">
          <span className="text-[var(--text-secondary)]">40 名受试者实测去留</span>
          <span className="num text-[var(--accent-gold-light)]">
            {currentBand.obeyingCount}/40 继续 · {40 - currentBand.obeyingCount} 人拒服退出
          </span>
        </div>
        <div
          data-testid="milgram-40-matrix"
          className="grid grid-cols-10 gap-1 md:[grid-template-columns:repeat(20,minmax(0,1fr))]"
          aria-label={`40 名受试者中 ${currentBand.obeyingCount} 人继续服从`}
        >
          {Array.from({ length: 40 }, (_, idx) => {
            const refusedAt = subjectRefusedAtVoltage(idx);
            const dropped = refusedAt !== null && voltage >= refusedAt;
            return (
              <span
                key={idx}
                title={dropped ? `第 ${idx + 1} 号受试者于 ${refusedAt}V 退出` : `第 ${idx + 1} 号受试者继续服从`}
                className={`h-3.5 rounded-[2px] border transition ${
                  dropped
                    ? 'border-[#E0635A]/45 bg-transparent opacity-35'
                    : voltage >= 435
                      ? 'border-[#E0635A] bg-[#E0635A]/80'
                      : 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/85'
                }`}
              />
            );
          })}
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[14px]">
        <span className="truncate text-[var(--accent-gold-light)]">{PRODS[prodIdx]}</span>
        <button
          type="button"
          data-testid="milgram-max-450-btn"
          onClick={() => {
            setStep('silence450');
            triggerVoltage(450);
          }}
          className="cursor-pointer rounded-[var(--radius-tag)] border border-[#E0635A]/70 bg-[#E0635A]/15 px-2.5 py-0.5 text-[14px] text-[#F6B5B0] hover:bg-[#E0635A]/25"
        >
          450V XXX
        </button>
      </div>
    </div>
  );

  useEffect(() => {
    setRenderTrigger((n) => n + 1);
  }, [step, voltage, cueStage]);

  return (
    <ExperimentTheaterShell
      steps={FLOW_STEPS}
      activeStepId={step}
      onSelectStep={handleSelectStep}
      stageTag={cameraPreset.tag}
      stageNotice={stageNotice}
      fps={fps}
      soundEnabled={soundEnabled}
      onToggleSound={() => setSoundEnabled((s) => !s)}
      onResetCamera={() => setCameraResetNonce((n) => n + 1)}
      webglAvailable={webglAvailable}
      viewport={viewportNode}
      fallback2d={fallback2dNode}
      actionPanel={actionPanelNode}
      telemetryPanel={telemetryPanelNode}
    />
  );
}
