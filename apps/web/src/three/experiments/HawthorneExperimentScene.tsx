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

const WORKER_XS = [-1.14, -0.69, -0.24, 0.21, 0.66];
const LAMP_XS = [-0.94, -0.24, 0.46];

export default function HawthorneExperimentScene({
  webglAvailable,
  onWebGLUnavailable,
}: ExperimentCommonProps) {
  const [lighting, setLighting] = useState<LightingMode>('high');
  const [interp, setInterp] = useState<InterpretationMode>('reanalysis');
  const [fps, setFps] = useState<number | null>(null);
  const [renderTrigger, setRenderTrigger] = useState(0);

  const preset = LIGHTING_PRESETS[lighting];
  const sceneStateRef = useRef({
    lighting: 'high' as LightingMode,
    intensity: 0.95,
    interp: 'reanalysis' as InterpretationMode,
  });
  sceneStateRef.current.lighting = lighting;
  sceneStateRef.current.intensity = preset.intensity;
  sceneStateRef.current.interp = interp;

  const setupScene = useCallback(
    ({ scene, requestRender }: CopperplateSceneSetupContext): CopperplateSceneHooks => {
      let disposed = false;
      let loadedDispose: (() => void) | null = null;

      const bulbs: THREE.Object3D[] = [];
      const chuteTicks: THREE.Object3D[] = [];
      const tallyBars: THREE.Object3D[] = [];
      let sundayBadge: THREE.Object3D | undefined;
      let observerSil: THREE.Object3D | undefined;

      // Volumetric golden light cones suspended under the 3 factory pendant lamps
      const lightCones: THREE.Mesh[] = [];
      for (const lx of LAMP_XS) {
        const coneGeo = new THREE.ConeGeometry(0.62, 1.02, 24, 1, true);
        const coneMat = new THREE.MeshBasicMaterial({
          color: '#E8C47A',
          transparent: true,
          opacity: 0.14,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const cone = new THREE.Mesh(coneGeo, coneMat);
        // Lamp shade rim at y = 1.44, z = +0.14 (Blender y = -0.14)
        cone.position.set(lx, 0.96, 0.14);
        scene.add(cone);
        lightCones.push(cone);
      }

      // Observer Sight-Line Rays radiating from elevated right desk to the 5 assemblers (Textbook view)
      const sightLines: THREE.Line[] = [];
      const obsOrigin = new THREE.Vector3(1.42, 1.32, -0.12);
      for (const wx of WORKER_XS) {
        const lGeo = new THREE.BufferGeometry().setFromPoints([
          obsOrigin,
          new THREE.Vector3(wx, 0.98, -0.24),
        ]);
        const lMat = new THREE.LineBasicMaterial({
          color: '#F2DCA8',
          transparent: true,
          opacity: 0.65,
        });
        const line = new THREE.Line(lGeo, lMat);
        scene.add(line);
        sightLines.push(line);
      }

      void loadCopperplateModel('/models/exp-hawthorne.glb', 'sea')
        .then((res) => {
          if (disposed) {
            res.dispose();
            return;
          }
          loadedDispose = res.dispose;
          scene.add(res.root);

          for (let i = 0; i < 3; i += 1) {
            const b = res.byName.get(`anim_bulb_${i}_noedge`);
            if (b) bulbs.push(b);
          }
          for (let i = 0; i < 5; i += 1) {
            const tick = res.byName.get(`anim_chute_tick_${i}_noedge`);
            if (tick) chuteTicks.push(tick);
            const bar = res.byName.get(`anim_tally_bar_${i}`);
            if (bar) tallyBars.push(bar);
          }
          sundayBadge = res.byName.get('part_feedback__sunday_badge');
          observerSil = res.byName.get('part_observer__silhouette_noedge');

          requestRender();
        })
        .catch(() => {});

      return {
        update: (_dt, elapsed) => {
          const st = sceneStateRef.current;
          const isTextbook = st.interp === 'textbook';
          const lvl = st.intensity;

          // 1. Pendant lamp radiance & volumetric cones
          for (const cone of lightCones) {
            const m = cone.material as THREE.MeshBasicMaterial;
            m.opacity = isTextbook ? 0.06 + lvl * 0.18 : 0.02 + lvl * 0.04;
          }
          for (const b of bulbs) {
            setCopperplateEmissive(b, isTextbook ? 0.25 + lvl * 1.05 : 0.14 + lvl * 0.35);
          }

          // 2. Observer gaze lines highlight ONLY under 1939 Textbook narrative
          if (observerSil) {
            setCopperplateHighlight(observerSil, isTextbook);
          }
          for (let i = 0; i < sightLines.length; i += 1) {
            const mat = sightLines[i].material as THREE.LineBasicMaterial;
            mat.opacity = isTextbook ? 0.42 + 0.25 * Math.sin(elapsed * 2.4 + i) : 0.0;
          }

          // 3. Piece-rate chutes, tally board & Sunday swap highlight under 1974 / 2011 Reanalysis
          const speed = isTextbook ? 0.32 : 1.05;
          const tSafe = Math.max(0, elapsed);
          for (let i = 0; i < chuteTicks.length; i += 1) {
            const t = (((tSafe * speed + i * 0.2) % 1) + 1) % 1;
            const wx = WORKER_XS[i] - 0.08;
            // Slide along inclined chute at bench front (Three.js z = +0.34 -> +0.58, y = 0.69 -> 0.59)
            chuteTicks[i].position.set(wx, 0.70 - t * 0.11, 0.34 + t * 0.24);
            chuteTicks[i].scale.setScalar(isTextbook ? 0.7 : 1.25);
            setCopperplateEmissive(chuteTicks[i], isTextbook ? 0.12 : 1.3);
          }
          for (let i = 0; i < tallyBars.length; i += 1) {
            const pulse = 0.88 + 0.12 * Math.sin(elapsed * 2.2 + i * 0.6);
            tallyBars[i].scale.x = isTextbook ? 0.42 : pulse;
            setCopperplateEmissive(tallyBars[i], isTextbook ? 0.08 : 1.15);
          }
          if (sundayBadge) {
            setCopperplateEmissive(sundayBadge, isTextbook ? 0.08 : 1.2);
          }
        },
        onHoverPart: () => {},
        onClickPart: () => {},
        dispose: () => {
          disposed = true;
          loadedDispose?.();
          for (const cone of lightCones) {
            cone.geometry.dispose();
            (cone.material as THREE.Material).dispose();
          }
          for (const l of sightLines) {
            l.geometry.dispose();
            (l.material as THREE.Material).dispose();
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

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7">
        {webglAvailable ? (
          <div className="relative h-[430px] w-full overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] md:h-[470px]">
            <CopperplateViewport
              world="sea"
              params={viewportParams}
              cameraPosition={[2.55, 2.38, 4.10]}
              cameraTarget={[0.04, 0.82, -0.05]}
              renderTrigger={renderTrigger}
              ariaLabel="霍桑工厂继电器装配室 3D 复原场景"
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
              {interp === 'textbook'
                ? '1939 经典叙事聚焦：顶灯照度 × 观察员凝视'
                : '1974 / 2011 再检验聚焦：计件滑槽反馈 × 后墙产量板 × 周日换灯混杂'}
            </div>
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
              onClick={() => {
                setInterp('textbook');
                setRenderTrigger((n) => n + 1);
              }}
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
              onClick={() => {
                setInterp('reanalysis');
                setRenderTrigger((n) => n + 1);
              }}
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

          <svg viewBox="0 0 320 92" className="mt-3 h-24 w-full">
            <line x1="20" y1="74" x2="300" y2="74" stroke="#E8C47A" strokeOpacity="0.3" />
            {interp === 'textbook' ? (
              <path
                d="M 24 48 L 92 42 L 160 36 L 228 32 L 292 29"
                fill="none"
                stroke="#D9A441"
                strokeWidth="2.4"
              />
            ) : (
              <>
                <path
                  d="M 24 52 L 66 36 L 94 50 L 136 33 L 166 49 L 210 31 L 254 48 L 292 32"
                  fill="none"
                  stroke="#E8C47A"
                  strokeWidth="2.2"
                />
                <text x="160" y="18" textAnchor="middle" fill="#F2DCA8" fontSize="14">
                  周期波动：周日换灯 / 周一复工混杂
                </text>
              </>
            )}
          </svg>
        </div>
      </div>
    </div>
  );
}
