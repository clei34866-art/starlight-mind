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

type LightingMode = 'low' | 'baseline' | 'high' | 'placebo';
type InterpretationMode = 'textbook' | 'reanalysis';

const LIGHTING_PRESETS: Record<
  LightingMode,
  { label: string; intensity: number; textbookOut: number; reanalysisNote: string }
> = {
  low: {
    label: '低照度 3 fc',
    intensity: 0.25,
    textbookOut: 82,
    reanalysisNote: '周日改换照度、周一工作日自然回升效应使传统记录看起来也在增产。',
  },
  baseline: {
    label: '基线 10 fc',
    intensity: 0.55,
    textbookOut: 78,
    reanalysisNote: '计件反馈机制（Parsons, 1974）与小团体自主休憩节律已开始发挥实质作用。',
  },
  high: {
    label: '高照度 24 fc',
    intensity: 0.95,
    textbookOut: 88,
    reanalysisNote: '原始档案计量重检验（Levitt & List, 2011）未能发现照度提升导致即时统计显著增产。',
  },
  placebo: {
    label: '假意换同瓦数灯',
    intensity: 0.55,
    textbookOut: 85,
    reanalysisNote: '传统故事常引“假换灯泡仍增产”；现代再分析提示周日停工差与长期监督混淆了该叙事。',
  },
};

const WORKER_SILHOUETTE: Array<[number, number]> = [
  [-0.14, 0],
  [0.14, 0],
  [0.15, 0.45],
  [0.1, 0.68],
  [0.08, 0.88],
  [0, 0.95],
  [-0.08, 0.88],
  [-0.1, 0.68],
  [-0.15, 0.45],
];

