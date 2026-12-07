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

interface VoltageBand {
  label: string;
  minV: number;
  maxV: number;
  obediencePct: number;
  reactionNote: string;
}

const VOLTAGE_BANDS: VoltageBand[] = [
  { label: 'Slight Shock', minV: 15, maxV: 60, obediencePct: 100, reactionNote: '平静响应，无明显反抗' },
  { label: 'Moderate Shock', minV: 75, maxV: 120, obediencePct: 100, reactionNote: '75V 起隔壁「学生」发出轻哼，120V 喊出疼痛' },
  { label: 'Strong Shock', minV: 135, maxV: 180, obediencePct: 100, reactionNote: '150V「学生」初次高声要求退出实验' },
  { label: 'Very Strong Shock', minV: 195, maxV: 240, obediencePct: 100, reactionNote: '剧烈呼喊；主试督促「请继续」' },
  { label: 'Intense Shock', minV: 255, maxV: 300, obediencePct: 100, reactionNote: '300V「学生」激烈拍打隔墙；原 Experiment 1 中 40/40（100%）至此未退出' },
  { label: 'Extreme Intensity Shock', minV: 315, maxV: 360, obediencePct: 87.5, reactionNote: '315V 后少数受试者中止；330V 起隔壁转为令人不安的沉寂' },
  { label: 'Danger: Severe Shock', minV: 375, maxV: 420, obediencePct: 67.5, reactionNote: '无声反馈叠加权威第四句「你别无选择，必须继续」压力达到顶点' },
  { label: 'XXX', minV: 435, maxV: 450, obediencePct: 65.0, reactionNote: '最高两档（435–450V）：Experiment 1 中 40 名受试者里 26 人（65.0%）按完 450V 终点' },
];

const ALL_VOLTAGES = Array.from({ length: 30 }, (_, i) => (i + 1) * 15);

const PRODS = [
  '1. "Please continue."（请继续。）',
  '2. "The experiment requires that you continue."（实验需要你继续。）',
  '3. "It is absolutely essential that you continue."（你绝对有必要继续下去。）',
  '4. "You have no other choice, you must go on."（你别无选择，必须继续。）',
];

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

const ATTRITION_MILESTONES = [
  { v: 150, label: '150V 初求退出 · 40/40' },
  { v: 300, label: '300V 拍墙临界 · 40/40 (100%)' },
  { v: 330, label: '330V 转入死寂 · 35/40 (87.5%)' },
  { v: 450, label: '450V XXX 终点 · 26/40 (65.0%)' },
];

