import { useCallback, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { COPPERPLATE_DEFAULTS, setCopperplateHighlight } from '../copperplate/copperplateShader';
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
import type { ExperimentCommonProps } from './types';

type PavlovPhase = 'acquisition' | 'extinction' | 'recovery';

// Flat canine profile cutout points (STRICTLY NO 3D animal mesh)
const CANINE_SILHOUETTE_PTS: Array<[number, number]> = [
  [-0.75, 0.0],
  [-0.72, 0.55],
  [-0.5, 0.62],
  [0.25, 0.68],
  [0.52, 0.92],
  [0.64, 1.06],
  [0.72, 0.92],
  [0.95, 0.86],
  [0.95, 0.72],
  [0.68, 0.68],
  [0.58, 0.0],
  [0.44, 0.0],
  [0.44, 0.42],
  [-0.44, 0.42],
  [-0.48, 0.0],
];

export default function PavlovExperimentScene({
  webglAvailable,
  onWebGLUnavailable,
}: ExperimentCommonProps) {
  const [phase, setPhase] = useState<PavlovPhase>('acquisition');
  const [pairings, setPairings] = useState(12);
  const [fps, setFps] = useState<number | null>(null);
  const [renderTrigger, setRenderTrigger] = useState(0);
  const [trialStep, setTrialStep] = useState(1);

  const crStrength = useMemo(() => {
    if (phase === 'acquisition') return Math.round((1 - Math.exp(-pairings * 0.18)) * 92);
    if (phase === 'extinction') return Math.max(6, Math.round(78 * Math.exp(-pairings * 0.14)));
    return Math.round(32 + Math.min(20, pairings) * 1.1);
  }, [phase, pairings]);

  const sceneStateRef = useRef({
    phase: 'acquisition' as PavlovPhase,
    pairings: 12,
    crStrength: 81,
    trialPulse: 0,
  });
  sceneStateRef.current.phase = phase;
  sceneStateRef.current.pairings = pairings;
  sceneStateRef.current.crStrength = crStrength;

  const setupScene = useCallback(({ scene }: CopperplateSceneSetupContext): CopperplateSceneHooks => {
    // Harness Table & Stand
    const table = createEngravedMesh(new THREE.BoxGeometry(3.4, 0.14, 1.8), 'sea', {
      partId: 'bench',
      toneBias: -0.06,
    });
    table.position.set(0, -0.58, 0);
    scene.add(table);

    for (const [fx, fz] of [
      [-1.1, 0.58],
      [-1.1, -0.58],
      [0.6, 0.58],
    ]) {
      const post = createEngravedMesh(new THREE.CylinderGeometry(0.04, 0.04, 1.35, 8), 'sea', {
        partId: 'bench',
        toneBias: 0.08,
        addEdges: false,
      });
      post.position.set(fx, 0.12, fz);
      scene.add(post);
    }

    // Top crossbeam over harness
    const beam = createEngravedMesh(new THREE.BoxGeometry(2.1, 0.06, 0.08), 'sea', {
      partId: 'bench',
      toneBias: 0.12,
    });
    beam.position.set(-0.25, 0.82, 0);
    scene.add(beam);

    // Flat luminous canine silhouette (STRICTLY NO 3D animal mesh)
    const canineSil = createSilhouettePlane(CANINE_SILHOUETTE_PTS, 'sea', 'subject', '#8FE0DC');
    canineSil.position.set(-0.25, -0.5, 0);
    scene.add(canineSil);

    // Glass-style Salivary Tube + Fistula Collector + Rising Column
    const fistulaTube = createEngravedMesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.72, 12),
      'sea',
      { partId: 'saliva-tube', toneBias: 0.2 },
    );
    fistulaTube.position.set(0.74, -0.18, 0.14);
    fistulaTube.rotation.z = 0.32;
    scene.add(fistulaTube);

    // Mechanical Drop Counter / Kymograph beside stand
    const kymoBase = createEngravedMesh(new THREE.BoxGeometry(0.75, 0.25, 0.65), 'sea', {
      partId: 'drop-counter',
      toneBias: 0.02,
    });
    kymoBase.position.set(1.18, -0.38, 0.15);
    const kymoDrum = createEngravedMesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.52, 20),
      'sea',
      { partId: 'drop-counter', toneBias: 0.22, emissiveBoost: 0.14 },
    );
    kymoDrum.position.set(1.18, 0.02, 0.15);
    scene.add(kymoBase, kymoDrum);

    const dropBead = createEngravedMesh(new THREE.SphereGeometry(0.045, 10, 8), 'sea', {
      partId: 'drop-counter',
      toneBias: 0.34,
      emissiveBoost: 0.28,
      addEdges: false,
    });
    dropBead.position.set(0.92, 0.08, 0.14);
    scene.add(dropBead);

    // CS Metronome on table right
    const metroBody = createEngravedMesh(
      new THREE.CylinderGeometry(0.08, 0.22, 0.62, 4),
      'sea',
      { partId: 'metronome', toneBias: 0.12 },
    );
    metroBody.position.set(-1.32, -0.2, 0.42);
    metroBody.rotation.y = Math.PI / 4;
    const pendulumPivot = new THREE.Group();
    pendulumPivot.position.set(-1.32, -0.4, 0.56);
    const wand = createEngravedMesh(new THREE.BoxGeometry(0.03, 0.64, 0.025), 'sea', {
      partId: 'metronome',
      toneBias: 0.28,
      emissiveBoost: 0.22,
    });
    wand.position.set(0, 0.32, 0);
    pendulumPivot.add(wand);
    scene.add(metroBody, pendulumPivot);

    // US Food Powder Dish
    const dish = createEngravedMesh(new THREE.CylinderGeometry(0.24, 0.18, 0.14, 16), 'sea', {
      partId: 'food-dish',
      toneBias: 0.24,
      emissiveBoost: 0.18,
    });
    dish.position.set(0.84, -0.44, -0.35);
    scene.add(dish);
    tagPart(dish, 'food-dish');

    return {
      update: (dt, elapsed) => {
        const st = sceneStateRef.current;
        st.trialPulse = Math.max(0, st.trialPulse - dt * 1.4);

        const beatFreq = st.trialPulse > 0.05 ? 9.0 : 4.2;
        pendulumPivot.rotation.z = Math.sin(elapsed * beatFreq) * 0.42;

        kymoDrum.rotation.y += dt * (0.35 + (st.crStrength / 100) * 0.55);

        // Animated saliva drop proportional to CR strength
        const speed = 0.8 + (st.crStrength / 100) * 1.8;
        const dropPhase = (elapsed * speed) % 1;
        dropBead.position.y = 0.05 - dropPhase * 0.38;
        dropBead.scale.setScalar(st.crStrength > 12 ? 0.85 : 0.05);

        setCopperplateHighlight(dish, st.phase === 'acquisition' || st.trialPulse > 0.2);
      },
      onHoverPart: () => {},
      onClickPart: () => {},
    };
  }, []);

  const viewportParams = useMemo(
    () => ({ ...COPPERPLATE_DEFAULTS, bloomStrength: 0.34 }),
    [],
  );

  // Build SVG conditioning curve path across 20 trials
  const curveSvgPath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 20; i += 1) {
      let val = 0;
      if (phase === 'acquisition') val = (1 - Math.exp(-i * 0.18)) * 92;
      else if (phase === 'extinction') val = 78 * Math.exp(-i * 0.14);
      else val = i < 6 ? 12 : 44 * Math.exp(-(i - 6) * 0.08);
      const x = 18 + (i / 20) * 280;
      const y = 98 - (val / 100) * 80;
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [phase]);

  const currentMarkerX = 18 + (pairings / 20) * 280;
  const currentMarkerY = 98 - (crStrength / 100) * 80;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7">
        {webglAvailable ? (
          <div className="relative h-[400px] w-full overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] md:h-[440px]">
            <CopperplateViewport
              world="sea"
              params={viewportParams}
              cameraPosition={[3.6, 2.0, 4.1]}
              cameraTarget={[0.05, -0.05, 0]}
              renderTrigger={renderTrigger}
              ariaLabel="巴甫洛夫经典条件反射实验 3D 复原装置"
              testId="classic-exp-viewport"
              setupScene={setupScene}
              onFpsSample={setFps}
              onWebGLUnavailable={onWebGLUnavailable}
            />
            {fps !== null && (
              <span className="num absolute right-3 top-3 rounded-[var(--radius-tag)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/80 px-2.5 py-0.5 text-[14px] text-[var(--accent-gold-light)]">
                {fps} FPS
              </span>
            )}
          </div>
        ) : (
          <div
            data-testid="classic-exp-2d-fallback"
            className="flex min-h-[340px] flex-col justify-between rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6"
          >
            <div className="text-[14px] text-[var(--accent-gold-light)]">
              当前设备不支持 3D，已切换为 2D 实验仪示意图
            </div>
            <svg viewBox="0 0 360 180" className="mx-auto h-44 w-full max-w-[380px]">
              <rect x="48" y="130" width="260" height="10" fill="#10363D" stroke="#D9A441" />
              <line x1="90" y1="60" x2="90" y2="130" stroke="#E8C47A" strokeWidth="2" />
              <rect x="135" y="75" width="90" height="55" rx="6" fill="none" stroke="#8FE0DC" />
              <circle cx="275" cy="95" r="20" fill="#0B3D44" stroke="#E8C47A" />
              <text x="180" y="106" textAnchor="middle" fill="#F2DCA8" fontSize="12">
                CR 条件反应强度：{crStrength}%
              </text>
            </svg>
          </div>
        )}
      </div>

      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
          <div className="text-[14px] font-medium text-[var(--text-primary)]">
            切换条件反射实验阶段
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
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

          <div className="mt-4">
            <div className="mb-1 flex items-center justify-between text-[14px]">
              <label htmlFor="pavlov-pairings-slider" className="text-[var(--text-primary)]">
                CS（节拍器）与 US（食粉）配对/单呈试次数
              </label>
              <span className="num text-[var(--accent-gold-light)]">{pairings} 次</span>
            </div>
            <input
              id="pavlov-pairings-slider"
              data-testid="pavlov-pairings-slider"
              type="range"
              min={0}
              max={20}
              value={pairings}
              onChange={(e) => {
                setPairings(Number(e.target.value));
                setRenderTrigger((n) => n + 1);
              }}
              className="h-2 w-full cursor-pointer accent-[var(--accent-gold)]"
            />
          </div>

          <div className="mt-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                sceneStateRef.current.trialPulse = 1.0;
                setPairings((p) => (p < 20 ? p + 1 : 20));
                setTrialStep((t) => t + 1);
                setRenderTrigger((n) => n + 1);
              }}
              className="cursor-pointer rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-4 py-1.5 text-[14px] font-semibold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-gold-light)]"
            >
              呈现一次 CS 节拍器 (#{trialStep})
            </button>
            <span className="num text-[14px] text-[var(--accent-gold-light)]">
              条件唾液反应：{crStrength}%
            </span>
          </div>
        </div>

        {/* Conditioning Curve SVG */}
        <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 p-4">
          <div className="mb-1 text-[14px] text-[var(--accent-gold-light)]">
            条件反射曲线（示意图；单次精确滴数原表数值：待人工核对）
          </div>
          <svg viewBox="0 0 315 112" className="h-28 w-full">
            <line x1="18" y1="98" x2="298" y2="98" stroke="#E8C47A" strokeOpacity="0.3" />
            <line x1="18" y1="14" x2="18" y2="98" stroke="#E8C47A" strokeOpacity="0.3" />
            <path d={curveSvgPath} fill="none" stroke="#D9A441" strokeWidth="2.2" />
            <circle cx={currentMarkerX} cy={currentMarkerY} r="4.5" fill="#F2DCA8" />
          </svg>
        </div>
      </div>
    </div>
  );
}
