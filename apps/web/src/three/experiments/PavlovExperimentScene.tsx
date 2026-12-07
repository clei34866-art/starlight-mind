import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowRight, Play, RotateCcw, Sparkles } from 'lucide-react';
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

type PavlovFlowStep = 'baseline' | 'unconditioned' | 'pairing' | 'extinction' | 'free';
type PavlovPhase = 'acquisition' | 'extinction' | 'recovery';

const FLOW_STEPS: ExperimentTheaterStep[] = [
  { id: 'baseline', badge: '①', label: '前测基线 · 单响节拍器', testId: 'exp-step-baseline' },
  { id: 'unconditioned', badge: '②', label: '生理本能 · 单给食粉', testId: 'exp-step-unconditioned' },
  { id: 'pairing', badge: '③', label: '配对习得 · 声后给食', testId: 'exp-step-pairing' },
  { id: 'extinction', badge: '④', label: '检验与消退 · 撤食单响', testId: 'exp-step-extinction' },
  { id: 'free', badge: '⑤', label: '自由探索', testId: 'exp-step-free' },
];

const CAMERA_PRESETS: Record<
  PavlovFlowStep,
  { pos: [number, number, number]; target: [number, number, number]; tag: string }
> = {
  baseline: {
    pos: [-0.55, 1.58, 2.75],
    target: [-0.25, 1.05, 0.08],
    tag: '第 1 幕 · 前测基线：单呈中性声音刺激 (CS)',
  },
  unconditioned: {
    pos: [1.65, 1.62, 2.5],
    target: [0.55, 1.02, 0.06],
    tag: '第 2 幕 · 非条件反射：食物粉末直接引发唾液分泌 (US→UR)',
  },
  pairing: {
    pos: [2.55, 1.92, 3.35],
    target: [0.04, 0.94, 0.04],
    tag: '第 3 幕 · 经典配对习得：CS 声波之后 1 秒旋入食粉 (CS+US)',
  },
  extinction: {
    pos: [1.9, 1.68, 2.95],
    target: [0.22, 0.98, 0.05],
    tag: '第 4 幕 · 条件检验与消退：彻底撤走食粉后单独呈现声音',
  },
  free: {
    pos: [2.75, 2.0, 3.55],
    target: [0.04, 0.92, 0.04],
    tag: '自由实验台 · 任意调整条件反射阶段与配对试次',
  },
};

const EXTINCTION_CURVE = [82, 58, 36, 18, 8];

type SequenceKind = 'cs-only' | 'us-only' | 'pair' | 'extinction-cs';

interface ActiveSequence {
  kind: SequenceKind;
  elapsed: number;
  duration: number;
  remainingRepeats: number;
  lastDropTick: number;
  lastBeatTick: number;
}

