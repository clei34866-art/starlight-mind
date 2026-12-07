import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowRight, Calendar, Eye, Lightbulb, Play } from 'lucide-react';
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

type HawthorneFlowStep = 'lighting' | 'textbook1939' | 'parsons1974' | 'levitt2011' | 'free';
type LightingMode = 'low' | 'baseline' | 'high' | 'placebo';
type InterpretationMode = 'textbook' | 'reanalysis';

const FLOW_STEPS: ExperimentTheaterStep[] = [
  { id: 'lighting', badge: '①', label: '1924 照明谜题', testId: 'exp-step-lighting' },
  { id: 'textbook1939', badge: '②', label: '1939 观察者效应', testId: 'exp-step-textbook1939' },
  { id: 'parsons1974', badge: '③', label: '1974 桌底滑槽', testId: 'exp-step-parsons1974' },
  { id: 'levitt2011', badge: '④', label: '2011 周日换灯', testId: 'exp-step-levitt2011' },
  { id: 'free', badge: '⑤', label: '自由对照', testId: 'exp-step-free' },
];

const LIGHTING_PRESETS: Record<
  LightingMode,
  { label: string; intensity: number; textbookOut: number; reanalysisNote: string }
> = {
  low: {
    label: '低照度 3 fc',
    intensity: 0.24,
    textbookOut: 82,
    reanalysisNote: '周日改换照度、周一工作日自然回升效应使传统记录看起来也在增产。',
  },
  baseline: {
    label: '基线 10 fc',
    intensity: 0.56,
    textbookOut: 78,
    reanalysisNote: '计件反馈机制（Parsons, 1974）与小团体自主休憩节律已开始发挥实质作用。',
  },
  high: {
    label: '高照度 24 fc',
    intensity: 0.96,
    textbookOut: 88,
    reanalysisNote: '原始档案计量重检验（Levitt & List, 2011）未能发现照度提升导致即时统计显著增产。',
  },
  placebo: {
    label: '假意换同瓦数灯',
    intensity: 0.58,
    textbookOut: 85,
    reanalysisNote: '传统故事常引“假换灯泡仍增产”；现代再分析提示周日停工差与长期监督混淆了该叙事。',
  },
};

const WEEK_DAYS = [
  { idx: 0, name: '周一', status: '休息后复工高开', speed: 1.35, lampSwap: false, empty: false, outputIndex: 92 },
  { idx: 1, name: '周二', status: '常规熟练作业', speed: 1.12, lampSwap: false, empty: false, outputIndex: 88 },
  { idx: 2, name: '周三', status: '稳定计件产出', speed: 1.05, lampSwap: false, empty: false, outputIndex: 86 },
  { idx: 3, name: '周四', status: '平稳推进', speed: 0.96, lampSwap: false, empty: false, outputIndex: 83 },
  { idx: 4, name: '周五', status: '周末前渐现疲惫', speed: 0.85, lampSwap: false, empty: false, outputIndex: 79 },
  { idx: 5, name: '周六', status: '周末半日低谷', speed: 0.72, lampSwap: false, empty: false, outputIndex: 74 },
  { idx: 6, name: '周日', status: '停工空场 · 集中换灯', speed: 0.0, lampSwap: true, empty: true, outputIndex: 0 },
];

const WORKER_XS = [-1.14, -0.69, -0.24, 0.21, 0.66];
const LAMP_XS = [-0.94, -0.24, 0.46];

const LIGHT_CONE_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mv.xyz;
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}
`;

const LIGHT_CONE_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;
void main() {
  float topFade = smoothstep(1.0, 0.78, vUv.y);
  float bottomFade = pow(clamp(vUv.y, 0.0, 1.0), 1.75);
  float ndv = abs(dot(normalize(vNormalView), normalize(vViewPos)));
  float edgeFade = pow(ndv, 1.35);
  float alpha = uOpacity * topFade * bottomFade * edgeFade;
  gl_FragColor = vec4(uColor, alpha);
}
`;

