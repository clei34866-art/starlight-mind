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

interface VoltageBand {
  label: string;
  minV: number;
  maxV: number;
  obediencePct: number;
  reactionNote: string;
}

// Per docs/sources-3d.md: 30 switches from 15V to 450V in 15V increments, 8 groups
// Paper nameplate typesetting details are marked 待人工核对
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

const LEARNER_SILHOUETTE: Array<[number, number]> = [
  [-0.18, 0],
  [0.18, 0],
  [0.2, 0.5],
  [0.12, 0.72],
  [0.1, 0.94],
  [0, 1.04],
  [-0.1, 0.94],
  [-0.12, 0.72],
  [-0.2, 0.5],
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

  const setupScene = useCallback(({ scene }: CopperplateSceneSetupContext): CopperplateSceneHooks => {
    // Console Cabinet Desk
    const consoleBase = createEngravedMesh(new THREE.BoxGeometry(3.5, 0.52, 1.35), 'sky', {
      partId: 'console',
      toneBias: -0.05,
    });
    consoleBase.position.set(0, -0.45, 0.2);
    scene.add(consoleBase);

    const panelSloped = createEngravedMesh(new THREE.BoxGeometry(3.4, 0.72, 0.14), 'sky', {
      partId: 'console',
      toneBias: 0.06,
    });
    panelSloped.position.set(0, 0.08, -0.08);
    panelSloped.rotation.x = -0.38;
    scene.add(panelSloped);

    // 30 Toggle Switches arranged in 2 staggered rows (15V–450V)
    const switchMeshes: Array<{ v: number; mesh: THREE.Mesh }> = [];
    for (let i = 0; i < 30; i += 1) {
      const v = (i + 1) * 15;
      const row = i < 15 ? 0 : 1;
      const col = i % 15;
      const sw = createEngravedMesh(new THREE.BoxGeometry(0.11, 0.16, 0.12), 'sky', {
        partId: `sw-${v}`,
        toneBias: 0.2,
      });
      sw.position.set(-1.4 + col * 0.2, row === 0 ? 0.16 : -0.04, row === 0 ? -0.04 : 0.05);
      sw.rotation.x = -0.38;
      scene.add(sw);
      switchMeshes.push({ v, mesh: sw });
    }

    // Analog Voltmeter Dial & Sweeping Needle
    const meterDial = createEngravedMesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.06, 20),
      'sky',
      { partId: 'voltmeter', toneBias: 0.15 },
    );
    meterDial.rotation.x = Math.PI / 2 - 0.38;
    meterDial.position.set(-0.85, 0.56, -0.25);
    scene.add(meterDial);

    const needlePivot = new THREE.Group();
    needlePivot.position.set(-0.85, 0.56, -0.2);
    needlePivot.rotation.x = -0.38;
    const needle = createEngravedMesh(new THREE.BoxGeometry(0.024, 0.22, 0.025), 'sky', {
      partId: 'voltmeter',
      toneBias: 0.32,
      emissiveBoost: 0.26,
      addEdges: false,
    });
    needle.position.set(0, 0.09, 0);
    needlePivot.add(needle);
    scene.add(needlePivot);

    // Overhead Shock Signal Lamp
    const warnLamp = createEngravedMesh(new THREE.SphereGeometry(0.14, 16, 12), 'sky', {
      partId: 'lamp',
      toneBias: 0.26,
      emissiveBoost: 0.18,
    });
    warnLamp.position.set(0.95, 0.56, -0.22);
    scene.add(warnLamp);

    // Partition Wall & Flat Learner Silhouette behind partition (NO 3D human)
    const partition = createEngravedMesh(new THREE.BoxGeometry(2.8, 1.75, 0.08), 'sky', {
      partId: 'partition',
      toneBias: -0.14,
    });
    partition.position.set(0, 0.18, -1.25);
    scene.add(partition);

    const learnerSil = createSilhouettePlane(LEARNER_SILHOUETTE, 'sky', 'learner', '#E8C47A');
    learnerSil.position.set(0.35, -0.62, -1.78);
    scene.add(learnerSil);
    tagPart(learnerSil, 'learner');

    return {
      update: (dt) => {
        const curV = sceneStateRef.current.voltage;
        const frac = (curV - 15) / (450 - 15);
        // Sweep voltmeter needle +1.05 rad (left) to -1.05 rad (right)
        const targetRot = 1.05 - frac * 2.1;
        needlePivot.rotation.z += (targetRot - needlePivot.rotation.z) * Math.min(1, dt * 8);

        for (const sw of switchMeshes) {
          const active = sw.v === curV;
          const depressed = sw.v <= curV;
          setCopperplateHighlight(sw.mesh, active);
          sw.mesh.rotation.x = depressed ? -0.95 : -0.2;
        }

        const lMat = warnLamp.material as THREE.ShaderMaterial;
        if (lMat.uniforms?.uEmissiveBoost) {
          lMat.uniforms.uEmissiveBoost.value = 0.08 + frac * 0.28;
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
    };
  }, []);

  const viewportParams = useMemo(
    () => ({ ...COPPERPLATE_DEFAULTS, bloomStrength: 0.34 }),
    [],
  );

  const prodIdx = Math.min(3, Math.floor(((voltage - 15) / 435) * 4));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7">
        {webglAvailable ? (
          <div className="relative h-[400px] w-full overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] md:h-[440px]">
            <CopperplateViewport
              world="sky"
              params={viewportParams}
              cameraPosition={[2.6, 2.2, 3.8]}
              cameraTarget={[0, 0.05, -0.3]}
              renderTrigger={renderTrigger}
              ariaLabel="米尔格拉姆电击发生器 3D 复原装置"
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