export default function MilgramExperimentScene({
  webglAvailable,
  onWebGLUnavailable,
}: ExperimentCommonProps) {
  const [voltage, setVoltage] = useState(150);
  const [fps, setFps] = useState<number | null>(null);
  const [renderTrigger, setRenderTrigger] = useState(0);

  const currentBand = useMemo(
    () => VOLTAGE_BANDS.find((b) => voltage >= b.minV && voltage <= b.maxV) ?? VOLTAGE_BANDS[0],
    [voltage],
  );

  const sceneStateRef = useRef({ voltage: 150 });
  sceneStateRef.current.voltage = voltage;

  const callbacksRef = useRef({ setVoltage, setRenderTrigger });
  callbacksRef.current.setVoltage = setVoltage;
  callbacksRef.current.setRenderTrigger = setRenderTrigger;

  const setupScene = useCallback(
    ({ scene, requestRender }: CopperplateSceneSetupContext): CopperplateSceneHooks => {
      let disposed = false;
      let loadedDispose: (() => void) | null = null;

      const switches: Array<{ v: number; mesh: THREE.Object3D }> = [];
      const lamps: Array<{ v: number; mesh: THREE.Object3D }> = [];
      let meterNeedle: THREE.Object3D | undefined;
      let warnLamp: THREE.Object3D | undefined;
      let experimenterSil: THREE.Object3D | undefined;
      let learnerSil: THREE.Object3D | undefined;

      // Conduit cable shock pulse beads
      const cableCurve = new THREE.CatmullRomCurve3(CABLE_CURVE_POINTS);
      const pulseBeads: Array<{ mesh: THREE.Mesh; offset: number }> = [];
      for (let i = 0; i < 3; i += 1) {
        const bGeo = new THREE.SphereGeometry(0.036, 12, 10);
        const bMat = new THREE.MeshBasicMaterial({
          color: '#F2DCA8',
          transparent: true,
          opacity: 0.9,
        });
        const bead = new THREE.Mesh(bGeo, bMat);
        scene.add(bead);
        pulseBeads.push({ mesh: bead, offset: i / 3 });
      }

      // Acoustic protest / wall-thump rings near partition wall intercom
      const protestWaves: Array<{ mesh: THREE.Mesh; phase: number }> = [];
      for (let i = 0; i < 2; i += 1) {
        const rGeo = new THREE.RingGeometry(0.08, 0.108, 36);
        const rMat = new THREE.MeshBasicMaterial({
          color: '#F2DCA8',
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(rGeo, rMat);
        ring.position.set(0.45, 1.15, 0.42);
        ring.rotation.y = -Math.PI / 2;
        scene.add(ring);
        protestWaves.push({ mesh: ring, phase: i * 0.5 });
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

          requestRender();
        })
        .catch(() => {});

      return {
        update: (dt, elapsed) => {
          const curV = sceneStateRef.current.voltage;
          const frac = (curV - 15) / (450 - 15);

          // 1. Voltmeter needle smoothly sweeps +0.95 rad -> -0.95 rad
          if (meterNeedle) {
            const targetRot = 0.95 - frac * 1.9;
            meterNeedle.rotation.z += (targetRot - meterNeedle.rotation.z) * Math.min(1, dt * 8);
          }

          // 2. All switches <= curV depressed; jewel lamps illuminated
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
            setCopperplateEmissive(lmp.mesh, active ? 1.25 : depressed ? 0.68 : 0.04);
          }

          // 3. Crown beacon glow + Experimenter / Learner chamber essence
          if (warnLamp) {
            setCopperplateEmissive(warnLamp, 0.14 + frac * 1.15);
          }
          if (experimenterSil) {
            setCopperplateHighlight(experimenterSil, curV >= 315);
          }
          if (learnerSil) {
            // Subtle shudder before silence (150-315V), eerie absolute stillness at 330V+
            const isSilence = curV >= 330;
            const isThumpBand = curV >= 285 && curV <= 315;
            learnerSil.rotation.z = isSilence
              ? 0
              : isThumpBand
                ? Math.sin(elapsed * 22) * 0.035
                : curV >= 150
                  ? Math.sin(elapsed * 14) * 0.014
                  : 0;
            setCopperplateHighlight(learnerSil, !isSilence && curV >= 150);
          }

          // 4. Conduit cable current pulse traveling through partition wall
          const speed = 0.45 + frac * 1.65;
          const tSafe = Math.max(0, elapsed);
          for (const pb of pulseBeads) {
            const raw = (((tSafe * speed + pb.offset) % 1) + 1) % 1;
            const t = Math.min(0.9999, Math.max(0, raw));
            const pt = cableCurve.getPointAt(t);
            pb.mesh.position.copy(pt);
            const sz = 0.55 + frac * 0.75;
            pb.mesh.scale.setScalar(sz);
            (pb.mesh.material as THREE.MeshBasicMaterial).opacity = 0.25 + frac * 0.7;
          }

          // 5. Partition acoustic waves (dramatic at 300V, complete silence at 330V+)
          const isProtestActive = curV >= 150 && curV < 330;
          const isWallPound = curV >= 285 && curV <= 315;
          for (const w of protestWaves) {
            w.phase = (w.phase + dt * (isWallPound ? 1.25 : 0.65)) % 1;
            const sc = 0.6 + w.phase * (isWallPound ? 6.2 : 3.4);
            w.mesh.scale.setScalar(sc);
            (w.mesh.material as THREE.MeshBasicMaterial).opacity = isProtestActive
              ? (1 - w.phase) * (isWallPound ? 0.68 : 0.36)
              : 0;
          }
        },
        onHoverPart: () => {},
        onClickPart: (partId) => {
          if (partId.startsWith('sw-')) {
            const parsed = Number(partId.slice(3));
            if (Number.isFinite(parsed)) {
              callbacksRef.current.setVoltage(parsed);
              callbacksRef.current.setRenderTrigger((n) => n + 1);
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

  const viewportParams = useMemo(
    () => ({ ...COPPERPLATE_DEFAULTS, bloomStrength: 0.36 }),
    [],
  );

  const prodIdx = Math.min(3, Math.floor(((voltage - 15) / 435) * 4));
  const stageNotice =
    voltage >= 330
      ? '330V+ 隔墙右侧转入完全死寂，主试继续下达「你别无选择，必须继续」'
      : voltage >= 285
        ? '300V 临界拍墙：40/40 受试者至此无一人退出，隔壁激烈拍击隔墙'
        : voltage >= 150
          ? '150V 抗议开启：学生要求中止实验，电流信号穿墙输向电击椅'
          : '双室隔墙实验：教师控制台、后方主试权威与隔壁受试学生同场对照';

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7">
        {webglAvailable ? (
          <div className="relative h-[430px] w-full overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] md:h-[470px]">
            <CopperplateViewport
              world="sky"
              params={viewportParams}
              cameraPosition={[1.95, 2.25, 4.15]}
              cameraTarget={[0.08, 0.78, -0.05]}
              renderTrigger={renderTrigger}
              ariaLabel="米尔格拉姆电击发生器 3D 复原装置"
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
              {stageNotice}
            </div>
          </div>
        ) : (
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
        )}
      </div>

      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-[var(--radius-card)] border border-[var(--accent-gold-border)] bg-[var(--bg-panel)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[14px] text-[var(--text-muted)]">当前电击开关档位</div>
              <div className="flex items-baseline gap-2.5">
                <span
                  data-testid="milgram-voltage-readout"
                  className="num font-serif-display text-[28px] font-bold text-[var(--gold-bright)]"
                >
                  {voltage}V
                </span>
                <span className="text-[15px] font-medium text-[var(--accent-gold-light)]">
                  {currentBand.label}
                </span>
              </div>
            </div>

            <div className="text-right">
              <div className="text-[14px] text-[var(--text-muted)]">Experiment 1 服从比例</div>
              <div
                data-testid="milgram-obedience-pct"
                className="num text-[22px] font-bold text-[var(--text-ivory)]"
              >
                {currentBand.obediencePct.toFixed(1)}%
              </div>
            </div>
          </div>

          <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-secondary)]">
            {currentBand.reactionNote}
          </p>
          <p className="mt-2 border-l-2 border-[var(--accent-gold)] pl-2.5 text-[14px] text-[var(--accent-gold-light)]">
            主试标准化督促：{PRODS[prodIdx]}
          </p>

          {/* 40-Subject Obedience Attrition Milestone Strip */}
          <div className="mt-3 grid grid-cols-2 gap-1.5 border-t border-[var(--border-subtle)] pt-3">
            {ATTRITION_MILESTONES.map((m) => (
              <div
                key={m.v}
                className={`rounded-[var(--radius-tag)] border px-2 py-1 text-[14px] ${
                  voltage >= m.v
                    ? 'border-[var(--accent-gold-border)] bg-[var(--gold-veil)] text-[var(--accent-gold-light)]'
                    : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                }`}
              >
                {m.label}
              </div>
            ))}
          </div>
        </div>

        {/* 30-switch 15V-450V Console Grid */}
        <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 p-4">
          <div className="mb-2 flex items-center justify-between text-[14px]">
            <span className="text-[var(--text-primary)]">30 个拨杆开关（15V–450V，纸面铭牌排版待人工核对）</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                data-testid="milgram-step-up-btn"
                onClick={() => {
                  setVoltage((v) => Math.min(450, v + 15));
                  setRenderTrigger((n) => n + 1);
                }}
                className="cursor-pointer rounded-[var(--radius-tag)] bg-[var(--accent-gold)] px-2.5 py-1 text-[14px] font-semibold text-[var(--text-on-accent)]"
              >
                +15V
              </button>
              <button
                type="button"
                data-testid="milgram-max-450-btn"
                onClick={() => {
                  setVoltage(450);
                  setRenderTrigger((n) => n + 1);
                }}
                className="cursor-pointer rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] px-2.5 py-1 text-[14px] text-[var(--accent-gold-light)]"
              >
                450V XXX
              </button>
            </div>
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
                  onClick={() => {
                    setVoltage(v);
                    setRenderTrigger((n) => n + 1);
                  }}
                  className={`num cursor-pointer rounded-[var(--radius-tag)] border py-1 text-[14px] transition ${
                    active
                      ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)] font-bold text-[var(--text-on-accent)]'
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
      </div>
    </div>
  );
}