export default function PavlovExperimentScene({
  webglAvailable,
  onWebGLUnavailable,
}: ExperimentCommonProps) {
  const [step, setStep] = useState<PavlovFlowStep>('baseline');
  const [phase, setPhase] = useState<PavlovPhase>('acquisition');
  const [pairings, setPairings] = useState(1);
  const [extinctionCount, setExtinctionCount] = useState(0);
  const [recoveredOnce, setRecoveredOnce] = useState(false);
  const [freeTrials, setFreeTrials] = useState(12);
  const [baselineTested, setBaselineTested] = useState(false);
  const [urTested, setUrTested] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [fps, setFps] = useState<number | null>(null);
  const [renderTrigger, setRenderTrigger] = useState(0);

  const crStrength = useMemo(() => {
    if (step === 'baseline') return 0;
    if (step === 'unconditioned') return urTested ? 85 : 18;
    if (step === 'pairing') return Math.round((1 - Math.exp(-pairings * 0.24)) * 92);
    if (step === 'extinction') {
      if (recoveredOnce) return 46;
      const idx = Math.min(EXTINCTION_CURVE.length - 1, extinctionCount);
      return extinctionCount === 0 ? 82 : EXTINCTION_CURVE[idx];
    }
    if (phase === 'acquisition') return Math.round((1 - Math.exp(-freeTrials * 0.18)) * 92);
    if (phase === 'extinction') return Math.max(6, Math.round(78 * Math.exp(-freeTrials * 0.14)));
    return Math.round(32 + Math.min(20, freeTrials) * 1.1);
  }, [step, urTested, pairings, extinctionCount, recoveredOnce, phase, freeTrials]);

  const estimatedDrops = useMemo(() => {
    if (step === 'baseline') return 0;
    if (step === 'unconditioned') return urTested ? 14 : 0;
    return Math.max(0, Math.round((crStrength / 100) * 16));
  }, [step, urTested, crStrength]);

  const neuralLinkPct = useMemo(() => {
    if (step === 'baseline') return 0;
    if (step === 'unconditioned') return 0;
    if (step === 'pairing') return Math.round((1 - Math.exp(-pairings * 0.26)) * 96);
    if (step === 'extinction') {
      return recoveredOnce ? 52 : Math.max(12, Math.round(88 * Math.exp(-extinctionCount * 0.38)));
    }
    return crStrength;
  }, [step, pairings, extinctionCount, recoveredOnce, crStrength]);

  const sequenceRef = useRef<ActiveSequence | null>(null);
  const soundEnabledRef = useRef(false);
  soundEnabledRef.current = soundEnabled;

  const sceneStateRef = useRef({
    step: 'baseline' as PavlovFlowStep,
    phase: 'acquisition' as PavlovPhase,
    crStrength: 0,
    neuralLinkPct: 0,
    urTested: false,
    baselineTested: false,
  });
  sceneStateRef.current.step = step;
  sceneStateRef.current.phase = phase;
  sceneStateRef.current.crStrength = crStrength;
  sceneStateRef.current.neuralLinkPct = neuralLinkPct;
  sceneStateRef.current.urTested = urTested;
  sceneStateRef.current.baselineTested = baselineTested;

  const callbacksRef = useRef({
    onPairCycleComplete: () => {},
  });
  callbacksRef.current.onPairCycleComplete = () => {
    setPairings((p) => Math.min(20, p + 1));
    setRenderTrigger((n) => n + 1);
  };

  const triggerSequence = (kind: SequenceKind, duration: number, repeats = 1) => {
    sequenceRef.current = {
      kind,
      elapsed: 0,
      duration,
      remainingRepeats: repeats,
      lastDropTick: -1,
      lastBeatTick: -1,
    };
    setRenderTrigger((n) => n + 1);
  };

  const handleSelectStep = (id: string) => {
    const nextStep = id as PavlovFlowStep;
    sequenceRef.current = null;
    setStep(nextStep);
    if (nextStep === 'pairing' && pairings < 1) {
      setPairings(1);
    }
    if (nextStep === 'unconditioned') {
      setUrTested(true);
      triggerSequence('us-only', 2.5, 1);
    } else if (nextStep === 'baseline') {
      setBaselineTested(true);
      triggerSequence('cs-only', 2.2, 1);
    } else if (nextStep === 'pairing') {
      triggerSequence('pair', 2.6, 1);
    } else if (nextStep === 'extinction') {
      setRecoveredOnce(false);
      triggerSequence('extinction-cs', 2.2, 1);
    }
    setRenderTrigger((n) => n + 1);
  };

  const setupScene = useCallback(
    ({ scene, requestRender }: CopperplateSceneSetupContext): CopperplateSceneHooks => {
      let disposed = false;
      let loadedDispose: (() => void) | null = null;

      let pendulum: THREE.Object3D | undefined;
      let foodArm: THREE.Object3D | undefined;
      let dropBead: THREE.Object3D | undefined;
      let fluidCol: THREE.Object3D | undefined;
      let kymoDrum: THREE.Object3D | undefined;
      let kymoStylus: THREE.Object3D | undefined;
      const stageAndBenchObjs: THREE.Object3D[] = [];
      const metronomeObjs: THREE.Object3D[] = [];
      const foodObjs: THREE.Object3D[] = [];
      const salivaObjs: THREE.Object3D[] = [];
      const kymoObjs: THREE.Object3D[] = [];

      // Dynamic crescent acoustic CS wave arcs propagating from metronome toward dog ear (#F5C76A)
      const soundWaves: Array<{ mesh: THREE.Mesh; phase: number }> = [];
      for (let i = 0; i < 4; i += 1) {
        const ringGeo = new THREE.RingGeometry(0.055, 0.075, 28, 1, -0.78, 1.56);
        const ringMat = new THREE.MeshBasicMaterial({
          color: '#F5C76A',
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.set(-1.11, 1.24, 0.36);
        ring.rotation.y = 0.28;
        scene.add(ring);
        soundWaves.push({ mesh: ring, phase: i / 4 });
      }

      // 3D Overhead Neural Association Arc (Metronome CS -> Canine Brain -> US Food Bowl)
      const arcCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.08, 1.38, 0.34),
        new THREE.Vector3(-0.36, 1.88, 0.14),
        new THREE.Vector3(0.28, 1.68, 0.08),
        new THREE.Vector3(0.52, 1.04, 0.18),
      ]);
      const arcGeo = new THREE.TubeGeometry(arcCurve, 44, 0.014, 8, false);
      const arcMat = new THREE.MeshBasicMaterial({
        color: '#F5C76A',
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      });
      const associationArc = new THREE.Mesh(arcGeo, arcMat);
      scene.add(associationArc);

      const arcBeadGeo = new THREE.SphereGeometry(0.032, 12, 10);
      const arcBeadMat = new THREE.MeshBasicMaterial({
        color: '#F5C76A',
        transparent: true,
        opacity: 0.0,
      });
      const arcBead = new THREE.Mesh(arcBeadGeo, arcBeadMat);
      scene.add(arcBead);

      // Live glowing 3D ink-trace curve attached to kymograph drum once loaded
      const traceCount = 48;
      const tracePositions = new Float32Array(traceCount * 3);
      const traceGeo = new THREE.BufferGeometry();
      traceGeo.setAttribute('position', new THREE.BufferAttribute(tracePositions, 3));
      const traceMat = new THREE.LineBasicMaterial({
        color: '#9DE2DC',
        transparent: true,
        opacity: 0.92,
      });
      const kymoTrace = new THREE.Line(traceGeo, traceMat);

      void loadCopperplateModel('/models/exp-pavlov.glb', 'sea')
        .then((res) => {
          if (disposed) {
            res.dispose();
            return;
          }
          loadedDispose = res.dispose;
          scene.add(res.root);

          pendulum = res.byName.get('anim_metronome_pendulum');
          foodArm = res.byName.get('anim_food_arm');
          dropBead = res.byName.get('anim_drop_bead_noedge');
          fluidCol = res.byName.get('anim_fluid_column_noedge');
          kymoDrum = res.byName.get('anim_kymograph_drum');
          kymoStylus = res.byName.get('anim_kymograph_stylus');

          const pushAll = (target: THREE.Object3D[], arr?: THREE.Object3D[]) => {
            if (arr) arr.forEach((o) => target.push(o));
          };
          pushAll(stageAndBenchObjs, res.parts.get('bench'));
          for (const key of ['stage_disc', 'stage_trim', 'stage_outer_ring', 'stage_inner_ring']) {
            const o = res.byName.get(key);
            if (o) stageAndBenchObjs.push(o);
          }
          pushAll(metronomeObjs, res.parts.get('metronome'));
          if (pendulum) metronomeObjs.push(pendulum);

          pushAll(foodObjs, res.parts.get('food-dish'));
          if (foodArm) foodObjs.push(foodArm);

          pushAll(salivaObjs, res.parts.get('saliva-tube'));
          if (dropBead) {
            salivaObjs.push(dropBead);
            setCopperplateSignalColor(dropBead, '#9DE2DC');
          }
          if (fluidCol) {
            salivaObjs.push(fluidCol);
            setCopperplateSignalColor(fluidCol, '#9DE2DC');
          }

          pushAll(kymoObjs, res.parts.get('drop-counter'));
          if (kymoDrum) {
            kymoObjs.push(kymoDrum);
            kymoDrum.add(kymoTrace);
          }
          if (kymoStylus) kymoObjs.push(kymoStylus);

          requestRender();
        })
        .catch(() => {});

      const tmpArcVec = new THREE.Vector3();

      return {
        update: (dt, elapsed) => {
          const st = sceneStateRef.current;
          const seq = sequenceRef.current;
          let csActive = 0;
          let foodEngaged = false;
          let dropFlowStrength = st.crStrength / 100;

          if (seq) {
            seq.elapsed += dt;
            const norm = Math.min(1, seq.elapsed / seq.duration);
            if (seq.kind === 'cs-only') {
              csActive = norm < 0.88 ? 1.0 : 0.25;
              foodEngaged = false;
              dropFlowStrength = 0;
              const beatIdx = Math.floor(seq.elapsed * 3.0);
              if (beatIdx !== seq.lastBeatTick && norm < 0.85) {
                seq.lastBeatTick = beatIdx;
                experimentSfx.metronomeTick(soundEnabledRef.current);
              }
            } else if (seq.kind === 'us-only') {
              csActive = 0;
              foodEngaged = true;
              dropFlowStrength = norm > 0.22 ? 0.86 : 0.1;
              const dropIdx = Math.floor(seq.elapsed * 2.2);
              if (norm > 0.25 && dropIdx !== seq.lastDropTick) {
                seq.lastDropTick = dropIdx;
                experimentSfx.salivaDrop(soundEnabledRef.current);
              }
            } else if (seq.kind === 'pair') {
              csActive = norm < 0.55 ? 1.0 : 0.3;
              foodEngaged = norm >= 0.30;
              dropFlowStrength = norm >= 0.48 ? Math.max(0.55, st.crStrength / 100) : 0.12;
              const beatIdx = Math.floor(seq.elapsed * 3.2);
              if (norm < 0.45 && beatIdx !== seq.lastBeatTick) {
                seq.lastBeatTick = beatIdx;
                experimentSfx.metronomeTick(soundEnabledRef.current);
              }
              const dropIdx = Math.floor(seq.elapsed * 2.2);
              if (norm >= 0.50 && dropIdx !== seq.lastDropTick) {
                seq.lastDropTick = dropIdx;
                experimentSfx.salivaDrop(soundEnabledRef.current);
              }
            } else if (seq.kind === 'extinction-cs') {
              csActive = norm < 0.85 ? 1.0 : 0.25;
              foodEngaged = false;
              dropFlowStrength = norm > 0.24 ? st.crStrength / 100 : 0.08;
              const beatIdx = Math.floor(seq.elapsed * 3.0);
              if (norm < 0.45 && beatIdx !== seq.lastBeatTick) {
                seq.lastBeatTick = beatIdx;
                experimentSfx.metronomeTick(soundEnabledRef.current);
              }
              const dropIdx = Math.floor(seq.elapsed * 2.0);
              if (norm > 0.30 && dropFlowStrength > 0.15 && dropIdx !== seq.lastDropTick) {
                seq.lastDropTick = dropIdx;
                experimentSfx.salivaDrop(soundEnabledRef.current);
              }
            }

            if (seq.elapsed >= seq.duration) {
              if (seq.remainingRepeats > 1) {
                seq.elapsed = 0;
                seq.remainingRepeats -= 1;
                seq.lastDropTick = -1;
                seq.lastBeatTick = -1;
                if (seq.kind === 'pair') {
                  callbacksRef.current.onPairCycleComplete();
                }
              } else {
                sequenceRef.current = null;
              }
            }
          } else {
            // Steady idle state per step
            if (st.step === 'baseline') {
              csActive = 0.45;
              foodEngaged = false;
              dropFlowStrength = 0;
            } else if (st.step === 'unconditioned') {
              csActive = 0;
              foodEngaged = st.urTested;
              dropFlowStrength = st.urTested ? 0.82 : 0.15;
            } else if (st.step === 'pairing') {
              csActive = 0.55;
              foodEngaged = true;
            } else if (st.step === 'extinction') {
              csActive = 0.48;
              foodEngaged = false;
            } else {
              csActive = 0.65;
              foodEngaged = st.phase === 'acquisition';
            }
          }

          // Quiet floor & spotlight focus per step
          stageAndBenchObjs.forEach((o) => setCopperplateDim(o, 0.56));
          metronomeObjs.forEach((o) =>
            setCopperplateDim(o, st.step === 'unconditioned' ? 0.28 : 1.12),
          );
          foodObjs.forEach((o) =>
            setCopperplateDim(
              o,
              st.step === 'baseline' || st.step === 'extinction' ? 0.32 : 1.15,
            ),
          );
          salivaObjs.forEach((o) => setCopperplateDim(o, 1.15));
          kymoObjs.forEach((o) => setCopperplateDim(o, 1.05));

          // 1. CS Metronome swing + traveling gold waves
          if (pendulum) {
            const targetPend =
              csActive > 0.05 ? Math.sin(elapsed * (seq ? 8.8 : 4.2)) * (0.28 + csActive * 0.14) : 0;
            pendulum.rotation.z += (targetPend - pendulum.rotation.z) * Math.min(1, dt * 10);
          }

          for (const w of soundWaves) {
            if (csActive <= 0.02) {
              (w.mesh.material as THREE.MeshBasicMaterial).opacity = 0;
              continue;
            }
            w.phase = (w.phase + dt * (seq ? 0.95 : 0.5)) % 1;
            const p = w.phase;
            w.mesh.position.set(-1.11 + p * 1.18, 1.24 + p * 0.22, 0.36 - p * 0.32);
            w.mesh.scale.setScalar(0.75 + p * 2.6);
            (w.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.55 * csActive;
          }

          // 2. US Mechanical Swivel Food Bowl
          if (foodArm) {
            const targetRot = foodEngaged ? 0.0 : 1.35;
            foodArm.rotation.y += (targetRot - foodArm.rotation.y) * Math.min(1, dt * 6.0);
            setCopperplateHighlight(foodArm, foodEngaged);
          }

          // 3. 3D Overhead Neural Association Arc (Step 3 / 4)
          const showArc = st.step === 'pairing' || st.step === 'extinction' || st.step === 'free';
          const arcFrac = showArc ? st.neuralLinkPct / 100 : 0;
          arcMat.opacity = showArc ? Math.max(0.14, arcFrac * 0.85) : 0;
          associationArc.scale.setScalar(0.9 + arcFrac * 0.16);
          if (showArc && arcFrac > 0.15) {
            const tArc = (((Math.max(0, elapsed) * (seq ? 1.1 : 0.45)) % 1) + 1) % 1;
            arcCurve.getPointAt(tArc, tmpArcVec);
            arcBead.position.copy(tmpArcVec);
            arcBeadMat.opacity = seq ? 0.95 : 0.55 * arcFrac;
          } else {
            arcBeadMat.opacity = 0;
          }

          // 4. CR/UR Silver-Cyan Saliva Drop & Rising Fluid Column
          const dropSpeed = 0.55 + dropFlowStrength * 1.9;
          const tSafe = Math.max(0, elapsed);
          const dropPhase = (((tSafe * dropSpeed) % 1) + 1) % 1;
          if (dropBead) {
            dropBead.position.y = 1.24 - dropPhase * 0.41;
            const vis = dropFlowStrength > 0.06 ? 0.85 + dropFlowStrength * 0.35 : 0.01;
            dropBead.scale.set(vis, vis * (1.0 + dropPhase * 0.32), vis);
            setCopperplateEmissive(
              dropBead,
              dropFlowStrength > 0.06 ? 0.55 + dropFlowStrength * 0.8 : 0,
            );
          }
          if (fluidCol) {
            const targetScaleY = dropFlowStrength > 0.04 ? Math.max(0.12, dropFlowStrength) : 0.03;
            fluidCol.scale.y += (targetScaleY - fluidCol.scale.y) * Math.min(1, dt * 6.5);
            setCopperplateEmissive(
              fluidCol,
              dropFlowStrength > 0.04 ? 0.3 + dropFlowStrength * 0.6 : 0.02,
            );
          }

          // 5. Kymograph drum rotation, stylus deflection & live inscribed cyan spiral trace
          traceMat.color.set(dropFlowStrength > 0.06 ? '#9DE2DC' : '#F5C76A');
          if (kymoDrum) {
            kymoDrum.rotation.y += dt * (0.35 + dropFlowStrength * 0.65);
            const posAttr = traceGeo.getAttribute('position') as THREE.BufferAttribute;
            for (let i = 0; i < traceCount; i += 1) {
              const frac = i / (traceCount - 1);
              const ang = frac * Math.PI * 1.85;
              const spike = Math.pow(Math.max(0, Math.sin(ang * 4 - elapsed * 2.2)), 4);
              const amp = dropFlowStrength > 0.05 ? 0.015 + dropFlowStrength * 0.068 : 0.002;
              const yOff = 0.25 + (spike - 0.3) * amp;
              posAttr.setXYZ(i, Math.cos(ang) * 0.194, yOff, Math.sin(ang) * 0.194);
            }
            posAttr.needsUpdate = true;
          }
          if (kymoStylus) {
            const amp = dropFlowStrength > 0.05 ? 0.015 + dropFlowStrength * 0.055 : 0.002;
            kymoStylus.rotation.z = Math.sin(elapsed * 8.0) * amp;
          }
        },
        onHoverPart: () => {},
        onClickPart: () => {},
        dispose: () => {
          disposed = true;
          loadedDispose?.();
          for (const w of soundWaves) {
            w.mesh.geometry.dispose();
            (w.mesh.material as THREE.Material).dispose();
          }
          arcGeo.dispose();
          arcMat.dispose();
          arcBeadGeo.dispose();
          arcBeadMat.dispose();
          traceGeo.dispose();
          traceMat.dispose();
        },
      };
    },
    [],
  );

  const annotations = useMemo<SpatialAnnotation[]>(() => {
    const camPins: SpatialAnnotation[] = [
      {
        id: 'cs-metro',
        worldPos: [-1.24, 1.36, 0.36],
        label: '① CS 节拍器（中性声音）',
        sublabel: step === 'unconditioned' ? '本步静音休止' : '每秒固定节拍脉冲',
        tone: step === 'unconditioned' ? 'muted' : 'gold',
        visible: true,
      },
      {
        id: 'us-food',
        worldPos:
          step === 'baseline' || step === 'extinction'
            ? [0.22, 0.98, 0.36]
            : [0.42, 0.88, 0.24],
        label: '② US 机械食粉盘',
        sublabel:
          step === 'baseline' || step === 'extinction'
            ? '已锁死旋开（无食物）'
            : step === 'unconditioned'
              ? '单独旋入犬前'
              : '声响后 1 秒旋入',
        tone: step === 'baseline' || step === 'extinction' ? 'muted' : 'gold',
        visible: true,
      },
      {
        id: 'saliva-gauge',
        worldPos: [0.84, 1.46, 0.04],
        label: `③ 唾液量筒：约 ${estimatedDrops} 滴`,
        sublabel:
          step === 'baseline'
            ? '反应 0%（声音天生不惹流涎）'
            : `条件分泌强度 ${crStrength}%`,
        tone: estimatedDrops > 0 ? 'cyan' : 'muted',
        visible: true,
      },
      {
        id: 'neural-arc',
        worldPos: [-0.14, 2.04, 0.1],
        label: `神经联结强度 ${neuralLinkPct}%`,
        sublabel:
          step === 'extinction'
            ? recoveredOnce
              ? '静息后自发恢复'
              : '反复单响不给食→逐步消退'
            : `已完成配对 ×${pairings}`,
        tone: 'gold',
        visible: step === 'pairing' || step === 'extinction',
      },
    ];
    return camPins;
  }, [step, estimatedDrops, crStrength, neuralLinkPct, pairings, recoveredOnce]);

  const viewportParams = useMemo(
    () => ({ ...COPPERPLATE_DEFAULTS, bloomStrength: 0.36 }),
    [],
  );

  const activePreset = CAMERA_PRESETS[step];

  const stageNotice = useMemo(() => {
    if (step === 'baseline') {
      return '只敲响节拍器而不给食物：唾液量筒保持 0 滴，证明中性声音天生不能诱发唾液反射。';
    }
    if (step === 'unconditioned') {
      return '直接旋入肉粉盘（不响节拍器）：无需学习即大量流涎，这叫非条件反射 (US → UR)。';
    }
    if (step === 'pairing') {
      return `已累计配对 ${pairings} 次（神经联结 ${neuralLinkPct}%）：先听见节拍声，随即食物到来，大脑建立暂时神经联系。`;
    }
    if (step === 'extinction') {
      return recoveredOnce
        ? '静息后再单独敲响节拍器：消退并没有永久抹除记忆，条件反应短暂自发恢复到约 46%。'
        : `彻底撤走食盘仅响节拍器（已单呈 ${extinctionCount} 次）：最初仍会大滴流涎（习得成功），随后逐次减弱至消退。`;
    }
    return `自由探索模式：当前「${phase === 'acquisition' ? '习得' : phase === 'extinction' ? '消退' : '自发恢复'}」 · 条件反应 ${crStrength}%`;
  }, [step, pairings, neuralLinkPct, recoveredOnce, extinctionCount, phase, crStrength]);

  const curveSvgPath = useMemo(() => {
    const pts: string[] = [];
    const activePhase: PavlovPhase =
      step === 'extinction' ? (recoveredOnce ? 'recovery' : 'extinction') : phase;
    for (let i = 0; i <= 20; i += 1) {
      let val = 0;
      if (step === 'baseline') val = 2;
      else if (step === 'unconditioned') val = i < 4 ? 10 : 85;
      else if (step === 'pairing' || activePhase === 'acquisition')
        val = (1 - Math.exp(-i * 0.22)) * 92;
      else if (activePhase === 'extinction') val = 82 * Math.exp(-i * 0.16);
      else val = i < 6 ? 12 : 46 * Math.exp(-(i - 6) * 0.08);
      const x = 18 + (i / 20) * 280;
      const y = 96 - (val / 100) * 78;
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [step, phase, recoveredOnce]);

  const curveMarkerX = useMemo(() => {
    const ratio =
      step === 'baseline'
        ? 0.25
        : step === 'unconditioned'
          ? 0.65
          : step === 'pairing'
            ? pairings / 20
            : step === 'extinction'
              ? recoveredOnce
                ? 0.55
                : Math.min(1, extinctionCount / 6)
              : freeTrials / 20;
    return 18 + ratio * 280;
  }, [step, pairings, recoveredOnce, extinctionCount, freeTrials]);

  const curveMarkerY = 96 - (crStrength / 100) * 78;

  const viewportNode = (
    <CopperplateViewport
      world="sea"
      params={viewportParams}
      cameraPosition={activePreset.pos}
      cameraTarget={activePreset.target}
      cameraResetNonce={cameraResetNonce}
      annotations={annotations}
      renderTrigger={renderTrigger}
      ariaLabel="巴甫洛夫经典条件反射实验 3D 复原装置"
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
        当前设备不支持 3D，已切换为 2D 实验仪示意图
      </div>
      <svg viewBox="0 0 360 180" className="mx-auto h-44 w-full max-w-[380px]">
        <rect x="48" y="130" width="260" height="10" fill="#062029" stroke="#D9A441" />
        <line x1="90" y1="60" x2="90" y2="130" stroke="#E8C47A" strokeWidth="2" />
        <rect x="135" y="75" width="90" height="55" rx="6" fill="none" stroke="#E8C47A" />
        <circle cx="275" cy="95" r="20" fill="#0B3D44" stroke="#9DE2DC" />
        <text x="180" y="108" textAnchor="middle" fill="#F2DCA8" fontSize="14">
          CR 条件反应强度：{crStrength}%（{estimatedDrops} 滴）
        </text>
      </svg>
    </div>
  );

  const actionPanelNode = (
    <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 p-4">
      {step === 'baseline' && (
        <div className="space-y-3">
          <div className="text-[15px] font-medium text-[var(--text-ivory)]">
            第 1 步操作：单独呈现中性刺激（节拍器）
          </div>
          <p className="text-[14px] text-[var(--text-secondary)]">
            点击触发节拍器：金黄色声波传向犬耳，右侧食物盘保持锁死，确认未学习前“滴答声”与唾液分泌毫无关联。
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="pavlov-action-baseline"
              onClick={() => {
                setBaselineTested(true);
                triggerSequence('cs-only', 2.2, 1);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-4 py-2 text-[14px] font-semibold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-gold-light)]"
            >
              <Play className="h-4 w-4" />
              <span>敲响节拍器（不给食物）</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectStep('unconditioned')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-4 py-2 text-[14px] text-[var(--accent-gold-light)] hover:border-[var(--accent-gold)]"
            >
              <span>下一步：单给食粉</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {step === 'unconditioned' && (
        <div className="space-y-3">
          <div className="text-[15px] font-medium text-[var(--text-ivory)]">
            第 2 步操作：仅提供生理非条件刺激（肉粉盘）
          </div>
          <p className="text-[14px] text-[var(--text-secondary)]">
            节拍器保持静音。观察机械食粉盘旋入后，玻璃瘘管内立即出现清亮冷青色唾液滴流，量筒液位迅速抬升。
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="pavlov-action-unconditioned"
              onClick={() => {
                setUrTested(true);
                triggerSequence('us-only', 2.5, 1);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-4 py-2 text-[14px] font-semibold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-gold-light)]"
            >
              <Play className="h-4 w-4" />
              <span>旋入食粉盘（不响节拍器）</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectStep('pairing')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-4 py-2 text-[14px] text-[var(--accent-gold-light)] hover:border-[var(--accent-gold)]"
            >
              <span>下一步：声食配对习得</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {step === 'pairing' && (
        <div className="space-y-3">
          <div className="text-[15px] font-medium text-[var(--text-ivory)]">
            第 3 步操作：先响节拍器，1 秒后立即旋入食粉（反复配对）
          </div>
          <p className="text-[14px] text-[var(--text-secondary)]">
            每次配对都会增强空中“节拍器 ↔ 进食”金线联结弧，促使反应逐步前移并稳定升高。
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="pavlov-action-pair-once"
              onClick={() => {
                setPairings((p) => Math.min(20, p + 1));
                triggerSequence('pair', 2.6, 1);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-4 py-2 text-[14px] font-semibold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-gold-light)]"
            >
              <Play className="h-4 w-4" />
              <span>执行 1 次配对试次</span>
            </button>
            <button
              type="button"
              data-testid="pavlov-action-pair-five"
              onClick={() => triggerSequence('pair', 1.4, 5)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] px-3.5 py-2 text-[14px] text-[var(--accent-gold-light)] hover:border-[var(--accent-gold)]"
            >
              <Sparkles className="h-4 w-4" />
              <span>连播配对 ×5</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectStep('extinction')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-4 py-2 text-[14px] text-[var(--accent-gold-light)] hover:border-[var(--accent-gold)]"
            >
              <span>下一步：撤食检验消退</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {step === 'extinction' && (
        <div className="space-y-3">
          <div className="text-[15px] font-medium text-[var(--text-ivory)]">
            第 4 步操作：彻底撤走食物，单凭节拍器检验反射与消退
          </div>
          <p className="text-[14px] text-[var(--text-secondary)]">
            注意食盘已锁死在旁，但第 1 次单响仍引发强烈分泌（条件反射确立）；继续只响声不给食则逐步消退。
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="pavlov-action-extinguish"
              onClick={() => {
                setRecoveredOnce(false);
                setExtinctionCount((c) => Math.min(EXTINCTION_CURVE.length - 1, c + 1));
                triggerSequence('extinction-cs', 2.2, 1);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-4 py-2 text-[14px] font-semibold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-gold-light)]"
            >
              <Play className="h-4 w-4" />
              <span>撤食单响检验（观察消退）</span>
            </button>
            <button
              type="button"
              data-testid="pavlov-action-recovery"
              onClick={() => {
                setRecoveredOnce(true);
                triggerSequence('extinction-cs', 2.2, 1);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] px-3.5 py-2 text-[14px] text-[var(--accent-gold-light)] hover:border-[var(--accent-gold)]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>静息后复测（自发恢复）</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectStep('free')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-subtle)] px-3.5 py-2 text-[14px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <span>进入自由探索</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {step === 'free' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['acquisition', '习得 Acquisition'],
                ['extinction', '消退 Extinction'],
                ['recovery', '自发恢复 Recovery'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                data-testid={`pavlov-phase-${k}`}
                onClick={() => {
                  setPhase(k);
                  setRenderTrigger((n) => n + 1);
                }}
                className={`cursor-pointer rounded-[var(--radius-control)] border px-2 py-2 text-[14px] transition ${
                  phase === k
                    ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--accent-gold-light)]'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[14px]">
              <label htmlFor="pavlov-pairings-slider" className="text-[var(--text-primary)]">
                CS（节拍器）与 US（食粉）配对/单呈试次数
              </label>
              <span className="num text-[var(--accent-gold-light)]">{freeTrials} 次</span>
            </div>
            <input
              id="pavlov-pairings-slider"
              data-testid="pavlov-pairings-slider"
              type="range"
              min={0}
              max={20}
              value={freeTrials}
              onChange={(e) => {
                setFreeTrials(Number(e.target.value));
                setRenderTrigger((n) => n + 1);
              }}
              className="h-2 w-full cursor-pointer accent-[var(--accent-gold)]"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setFreeTrials((p) => (p < 20 ? p + 1 : 20));
              triggerSequence(phase === 'acquisition' ? 'pair' : 'extinction-cs', 2.2, 1);
            }}
            className="cursor-pointer rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-4 py-1.5 text-[14px] font-semibold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-gold-light)]"
          >
            播放 1 次完整试次
          </button>
        </div>
      )}
    </div>
  );

  const telemetryPanelNode = (
    <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
        <span className="font-medium text-[var(--accent-gold-light)]">
          Kymograph 实时唾液分泌曲线
        </span>
        <span className="num text-[#9DE2DC]">
          反应 {crStrength}% · 约 {estimatedDrops} 滴
        </span>
      </div>
      <svg viewBox="0 0 315 110" className="mt-2 h-24 w-full">
        <line x1="18" y1="96" x2="298" y2="96" stroke="#E8C47A" strokeOpacity="0.3" />
        <line x1="18" y1="14" x2="18" y2="96" stroke="#E8C47A" strokeOpacity="0.3" />
        <path d={curveSvgPath} fill="none" stroke="#9DE2DC" strokeWidth="2.4" />
        <circle cx={curveMarkerX} cy={curveMarkerY} r="4.8" fill="#F5C76A" />
      </svg>
      <div className="mt-1 text-[14px] text-[var(--text-muted)]">
        （曲线趋势示意图；单次精确唾液滴数原表数值：待人工核对）
      </div>
    </div>
  );

  useEffect(() => {
    // Sync DOM spatial pin transforms cleanly after step switches
    setRenderTrigger((n) => n + 1);
  }, [step]);

  return (
    <ExperimentTheaterShell
      steps={FLOW_STEPS}
      activeStepId={step}
      onSelectStep={handleSelectStep}
      stageTag={activePreset.tag}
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
