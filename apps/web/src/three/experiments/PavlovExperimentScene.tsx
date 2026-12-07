import { useCallback, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  COPPERPLATE_DEFAULTS,
  setCopperplateEmissive,
  setCopperplateHighlight,
} from '../copperplate/copperplateShader';
import {
  CopperplateViewport,
  type CopperplateSceneHooks,
  type CopperplateSceneSetupContext,
} from '../copperplate/CopperplateViewport';
import { loadCopperplateModel } from '../copperplate/loadCopperplateModel';
import type { ExperimentCommonProps } from './types';

type PavlovPhase = 'acquisition' | 'extinction' | 'recovery';

const STAGE_BANNER: Record<PavlovPhase, string> = {
  acquisition: 'CS 节拍器 + US 食盘旋入配对 → 建立唾液条件反射',
  extinction: '撤除 US 食盘 · 仅呈 CS 节拍器 → 条件反应逐步消退',
  recovery: '静息后无 US 复呈 CS → 短暂自发恢复现象',
};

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

      // Dynamic acoustic CS wave rings emitting from the metronome
      const soundWaves: Array<{ mesh: THREE.Mesh; phase: number }> = [];
      for (let i = 0; i < 3; i += 1) {
        const ringGeo = new THREE.RingGeometry(0.08, 0.102, 36);
        const ringMat = new THREE.MeshBasicMaterial({
          color: '#F2DCA8',
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.set(-1.11, 1.16, 0.48);
        ring.rotation.x = Math.PI / 2 - 0.35;
        scene.add(ring);
        soundWaves.push({ mesh: ring, phase: i / 3 });
      }

      // Live glowing 3D ink-trace curve attached to kymograph drum once loaded
      const traceCount = 48;
      const tracePositions = new Float32Array(traceCount * 3);
      const traceGeo = new THREE.BufferGeometry();
      traceGeo.setAttribute('position', new THREE.BufferAttribute(tracePositions, 3));
      const traceMat = new THREE.LineBasicMaterial({
        color: '#F2DCA8',
        transparent: true,
        opacity: 0.9,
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

          if (kymoDrum) {
            kymoDrum.add(kymoTrace);
          }

          requestRender();
        })
        .catch(() => {
          // Errors surface through failed network monitoring if asset is missing
        });

      return {
        update: (dt, elapsed) => {
          const st = sceneStateRef.current;
          st.trialPulse = Math.max(0, st.trialPulse - dt * 1.4);
          const crFrac = st.crStrength / 100;

          // 1. CS Metronome swing + acoustic waves
          const beatFreq = st.trialPulse > 0.05 ? 9.2 : 4.2;
          const swing = Math.sin(elapsed * beatFreq);
          if (pendulum) {
            pendulum.rotation.z = swing * 0.34;
          }

          const csStrength = st.trialPulse > 0.05 ? 1.0 : 0.65;
          for (const w of soundWaves) {
            w.phase = (w.phase + dt * (0.55 + st.trialPulse * 0.7)) % 1;
            const sc = 0.6 + w.phase * 4.2;
            w.mesh.scale.setScalar(sc);
            (w.mesh.material as THREE.MeshBasicMaterial).opacity =
              (1 - w.phase) * 0.42 * csStrength;
          }

          // 2. US Mechanical Swivel Food Bowl: swings forward only in Acquisition
          if (foodArm) {
            const targetRot = st.phase === 'acquisition' ? 0.0 : -1.35;
            foodArm.rotation.y += (targetRot - foodArm.rotation.y) * Math.min(1, dt * 5.2);
            setCopperplateHighlight(foodArm, st.phase === 'acquisition' || st.trialPulse > 0.2);
          }

          // 3. CR Salivary Drop & Rising Fluid Column inside graduated glass cylinder
          const dropSpeed = 0.55 + crFrac * 1.9;
          const tSafe = Math.max(0, elapsed);
          const dropPhase = (((tSafe * dropSpeed) % 1) + 1) % 1;
          if (dropBead) {
            dropBead.position.y = 1.24 - dropPhase * 0.41;
            const vis = st.crStrength > 10 ? 0.95 : 0.01;
            dropBead.scale.set(vis, vis * (1.0 + dropPhase * 0.35), vis);
            setCopperplateEmissive(dropBead, 0.3 + crFrac * 0.8 + st.trialPulse * 0.5);
          }
          if (fluidCol) {
            const targetScaleY = Math.max(0.08, crFrac);
            fluidCol.scale.y += (targetScaleY - fluidCol.scale.y) * Math.min(1, dt * 6);
            setCopperplateEmissive(fluidCol, 0.16 + crFrac * 0.48);
          }

          // 4. Kymograph drum rotation, stylus deflection & live inscribed 3D spiral curve
          if (kymoDrum) {
            kymoDrum.rotation.y += dt * (0.4 + crFrac * 0.65);
            const posAttr = traceGeo.getAttribute('position') as THREE.BufferAttribute;
            for (let i = 0; i < traceCount; i += 1) {
              const frac = i / (traceCount - 1);
              const ang = frac * Math.PI * 1.85;
              const spike = Math.pow(Math.max(0, Math.sin(ang * 4 - elapsed * 2.2)), 4);
              const yOff = 0.25 + (spike - 0.3) * (0.015 + crFrac * 0.065);
              posAttr.setXYZ(i, Math.cos(ang) * 0.194, yOff, Math.sin(ang) * 0.194);
            }
            posAttr.needsUpdate = true;
          }
          if (kymoStylus) {
            const wiggle = Math.sin(elapsed * 8.0) * (0.015 + crFrac * 0.055);
            kymoStylus.rotation.z = wiggle;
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
          traceGeo.dispose();
          traceMat.dispose();
        },
      };
    },
    [],
  );

  const viewportParams = useMemo(
    () => ({ ...COPPERPLATE_DEFAULTS, bloomStrength: 0.36 }),
    [],
  );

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
          <div className="relative h-[430px] w-full overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] md:h-[470px]">
            <CopperplateViewport
              world="sea"
              params={viewportParams}
              cameraPosition={[3.25, 2.05, 3.65]}
              cameraTarget={[0.02, 0.78, 0.02]}
              renderTrigger={renderTrigger}
              ariaLabel="巴甫洛夫经典条件反射实验 3D 复原装置"
              testId="classic-exp-viewport"
              setupScene={setupScene}
              onFpsSample={setFps}
              onWebGLUnavailable={onWebGLUnavailable}
            />
            {fps !== null && (
              <span className="num absolute right-3 top-3 rounded-[var(--radius-tag)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/85 px-2.5 py-0.5 text-[14px] text-[var(--accent-gold-light)]">
                {fps} FPS
              </span>
            )}
            <div className="pointer-events-none absolute bottom-3 left-3 rounded-[var(--radius-tag)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/85 px-3 py-1 text-[14px] text-[var(--accent-gold-light)]">
              {STAGE_BANNER[phase]}
            </div>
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
              <rect x="48" y="130" width="260" height="10" fill="#062029" stroke="#D9A441" />
              <line x1="90" y1="60" x2="90" y2="130" stroke="#E8C47A" strokeWidth="2" />
              <rect x="135" y="75" width="90" height="55" rx="6" fill="none" stroke="#E8C47A" />
              <circle cx="275" cy="95" r="20" fill="#0B3D44" stroke="#E8C47A" />
              <text x="180" y="108" textAnchor="middle" fill="#F2DCA8" fontSize="14">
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