export default function HawthorneExperimentScene({
  webglAvailable,
  onWebGLUnavailable,
}: ExperimentCommonProps) {
  const [lighting, setLighting] = useState<LightingMode>('high');
  const [interp, setInterp] = useState<InterpretationMode>('reanalysis');
  const [fps, setFps] = useState<number | null>(null);
  const [renderTrigger, setRenderTrigger] = useState(0);

  const preset = LIGHTING_PRESETS[lighting];
  const sceneStateRef = useRef({ lighting: 'high' as LightingMode, intensity: 0.95 });
  sceneStateRef.current.lighting = lighting;
  sceneStateRef.current.intensity = preset.intensity;

  const setupScene = useCallback(({ scene }: CopperplateSceneSetupContext): CopperplateSceneHooks => {
    // Relay Assembly Workbench
    const bench = createEngravedMesh(new THREE.BoxGeometry(3.6, 0.14, 1.35), 'sea', {
      partId: 'workbench',
      toneBias: 0.02,
    });
    bench.position.set(0, -0.36, 0.1);
    scene.add(bench);

    // 4 Relay Assembly Jigs + Trays along workbench
    for (let i = 0; i < 4; i += 1) {
      const jig = createEngravedMesh(new THREE.BoxGeometry(0.42, 0.18, 0.36), 'sea', {
        partId: 'relay-jigs',
        toneBias: 0.16,
      });
      jig.position.set(-1.15 + i * 0.76, -0.2, 0.12);
      scene.add(jig);
    }

    // Overhead Industrial Lamps + Variable Glow Cones
    const lamps: THREE.Mesh[] = [];
    const cones: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i += 1) {
      const lx = -1.1 + i * 1.1;
      const shade = createEngravedMesh(
        new THREE.ConeGeometry(0.28, 0.24, 16, 1, true),
        'sea',
        { partId: 'lamps', toneBias: 0.2, side: THREE.DoubleSide },
      );
      shade.position.set(lx, 1.15, 0.08);
      scene.add(shade);
      lamps.push(shade);

      const coneMat = new THREE.MeshBasicMaterial({
        color: '#E8C47A',
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.45, 16, 1, true), coneMat);
      cone.position.set(lx, 0.35, 0.08);
      scene.add(cone);
      cones.push(cone);
      tagPart(shade, 'lamps');
    }

    // 2 Flat Worker Silhouettes + 1 Observer Silhouette (STRICTLY NO 3D humans)
    for (const wx of [-0.65, 0.55]) {
      const worker = createSilhouettePlane(WORKER_SILHOUETTE, 'sea', 'workers', '#8FE0DC');
      worker.position.set(wx, -0.35, -0.58);
      scene.add(worker);
    }
    const observerDesk = createEngravedMesh(new THREE.BoxGeometry(0.7, 0.55, 0.48), 'sea', {
      partId: 'observer',
      toneBias: -0.08,
    });
    observerDesk.position.set(1.58, -0.52, -0.82);
    const observer = createSilhouettePlane(WORKER_SILHOUETTE, 'sea', 'observer', '#E8C47A');
    observer.position.set(1.58, -0.24, -1.12);
    scene.add(observerDesk, observer);

    return {
      update: () => {
        const lvl = sceneStateRef.current.intensity;
        cones.forEach((cone) => {
          const m = cone.material as THREE.MeshBasicMaterial;
          m.opacity = 0.05 + lvl * 0.14;
        });
        lamps.forEach((lamp) => {
          setCopperplateHighlight(lamp, lvl > 0.75);
        });
      },
      onHoverPart: () => {},
      onClickPart: () => {},
    };
  }, []);

  const viewportParams = useMemo(
    () => ({ ...COPPERPLATE_DEFAULTS, bloomStrength: 0.34 }),
    [],
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7">
        {webglAvailable ? (
          <div className="relative h-[400px] w-full overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] md:h-[440px]">
            <CopperplateViewport
              world="sea"
              params={viewportParams}
              cameraPosition={[3.2, 2.3, 4.1]}
              cameraTarget={[0.1, 0.05, -0.15]}
              renderTrigger={renderTrigger}
              ariaLabel="霍桑工厂继电器装配室 3D 复原场景"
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
              当前设备不支持 3D，已切换为 2D 继电器装配室照度对比视图
            </div>
            <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 text-center">
              <div className="text-[18px] text-[var(--text-ivory)]">{preset.label}</div>
              <div className="mt-2 text-[14px] text-[var(--text-secondary)]">
                传统记录相对产量指数：{preset.textbookOut}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
          <div className="text-[14px] font-medium text-[var(--text-primary)]">
            切换照明实验条件（继电器装配室）
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(Object.keys(LIGHTING_PRESETS) as LightingMode[]).map((k) => (
              <button
                key={k}
                type="button"
                data-testid={`hawthorne-light-${k}`}
                onClick={() => {
                  setLighting(k);
                  setRenderTrigger((n) => n + 1);
                }}
                className={`cursor-pointer rounded-[var(--radius-control)] border px-2.5 py-2 text-left text-[14px] transition ${
                  lighting === k
                    ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--accent-gold-light)]'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {LIGHTING_PRESETS[k].label}
              </button>
            ))}
          </div>
        </div>

        {/* Contrast Toggle: Textbook Narrative vs Levitt & List (2011) & Parsons (1974) */}
        <div className="rounded-[var(--radius-card)] border border-[var(--accent-gold-border)] bg-[var(--bg-canvas)]/90 p-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="hawthorne-interp-textbook"
              onClick={() => setInterp('textbook')}
              className={`cursor-pointer rounded-[var(--radius-tag)] border px-3 py-1 text-[14px] transition ${
                interp === 'textbook'
                  ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--accent-gold-light)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              传统教科书叙事 (1939)
            </button>
            <button
              type="button"
              data-testid="hawthorne-interp-reanalysis"
              onClick={() => setInterp('reanalysis')}
              className={`cursor-pointer rounded-[var(--radius-tag)] border px-3 py-1 text-[14px] transition ${
                interp === 'reanalysis'
                  ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--accent-gold-light)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              后续计量与行为质疑 (1974 / 2011)
            </button>
          </div>

          <p
            data-testid="hawthorne-analysis-text"
            className="mt-3 text-[14px] leading-relaxed text-[var(--text-secondary)]"
          >
            {interp === 'textbook'
              ? `【传统结论（Mayo / Roethlisberger & Dickson, 1939）】不论提高、降低照度或假意更换同瓦数灯泡，工人因察觉自己处于重点观察与照顾之中，相对产量指数维持高位（${preset.textbookOut} 基准点）。`
              : `【学术再检验（Levitt & List, 2011; Parsons, 1974）】重新检索原始周报后发现：许多灯泡更换正好在周日执行，工人周一恢复工作天然高于周末前，季节日照与计件绩效反馈混杂严重；${preset.reanalysisNote}`}
          </p>

          <svg viewBox="0 0 300 84" className="mt-3 h-20 w-full">
            <line x1="20" y1="68" x2="280" y2="68" stroke="#E8C47A" strokeOpacity="0.3" />
            {interp === 'textbook' ? (
              <path
                d="M 24 44 L 88 38 L 152 34 L 216 30 L 272 28"
                fill="none"
                stroke="#D9A441"
                strokeWidth="2.4"
              />
            ) : (
              <>
                <path
                  d="M 24 48 L 62 32 L 88 46 L 126 30 L 152 45 L 194 28 L 236 44 L 272 29"
                  fill="none"
                  stroke="#8FE0DC"
                  strokeWidth="2"
                />
                <text x="150" y="18" textAnchor="middle" fill="#8FE0DC" fontSize="10">
                  周期波动：周日换灯 / 周一复工自然周期混杂
                </text>
              </>
            )}
          </svg>
        </div>
      </div>
    </div>
  );
}