export default function HawthorneExperimentScene({
  webglAvailable,
  onWebGLUnavailable,
}: ExperimentCommonProps) {
  const [step, setStep] = useState<HawthorneFlowStep>('lighting');
  const [lighting, setLighting] = useState<LightingMode>('high');
  const [interp, setInterp] = useState<InterpretationMode>('textbook');
  const [dayIdx, setDayIdx] = useState<number>(6); // Start Step 4 right on dramatic Sunday -> Monday
  const [autoWeekPlaying, setAutoWeekPlaying] = useState(false);
  const [placeboPulse, setPlaceboPulse] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [fps, setFps] = useState<number | null>(null);
  const [renderTrigger, setRenderTrigger] = useState(0);

  const preset = LIGHTING_PRESETS[lighting];
  const dayInfo = WEEK_DAYS[dayIdx] ?? WEEK_DAYS[0];

  const soundEnabledRef = useRef(false);
  soundEnabledRef.current = soundEnabled;

  const sceneStateRef = useRef({
    step: 'lighting' as HawthorneFlowStep,
    lighting: 'high' as LightingMode,
    intensity: 0.96,
    interp: 'textbook' as InterpretationMode,
    dayIdx: 6,
    placeboPulse: 0,
    lastChuteTickCycle: -1,
  });
  sceneStateRef.current.step = step;
  sceneStateRef.current.lighting = lighting;
  sceneStateRef.current.intensity = preset.intensity;
  sceneStateRef.current.interp = interp;
  sceneStateRef.current.dayIdx = dayIdx;
  if (placeboPulse > 0) {
    sceneStateRef.current.placeboPulse = placeboPulse;
  }

  // Auto-cycle Mon/Sat/Sun when user plays Step 4 calendar tour
  useEffect(() => {
    if (step !== 'levitt2011' || !autoWeekPlaying) return undefined;
    const seq = [5, 6, 0, 2];
    const curPos = seq.indexOf(dayIdx);
    const nextDay = seq[(curPos + 1) % seq.length];
    const id = window.setTimeout(() => {
      setDayIdx(nextDay);
      if (nextDay === 6) {
        experimentSfx.lampClick(soundEnabledRef.current);
      } else {
        experimentSfx.relayChute(soundEnabledRef.current);
      }
      setRenderTrigger((n) => n + 1);
    }, 1500);
    return () => window.clearTimeout(id);
  }, [step, autoWeekPlaying, dayIdx]);

  const handleSelectLighting = (mode: LightingMode) => {
    setLighting(mode);
    experimentSfx.lampClick(soundEnabledRef.current);
    if (mode === 'placebo') {
      sceneStateRef.current.placeboPulse = 1.0;
      setPlaceboPulse((n) => n + 1);
    }
    setRenderTrigger((n) => n + 1);
  };

  const handleSelectStep = (id: string) => {
    const next = id as HawthorneFlowStep;
    setStep(next);
    setAutoWeekPlaying(false);
    if (next === 'lighting' || next === 'textbook1939') {
      setInterp('textbook');
    } else if (next === 'parsons1974' || next === 'levitt2011') {
      setInterp('reanalysis');
      if (next === 'levitt2011') {
        setDayIdx(6); // Sunday swap spotlight first!
      }
    }
    setRenderTrigger((n) => n + 1);
  };

  const setupScene = useCallback(
    ({ scene, requestRender }: CopperplateSceneSetupContext): CopperplateSceneHooks => {
      let disposed = false;
      let loadedDispose: (() => void) | null = null;

      const roomObjs: THREE.Object3D[] = [];
      const lampHousingObjs: THREE.Object3D[] = [];
      const observerObjs: THREE.Object3D[] = [];
      const workerObjs: THREE.Object3D[] = [];
      const workerSils: THREE.Object3D[] = [];
      const benchObjs: THREE.Object3D[] = [];
      const chuteObjs: THREE.Object3D[] = [];
      const bulbs: THREE.Object3D[] = [];
      const chuteTicks: THREE.Object3D[] = [];
      const chuteFlashes: THREE.Object3D[] = [];
      const tallyBars: THREE.Object3D[] = [];
      const calDays: THREE.Object3D[] = [];
      let sundaySwapMarker: THREE.Object3D | undefined;
      let observerSil: THREE.Object3D | undefined;

      // Soft vertical alpha-gradient shader beams (zero hard white edges!)
      const lightCones: Array<{ mesh: THREE.Mesh; mat: THREE.ShaderMaterial }> = [];
      for (const lx of LAMP_XS) {
        const coneGeo = new THREE.ConeGeometry(0.46, 0.82, 28, 1, true);
        const coneMat = new THREE.ShaderMaterial({
          vertexShader: LIGHT_CONE_VERTEX,
          fragmentShader: LIGHT_CONE_FRAGMENT,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uColor: { value: new THREE.Color('#F5C76A') },
            uOpacity: { value: 0.2 },
          },
        });
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.position.set(lx, 1.03, 0.14);
        scene.add(cone);
        lightCones.push({ mesh: cone, mat: coneMat });
      }

      // Subtle placebo replacement halo around center lamp
      const swapHaloGeo = new THREE.RingGeometry(0.24, 0.28, 36);
      const swapHaloMat = new THREE.MeshBasicMaterial({
        color: '#F5C76A',
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const swapHalo = new THREE.Mesh(swapHaloGeo, swapHaloMat);
      swapHalo.position.set(LAMP_XS[1], 1.44, 0.14);
      swapHalo.rotation.x = Math.PI / 2;
      scene.add(swapHalo);

      // Soft factory window daylight panels just behind glass mullions (for Mon vs Sun vs Sat)
      const windowGlowMats: THREE.MeshBasicMaterial[] = [];
      const windowGlowMeshes: THREE.Mesh[] = [];
      for (const wx of [-0.98, 0.98]) {
        const wGeo = new THREE.PlaneGeometry(1.14, 1.04);
        const wMat = new THREE.MeshBasicMaterial({
          color: '#E8C47A',
          transparent: true,
          opacity: 0.05,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const plane = new THREE.Mesh(wGeo, wMat);
        plane.position.set(wx, 1.26, -1.03);
        scene.add(plane);
        windowGlowMats.push(wMat);
        windowGlowMeshes.push(plane);
      }

      // Observer Gaze Sight-Line Fan radiating from dais toward 5 workers (Step 2)
      const sightLines: THREE.Line[] = [];
      const obsOrigin = new THREE.Vector3(1.42, 1.32, -0.12);
      for (const wx of WORKER_XS) {
        const lGeo = new THREE.BufferGeometry().setFromPoints([
          obsOrigin,
          new THREE.Vector3(wx, 1.06, -0.2),
        ]);
        const lMat = new THREE.LineBasicMaterial({
          color: '#F5C76A',
          transparent: true,
          opacity: 0.0,
        });
        const line = new THREE.Line(lGeo, lMat);
        scene.add(line);
        sightLines.push(line);
      }

      // Step 3 (Parsons 1974): Floating cyan feedback arcs + signal beads linking 5 chutes -> rear tally board
      const fbCurves: THREE.CatmullRomCurve3[] = [];
      const fbLines: THREE.Line[] = [];
      const fbBeads: Array<{ mesh: THREE.Mesh; curveIdx: number; offset: number }> = [];
      for (let i = 0; i < 5; i += 1) {
        const wx = WORKER_XS[i] - 0.08;
        const barY = 1.21 - i * 0.075;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(wx, 0.64, 0.55),
          new THREE.Vector3(wx * 0.72, 1.15, 0.14),
          new THREE.Vector3(0.0, barY, -0.8),
        ]);
        fbCurves.push(curve);
        const pts = curve.getPoints(24);
        const lGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const lMat = new THREE.LineBasicMaterial({
          color: '#9DE2DC',
          transparent: true,
          opacity: 0.0,
        });
        const ln = new THREE.Line(lGeo, lMat);
        scene.add(ln);
        fbLines.push(ln);

        const bGeo = new THREE.SphereGeometry(0.024, 10, 8);
        const bMat = new THREE.MeshBasicMaterial({
          color: '#9DE2DC',
          transparent: true,
          opacity: 0.0,
        });
        const bead = new THREE.Mesh(bGeo, bMat);
        scene.add(bead);
        fbBeads.push({ mesh: bead, curveIdx: i, offset: i * 0.2 });
      }

      void loadCopperplateModel('/models/exp-hawthorne.glb', 'sea')
        .then((res) => {
          if (disposed) {
            res.dispose();
            return;
          }
          loadedDispose = res.dispose;
          scene.add(res.root);

          res.parts.get('room')?.forEach((o) => roomObjs.push(o));
          res.parts.get('lamps')?.forEach((o) => lampHousingObjs.push(o));
          res.parts.get('observer')?.forEach((o) => observerObjs.push(o));
          res.parts.get('workers')?.forEach((o) => workerObjs.push(o));
          res.parts.get('workbench')?.forEach((o) => benchObjs.push(o));
          res.parts.get('relay-jigs')?.forEach((o) => benchObjs.push(o));
          res.parts.get('chutes')?.forEach((o) => chuteObjs.push(o));

          for (let i = 0; i < 3; i += 1) {
            const b = res.byName.get(`anim_bulb_${i}_noedge`);
            if (b) bulbs.push(b);
          }
          for (let i = 0; i < 5; i += 1) {
            const sil = res.byName.get(`part_workers__sil_${i}_noedge`);
            if (sil) workerSils.push(sil);
            const tick = res.byName.get(`anim_chute_tick_${i}_noedge`);
            if (tick) chuteTicks.push(tick);
            const fl = res.byName.get(`anim_chute_flash_${i}_noedge`);
            if (fl) chuteFlashes.push(fl);
            const bar = res.byName.get(`anim_tally_bar_${i}`);
            if (bar) tallyBars.push(bar);
          }
          for (let d = 0; d < 7; d += 1) {
            const tile = res.byName.get(`anim_cal_day_${d}_noedge`);
            if (tile) calDays.push(tile);
          }
          sundaySwapMarker = res.byName.get('anim_sunday_swap_noedge');
          observerSil = res.byName.get('part_observer__silhouette_noedge');

          requestRender();
        })
        .catch(() => {});

      const tmpFbPt = new THREE.Vector3();

      return {
        update: (dt, elapsed) => {
          const st = sceneStateRef.current;
          const stepMode = st.step;
          st.placeboPulse = Math.max(0, st.placeboPulse - dt * 0.9);

          const isParsons = stepMode === 'parsons1974';
          const isLevitt = stepMode === 'levitt2011';
          const isTextbookStep = stepMode === 'textbook1939' || (stepMode === 'free' && st.interp === 'textbook');
          const day = WEEK_DAYS[st.dayIdx] ?? WEEK_DAYS[0];
          const isSundayEmpty = isLevitt && day.empty;

          // Selective spotlight dimming per step
          roomObjs.forEach((o) => setCopperplateDim(o, isLevitt ? 0.72 : 0.44));
          benchObjs.forEach((o) => setCopperplateDim(o, isSundayEmpty ? 0.45 : isParsons ? 0.78 : 0.72));
          workerObjs.forEach((o) =>
            setCopperplateDim(o, isSundayEmpty ? 0.22 : isParsons ? 0.55 : 0.92),
          );
          workerSils.forEach((s) => {
            s.visible = !isSundayEmpty;
          });
          observerObjs.forEach((o) =>
            setCopperplateDim(o, isTextbookStep ? 1.25 : isParsons || isLevitt ? 0.28 : 0.65),
          );
          lampHousingObjs.forEach((o) =>
            setCopperplateDim(o, isParsons ? 0.24 : 0.98),
          );
          chuteObjs.forEach((o) => setCopperplateDim(o, isParsons ? 1.32 : isSundayEmpty ? 0.35 : 0.9));

          // 1. Pendant lamps + silky fading cones (suppress completely in Parsons desk-bottom view!)
          const lvl = st.intensity;
          const lampActive = isParsons ? 0.08 : isSundayEmpty ? 0.75 : lvl;
          const coneOpacity = isParsons
            ? 0.0
            : isSundayEmpty
              ? 0.03
              : stepMode === 'lighting'
                ? 0.08 + lvl * 0.34
                : 0.06 + lvl * 0.22;

          for (let i = 0; i < lightCones.length; i += 1) {
            const c = lightCones[i];
            const flicker =
              isSundayEmpty && i === 1
                ? 0.4 + 0.6 * Math.abs(Math.sin(elapsed * 5.2))
                : st.lighting === 'placebo' && i === 1 && st.placeboPulse > 0.05
                  ? Math.abs(Math.sin(elapsed * 10))
                  : 1.0;
            c.mat.opacity = coneOpacity * flicker;
          }
          for (let i = 0; i < bulbs.length; i += 1) {
            const b = bulbs[i];
            const isBlinking =
              (isSundayEmpty && i === 1) ||
              (stepMode === 'lighting' && st.lighting === 'placebo' && i === 1);
            setCopperplateSignalColor(b, isSundayEmpty && i === 1 ? '#E0635A' : '#F5C76A');
            setCopperplateEmissive(
              b,
              isBlinking
                ? 0.35 + 0.95 * Math.abs(Math.sin(elapsed * 4.5))
                : isParsons
                  ? 0.08
                  : 0.22 + lampActive * 1.0,
            );
          }
          swapHaloMat.opacity =
            stepMode === 'lighting' && st.lighting === 'placebo' && st.placeboPulse > 0.05
              ? st.placeboPulse * 0.85
              : 0;
          swapHalo.scale.setScalar(1.0 + (1.0 - st.placeboPulse) * 0.8);

          // Window daylight contrast (bright crisp Monday gold vs dark empty Sunday)
          for (const wMat of windowGlowMats) {
            if (isLevitt) {
              wMat.color.set(isSundayEmpty ? '#475569' : st.dayIdx === 0 ? '#F5C76A' : '#9DE2DC');
              wMat.opacity = isSundayEmpty ? 0.04 : st.dayIdx === 0 ? 0.22 : 0.12;
            } else {
              wMat.color.set('#E8C47A');
              wMat.opacity = 0.04;
            }
          }

          // 2. Observer Gaze Sight-Line Fan (ONLY visible in Step 2 / Free Textbook)
          if (observerSil) {
            setCopperplateHighlight(observerSil, isTextbookStep);
          }
          for (let i = 0; i < sightLines.length; i += 1) {
            const mat = sightLines[i].material as THREE.LineBasicMaterial;
            mat.opacity = isTextbookStep ? 0.38 + 0.28 * Math.sin(elapsed * 2.4 + i) : 0.0;
          }

          // 3. Chutes, Falling Relays, Mouth Flashes & Parsons 1974 Feedback Arcs
          const chuteSpeed = isSundayEmpty
            ? 0.0
            : isParsons
              ? 1.15
              : isLevitt
                ? day.speed
                : stepMode === 'free' && st.interp === 'reanalysis'
                  ? 1.05
                  : 0.72;
          const cyanMode = isParsons || (isLevitt && !isSundayEmpty) || (stepMode === 'free' && st.interp === 'reanalysis');
          const tSafe = Math.max(0, elapsed);

          if (isParsons && chuteSpeed > 0.2) {
            const cycle = Math.floor(tSafe * chuteSpeed);
            if (cycle !== sceneStateRef.current.lastChuteTickCycle) {
              sceneStateRef.current.lastChuteTickCycle = cycle;
              experimentSfx.relayChute(soundEnabledRef.current);
            }
          }

          for (let i = 0; i < chuteTicks.length; i += 1) {
            const tick = chuteTicks[i];
            const flash = chuteFlashes[i];
            if (chuteSpeed <= 0.01) {
              tick.scale.setScalar(0.01);
              if (flash) setCopperplateEmissive(flash, 0.04);
              continue;
            }
            const t = (((tSafe * chuteSpeed + i * 0.2) % 1) + 1) % 1;
            const wx = WORKER_XS[i] - 0.08;
            tick.position.set(wx, 0.70 - t * 0.085, 0.34 + t * 0.21);
            tick.scale.setScalar(isParsons ? 1.32 : 0.95);
            setCopperplateSignalColor(tick, cyanMode ? '#9DE2DC' : '#F5C76A');
            setCopperplateEmissive(tick, isParsons ? 1.3 : 0.7);
            if (flash) {
              const hit = t > 0.8 ? (1 - (t - 0.8) / 0.2) : 0.08;
              setCopperplateSignalColor(flash, cyanMode ? '#9DE2DC' : '#F5C76A');
              setCopperplateEmissive(flash, (isParsons ? 1.35 : 0.55) * hit + 0.12);
            }
          }

          // Feedback connector lines + rising cyan beads (active in Step 3 Parsons 1974!)
          for (let i = 0; i < fbLines.length; i += 1) {
            const lMat = fbLines[i].material as THREE.LineBasicMaterial;
            lMat.opacity = isParsons ? 0.38 : 0.0;
          }
          for (const fb of fbBeads) {
            const bMat = fb.mesh.material as THREE.MeshBasicMaterial;
            if (!isParsons) {
              bMat.opacity = 0.0;
              continue;
            }
            const t = (((tSafe * 0.85 + fb.offset) % 1) + 1) % 1;
            fbCurves[fb.curveIdx].getPointAt(t, tmpFbPt);
            fb.mesh.position.copy(tmpFbPt);
            bMat.opacity = 0.92;
          }

          // 4. Rear Tally Bars & 7-Day Production Cycle Calendar Strip
          for (let i = 0; i < tallyBars.length; i += 1) {
            const bar = tallyBars[i];
            const baseScale = isSundayEmpty ? 0.2 : isParsons ? 0.85 + 0.15 * Math.sin(elapsed * 2.5 + i) : day.outputIndex / 100;
            bar.scale.x = Math.max(0.18, baseScale);
            setCopperplateSignalColor(bar, cyanMode ? '#9DE2DC' : '#F5C76A');
            setCopperplateEmissive(bar, isParsons ? 1.25 : 0.45);
          }

          for (let d = 0; d < calDays.length; d += 1) {
            const tile = calDays[d];
            const isSelectedDay = isLevitt && d === st.dayIdx;
            const isSun = d === 6;
            setCopperplateSignalColor(
              tile,
              isSun ? '#E0635A' : d === 0 && isLevitt ? '#9DE2DC' : '#F5C76A',
            );
            setCopperplateEmissive(
              tile,
              isSelectedDay ? 1.35 : isLevitt ? (isSun ? 0.65 : 0.35) : 0.15,
            );
            tile.scale.z = isSelectedDay ? 1.28 : 1.0;
          }
          if (sundaySwapMarker) {
            setCopperplateSignalColor(sundaySwapMarker, '#E0635A');
            setCopperplateEmissive(
              sundaySwapMarker,
              isSundayEmpty ? 1.15 + 0.3 * Math.sin(elapsed * 5) : isLevitt ? 0.72 : 0.15,
            );
          }
        },
        onHoverPart: () => {},
        onClickPart: () => {},
        dispose: () => {
          disposed = true;
          loadedDispose?.();
          for (const cone of lightCones) {
            cone.mesh.geometry.dispose();
            cone.mat.dispose();
          }
          swapHaloGeo.dispose();
          swapHaloMat.dispose();
          for (const m of windowGlowMeshes) m.geometry.dispose();
          for (const mat of windowGlowMats) mat.dispose();
          for (const l of sightLines) {
            l.geometry.dispose();
            (l.material as THREE.Material).dispose();
          }
          for (const l of fbLines) {
            l.geometry.dispose();
            (l.material as THREE.Material).dispose();
          }
          for (const fb of fbBeads) {
            fb.mesh.geometry.dispose();
            (fb.mesh.material as THREE.Material).dispose();
          }
        },
      };
    },
    [],
  );

  const cameraPreset = useMemo(() => {
    if (step === 'lighting') {
      return {
        pos: [1.95, 2.02, 3.6] as [number, number, number],
        target: [-0.2, 0.96, 0.0] as [number, number, number],
        tag: '第 1 幕 · 1924 照明谜题：明、暗与假换灯泡，产出为何始终高企？',
      };
    }
    if (step === 'textbook1939') {
      return {
        pos: [2.5, 1.84, 2.85] as [number, number, number],
        target: [0.42, 1.04, -0.05] as [number, number, number],
        tag: '第 2 幕 · 1939 教科书答案：高台观察员的持续凝视与特别关照',
      };
    }
    if (step === 'parsons1974') {
      return {
        pos: [-0.02, 1.12, 2.3] as [number, number, number],
        target: [-0.1, 0.84, 0.04] as [number, number, number],
        tag: '第 3 幕 · 1974 学术反转 #1：俯冲看清桌底机械计件滑槽反馈 (Parsons)',
      };
    }
    if (step === 'levitt2011') {
      return {
        pos: [0.04, 1.72, 2.95] as [number, number, number],
        target: [0.0, 1.24, -0.55] as [number, number, number],
        tag: '第 4 幕 · 2011 学术反转 #2：回溯原始周报发现“周日换灯 / 周一复工”混杂',
      };
    }
    return {
      pos: [2.35, 2.18, 3.85] as [number, number, number],
      target: [0.04, 0.9, -0.05] as [number, number, number],
      tag: '自由对照 · 切换照度条件与两套历史叙事解释框架',
    };
  }, [step]);

  const annotations = useMemo<SpatialAnnotation[]>(() => {
    const pins: SpatialAnnotation[] = [
      {
        id: 'lamps',
        worldPos: [-0.24, 1.72, 0.14],
        label: `悬吊工业灯：${preset.label}`,
        sublabel: `记录相对产量指数 ${preset.textbookOut}（明暗变化未压垮产量）`,
        tone: 'gold',
        visible: step === 'lighting' || step === 'free',
      },
      {
        id: 'workers',
        worldPos: [-0.45, 1.38, -0.22],
        label: step === 'levitt2011' && dayInfo.empty ? '周日空场 · 工人休息离岗' : '5 位继电器装配女工',
        sublabel: step === 'textbook1939' ? '感到正被重点注视与追踪' : '自主小组协作装配继电器',
        tone: step === 'levitt2011' && dayInfo.empty ? 'muted' : 'gold',
        visible: step === 'lighting' || step === 'textbook1939' || (step === 'levitt2011' && !dayInfo.empty),
      },
      {
        id: 'observer',
        worldPos: [1.46, 1.74, -0.12],
        label: '高台记录观察员',
        sublabel: '1939 假说焦点：“被关注本身引发增产”',
        tone: 'gold',
        visible: step === 'textbook1939' || (step === 'free' && interp === 'textbook'),
      },
      {
        id: 'chutes',
        worldPos: [-0.32, 0.72, 0.56],
        label: '桌底机械计件滑槽 ×5',
        sublabel: '每装完 1 件立即滴答计数→实时知晓薪酬收益',
        tone: 'cyan',
        visible: step === 'parsons1974' || (step === 'free' && interp === 'reanalysis'),
      },
      {
        id: 'tally-board',
        worldPos: [0.0, 1.3, -0.82],
        label: '后墙个人计件绩效板',
        sublabel: 'Parsons (1974)：即时计件反馈比灯泡亮度更有解释力',
        tone: 'cyan',
        visible: step === 'parsons1974',
      },
      {
        id: 'calendar-swap',
        worldPos: [0.22, 1.64, -0.82],
        label: `${dayInfo.name}：${dayInfo.status}`,
        sublabel: dayInfo.empty
          ? '灯常在周日停工日更换 → 次日周一复工天然反弹！'
          : step === 'levitt2011'
            ? `当天相对节奏指标：${dayInfo.outputIndex}`
            : 'Mon–Sun 原始周报记录',
        tone: dayInfo.empty ? 'crimson' : dayInfo.idx === 0 ? 'cyan' : 'gold',
        visible: step === 'levitt2011',
      },
    ];
    return pins;
  }, [step, preset, dayInfo, interp]);

  const stageNotice = useMemo(() => {
    if (step === 'lighting') {
      return `当前切换为「${preset.label}」：无论把灯调亮、调暗甚至假意换同瓦数灯泡，产出仍维持在 ${preset.textbookOut} 左右——谜题出现了。`;
    }
    if (step === 'textbook1939') {
      return '1939 年经典解释（Mayo 等）：工人因为察觉高台观察员与管理层“特别重视自己”，才在任何照度下保持高产出。';
    }
    if (step === 'parsons1974') {
      return 'Parsons (1974) 重检档案揭开了“桌子底下”：每个工位都有倾斜机械计件滑槽直连薪酬记分板，即时绩效反馈 + 小组激励才是关键。';
    }
    if (step === 'levitt2011') {
      return dayInfo.empty
        ? 'Levitt & List (2011) 发现大量换灯操作正好在「周日停工日」执行，工人根本不在场——周日的换灯被错误归功到周一的天然高开！'
        : `当前观察「${dayInfo.name}」：工作周本身存在周一高开→周五/周六疲劳回落的规律波动，换灯巧合卡在了周期谷底。`;
    }
    return interp === 'textbook'
      ? '自由对照（1939 经典视角）：灯光与观察者视线被突出显示。'
      : '自由对照（1974 / 2011 再检验视角）：聚焦桌底计件滑槽反馈与周日换灯混杂。';
  }, [step, preset, dayInfo, interp]);

  const viewportParams = useMemo(
    () => ({ ...COPPERPLATE_DEFAULTS, bloomStrength: 0.34 }),
    [],
  );

  const viewportNode = (
    <CopperplateViewport
      world="sea"
      params={viewportParams}
      cameraPosition={cameraPreset.pos}
      cameraTarget={cameraPreset.target}
      cameraResetNonce={cameraResetNonce}
      annotations={annotations}
      renderTrigger={renderTrigger}
      ariaLabel="霍桑工厂继电器装配室 3D 复原场景"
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
        当前设备不支持 3D，已切换为 2D 继电器装配室照度对比视图
      </div>
      <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 text-center">
        <div className="text-[18px] text-[var(--text-ivory)]">{preset.label}</div>
        <div className="mt-2 text-[14px] text-[var(--text-secondary)]">
          传统记录相对产量指数：{preset.textbookOut}
        </div>
      </div>
    </div>
  );

  const actionPanelNode = (
    <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 p-4">
      {step === 'lighting' && (
        <div className="space-y-3">
          <div className="text-[15px] font-medium text-[var(--text-ivory)]">
            第 1 步操作：测试四种照度条件，看看产量是否真的依赖灯光
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(Object.keys(LIGHTING_PRESETS) as LightingMode[]).map((k) => (
              <button
                key={k}
                type="button"
                data-testid={`hawthorne-light-${k}`}
                onClick={() => handleSelectLighting(k)}
                className={`cursor-pointer rounded-[var(--radius-control)] border px-2.5 py-2 text-center text-[14px] transition ${
                  lighting === k
                    ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--accent-gold-light)]'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {LIGHTING_PRESETS[k].label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                const order: LightingMode[] = ['baseline', 'high', 'low', 'placebo'];
                const next = order[(order.indexOf(lighting) + 1) % order.length];
                handleSelectLighting(next);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-4 py-2 text-[14px] font-semibold text-[var(--text-on-accent)] hover:bg-[var(--accent-gold-light)]"
            >
              <Lightbulb className="h-4 w-4" />
              <span>轮换下一组照度条件</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectStep('textbook1939')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-4 py-2 text-[14px] text-[var(--accent-gold-light)] hover:border-[var(--accent-gold)]"
            >
              <span>下一步：1939 观察者效应解释</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {step === 'textbook1939' && (
        <div className="space-y-3">
          <div className="text-[15px] font-medium text-[var(--text-ivory)]">
            第 2 步：1939 教科书答案——高台观察员的温柔注视
          </div>
          <p className="text-[14px] text-[var(--text-secondary)]">
            镜头转向右侧高台观察员与射线。经典管理学由此归纳出“霍桑效应”，但故事讲到这里其实远未结束。
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setInterp('textbook');
                experimentSfx.lampClick(soundEnabledRef.current);
                setRenderTrigger((n) => n + 1);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] px-3.5 py-2 text-[14px] text-[var(--accent-gold-light)]"
            >
              <Eye className="h-4 w-4" />
              <span>重放观察者视线聚焦</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectStep('parsons1974')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-4 py-2 text-[14px] font-semibold text-[var(--text-on-accent)] hover:bg-[var(--accent-gold-light)]"
            >
              <span>揭开桌底真正线索（Parsons 1974）</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {step === 'parsons1974' && (
        <div className="space-y-3">
          <div className="text-[15px] font-medium text-[var(--text-ivory)]">
            第 3 步：俯冲到桌底——被经典叙事忽略的“机械计件滑槽”
          </div>
          <p className="text-[14px] text-[var(--text-secondary)]">
            镜头避开吊灯，对准桌沿 5 个落件计数滑槽。每次清脆落件直接刷新后墙个人薪酬进度——这才是操作性强化。
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                experimentSfx.relayChute(soundEnabledRef.current);
                setRenderTrigger((n) => n + 1);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[#9DE2DC]/60 bg-[#9DE2DC]/10 px-3.5 py-2 text-[14px] text-[#9DE2DC]"
            >
              <Play className="h-4 w-4" />
              <span>模拟一次计件落槽反馈</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectStep('levitt2011')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-4 py-2 text-[14px] font-semibold text-[var(--text-on-accent)] hover:bg-[var(--accent-gold-light)]"
            >
              <span>下一步：翻开 2011 年周报日历真相</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {step === 'levitt2011' && (
        <div className="space-y-3">
          <div className="text-[15px] font-medium text-[var(--text-ivory)]">
            第 4 步：对照周一至周日原始排班——看清“周日换灯 / 周一复工”错觉
          </div>
          <div className="flex flex-wrap gap-1.5">
            {WEEK_DAYS.map((d) => {
              const active = d.idx === dayIdx;
              return (
                <button
                  key={d.idx}
                  type="button"
                  data-testid={`hawthorne-day-${d.idx}`}
                  onClick={() => {
                    setAutoWeekPlaying(false);
                    setDayIdx(d.idx);
                    if (d.empty) experimentSfx.lampClick(soundEnabledRef.current);
                    else experimentSfx.relayChute(soundEnabledRef.current);
                    setRenderTrigger((n) => n + 1);
                  }}
                  className={`cursor-pointer rounded-[var(--radius-tag)] border px-2.5 py-1 text-[14px] transition ${
                    active
                      ? d.empty
                        ? 'border-[#E0635A] bg-[#E0635A]/20 font-medium text-[#F6B5B0]'
                        : 'border-[#9DE2DC] bg-[#9DE2DC]/15 font-medium text-[#9DE2DC]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {d.name}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="hawthorne-auto-week"
              onClick={() => {
                setDayIdx(5);
                setAutoWeekPlaying((p) => !p);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-4 py-2 text-[14px] font-semibold text-[var(--text-on-accent)] hover:bg-[var(--accent-gold-light)]"
            >
              <Calendar className="h-4 w-4" />
              <span>{autoWeekPlaying ? '暂停日历演示' : '连播：周六→周日换灯→周一反弹'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectStep('free')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-subtle)] px-3.5 py-2 text-[14px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <span>自由对照两种叙事</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {step === 'free' && (
        <div className="space-y-3">
          <div className="text-[14px] font-medium text-[var(--text-primary)]">
            切换照明实验条件（继电器装配室）
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(LIGHTING_PRESETS) as LightingMode[]).map((k) => (
              <button
                key={k}
                type="button"
                data-testid={`hawthorne-light-${k}`}
                onClick={() => handleSelectLighting(k)}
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
      )}
    </div>
  );

  const telemetryPanelNode = (
    <div className="rounded-[var(--radius-card)] border border-[var(--accent-gold-border)] bg-[var(--bg-canvas)]/90 p-4">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          data-testid="hawthorne-interp-textbook"
          onClick={() => {
            setInterp('textbook');
            if (step === 'parsons1974' || step === 'levitt2011') setStep('textbook1939');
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
            if (step === 'lighting' || step === 'textbook1939') setStep('parsons1974');
            setRenderTrigger((n) => n + 1);
          }}
          className={`cursor-pointer rounded-[var(--radius-tag)] border px-3 py-1 text-[14px] transition ${
            interp === 'reanalysis'
              ? 'border-[#9DE2DC] bg-[#9DE2DC]/15 font-medium text-[#9DE2DC]'
              : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
          }`}
        >
          后续计量与行为质疑 (1974 / 2011)
        </button>
      </div>

      <p
        data-testid="hawthorne-analysis-text"
        className="mt-2.5 text-[14px] leading-relaxed text-[var(--text-secondary)]"
      >
        {interp === 'textbook'
          ? `【传统结论（Mayo / Roethlisberger & Dickson, 1939）】不论提高、降低照度或假意更换同瓦数灯泡，工人因察觉自己处于重点观察与照顾之中，相对产量指数维持高位（${preset.textbookOut} 基准点）。`
          : `【学术再检验（Levitt & List, 2011; Parsons, 1974）】重新检索原始周报后发现：许多灯泡更换正好在周日执行，工人周一恢复工作天然高于周末前，季节日照与计件绩效反馈混杂严重；${preset.reanalysisNote}`}
      </p>

      <svg viewBox="0 0 320 90" className="mt-2.5 h-20 w-full">
        <line x1="20" y1="74" x2="300" y2="74" stroke="#E8C47A" strokeOpacity="0.3" />
        {interp === 'textbook' ? (
          <>
            <path
              d="M 24 48 L 92 42 L 160 36 L 228 32 L 292 28"
              fill="none"
              stroke="#F5C76A"
              strokeWidth="2.4"
            />
            <text x="160" y="18" textAnchor="middle" fill="#E8C47A" fontSize="14">
              1939 叙述：照度变化下持续平滑上升
            </text>
          </>
        ) : (
          <>
            {/* Sunday vertical dashed lamp-swap markers */}
            <line x1="84" y1="22" x2="84" y2="74" stroke="#E0635A" strokeDasharray="3 3" />
            <line x1="164" y1="22" x2="164" y2="74" stroke="#E0635A" strokeDasharray="3 3" />
            <line x1="244" y1="22" x2="244" y2="74" stroke="#E0635A" strokeDasharray="3 3" />
            <path
              d="M 24 34 L 74 56 L 96 31 L 154 54 L 176 30 L 234 55 L 256 32 L 296 48"
              fill="none"
              stroke="#9DE2DC"
              strokeWidth="2.2"
            />
            <text x="160" y="18" textAnchor="middle" fill="#9DE2DC" fontSize="14">
              虚线：周日换灯 | 锯齿：周一复工高开→周六回落
            </text>
          </>
        )}
      </svg>
    </div>
  );

  useEffect(() => {
    setRenderTrigger((n) => n + 1);
  }, [step, lighting, interp, dayIdx]);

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
