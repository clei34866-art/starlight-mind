import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { detectWebGLCapability, hasWebGLSupport } from '../../utils/webglSupport';
import {
  COPPERPLATE_DEFAULTS,
  WORLD_PALETTES,
  updateCopperplateUniforms,
  type CopperplateParams,
  type CopperplateWorld,
} from './copperplateShader';

export interface CopperplateSceneSetupContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  flyTo: (pos: [number, number, number], target: [number, number, number]) => void;
  requestRender: () => void;
}

export interface CopperplateSceneHooks {
  update?: (dt: number, elapsed: number) => void;
  onHoverPart?: (partId: string | null) => void;
  onClickPart?: (partId: string) => void;
  dispose?: () => void;
}

export type SpatialAnnotationTone = 'gold' | 'cyan' | 'crimson' | 'muted';

export interface SpatialAnnotation {
  id: string;
  worldPos: [number, number, number];
  label: string;
  sublabel?: string;
  tone?: SpatialAnnotationTone;
  visible?: boolean;
}

const PIN_TONE_CLASSES: Record<
  SpatialAnnotationTone,
  { border: string; label: string; sub: string; stem: string; dot: string }
> = {
  gold: {
    border: 'border-[#D9A441]/80',
    label: 'text-[#F2DCA8]',
    sub: 'text-[#E8C47A]',
    stem: 'bg-[#D9A441]/75',
    dot: 'bg-[#F5C76A] shadow-[0_0_8px_rgba(245,199,106,0.8)]',
  },
  cyan: {
    border: 'border-[#9DE2DC]/80',
    label: 'text-[#9DE2DC]',
    sub: 'text-[#C6EFEC]',
    stem: 'bg-[#9DE2DC]/75',
    dot: 'bg-[#9DE2DC] shadow-[0_0_8px_rgba(157,226,220,0.8)]',
  },
  crimson: {
    border: 'border-[#E0635A]/85',
    label: 'text-[#F6B5B0]',
    sub: 'text-[#E0635A]',
    stem: 'bg-[#E0635A]/80',
    dot: 'bg-[#E0635A] shadow-[0_0_10px_rgba(224,99,90,0.85)]',
  },
  muted: {
    border: 'border-[#64748B]/70',
    label: 'text-[#CBD5E1]',
    sub: 'text-[#94A3B8]',
    stem: 'bg-[#64748B]/65',
    dot: 'bg-[#94A3B8]',
  },
};

interface CopperplateViewportProps {
  world: CopperplateWorld;
  params?: Partial<CopperplateParams>;
  cameraPosition?: [number, number, number];
  cameraTarget?: [number, number, number];
  cameraResetNonce?: number;
  annotations?: SpatialAnnotation[];
  renderTrigger?: number;
  ariaLabel: string;
  className?: string;
  testId?: string;
  setupScene: (ctx: CopperplateSceneSetupContext) => CopperplateSceneHooks;
  onFpsSample?: (fps: number) => void;
  onWebGLUnavailable?: () => void;
}

function findPartId(obj: THREE.Object3D | null): string | null {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (typeof cur.userData?.partId === 'string' && cur.userData.partId.length > 0) {
      return cur.userData.partId;
    }
    cur = cur.parent;
  }
  return null;
}

/**
 * 统一「金线铜版画」3D 视口容器（项目书 P3 B 组）：
 * - 集成 EffectComposer + RenderPass + UnrealBloomPass + OutputPass
 * - 自动在无 WebGL / 无 GPU 时触发回退，零控制台报错
 * - 遵循 prefers-reduced-motion 仅按需渲染静态帧
 */
export function CopperplateViewport({
  world,
  params,
  cameraPosition = [4.6, 3.1, 5.4],
  cameraTarget = [0, 0.3, 0],
  cameraResetNonce = 0,
  annotations,
  renderTrigger,
  ariaLabel,
  className = '',
  testId = 'copperplate-viewport',
  setupScene,
  onFpsSample,
  onWebGLUnavailable,
}: CopperplateViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const bloomPassRef = useRef<UnrealBloomPass | null>(null);
  const composerRef = useRef<EffectComposer | null>(null);
  const flyToFnRef = useRef<
    ((pos: [number, number, number], target: [number, number, number]) => void) | null
  >(null);
  const projectFnRef = useRef<(() => void) | null>(null);
  const annNodesRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const annotationsRef = useRef<SpatialAnnotation[]>(annotations ?? []);
  const camInitRef = useRef(false);
  const paramsRef = useRef<CopperplateParams>({ ...COPPERPLATE_DEFAULTS, ...(params ?? {}) });
  const worldRef = useRef<CopperplateWorld>(world);
  const onFpsRef = useRef(onFpsSample);
  const onUnavailableRef = useRef(onWebGLUnavailable);

  annotationsRef.current = annotations ?? [];
  onFpsRef.current = onFpsSample;
  onUnavailableRef.current = onWebGLUnavailable;

  const cap = detectWebGLCapability();
  const glSupported = cap.supported || (cap.reason === 'reduced_motion' && hasWebGLSupport());

  useEffect(() => {
    if (!glSupported) {
      onUnavailableRef.current?.();
      return;
    }

    const host = containerRef.current;
    if (!host) return;

    const palette = WORLD_PALETTES[world];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(palette.bgMid);
    sceneRef.current = scene;

    let viewW = Math.max(300, host.clientWidth || 800);
    let viewH = Math.max(240, host.clientHeight || 560);

    const camera = new THREE.PerspectiveCamera(42, viewW / viewH, 0.1, 120);
    camera.position.set(cameraPosition[0], cameraPosition[1], cameraPosition[2]);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      onUnavailableRef.current?.();
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(viewW, viewH);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.className = 'block h-full w-full outline-none';
    renderer.domElement.setAttribute('aria-label', ariaLabel);
    renderer.domElement.setAttribute('data-testid', `${testId}-canvas`);

    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 1.8;
    controls.maxDistance = 16.0;
    controls.maxPolarAngle = Math.PI * 0.88;
    controls.target.set(cameraTarget[0], cameraTarget[1], cameraTarget[2]);
    controls.update();

    const composer = new EffectComposer(renderer);
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    composer.setSize(viewW, viewH);
    composerRef.current = composer;

    const projVec = new THREE.Vector3();
    const projectAnnotations = () => {
      const list = annotationsRef.current;
      if (!list || list.length === 0) return;
      const marginX = viewW < 420 ? Math.min(viewW * 0.44, 108) : 132;
      const minPy = viewW < 420 ? 156 : 148;
      const maxPy = viewH - 58;
      for (const ann of list) {
        const el = annNodesRef.current.get(ann.id);
        if (!el) continue;
        if (ann.visible === false) {
          el.style.opacity = '0';
          continue;
        }
        projVec.set(ann.worldPos[0], ann.worldPos[1], ann.worldPos[2]);
        projVec.project(camera);
        if (projVec.z > 1 || projVec.z < -1) {
          el.style.opacity = '0';
          continue;
        }
        const rawX = (projVec.x * 0.5 + 0.5) * viewW;
        const rawY = (-projVec.y * 0.5 + 0.5) * viewH;
        const px = Math.min(viewW - marginX, Math.max(marginX, rawX));
        const py = Math.min(maxPy, Math.max(minPy, rawY));
        el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -100%)`;
        el.style.opacity = '1';
      }
    };
    projectFnRef.current = projectAnnotations;

    const reducedMotion = Boolean(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    );

    let flyTarget: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
    const onControlsStart = () => {
      flyTarget = null;
    };
    controls.addEventListener('start', onControlsStart);

    const flyTo = (pos: [number, number, number], target: [number, number, number]) => {
      if (reducedMotion) {
        camera.position.set(pos[0], pos[1], pos[2]);
        controls.target.set(target[0], target[1], target[2]);
        controls.update();
        composer.render();
        projectAnnotations();
        return;
      }
      flyTarget = {
        pos: new THREE.Vector3(pos[0], pos[1], pos[2]),
        target: new THREE.Vector3(target[0], target[1], target[2]),
      };
    };
    flyToFnRef.current = flyTo;

    const renderPass = new RenderPass(scene, camera);
    const mergedParams = paramsRef.current;
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(viewW, viewH),
      mergedParams.bloomStrength,
      mergedParams.bloomRadius,
      mergedParams.bloomThreshold,
    );
    bloomPassRef.current = bloomPass;
    const outputPass = new OutputPass();

    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    const requestRender = () => {
      if (!disposed) {
        updateCopperplateUniforms(scene, paramsRef.current, undefined, worldRef.current);
        composer.render();
        projectAnnotations();
      }
    };

    const hooks = setupScene({ scene, camera, controls, flyTo, requestRender });
    updateCopperplateUniforms(scene, mergedParams, 0, world);

    // Raycasting for clickable / hoverable 3D parts
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos: { x: number; y: number } | null = null;
    let lastHovered: string | null = null;

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const pickPart = (clientX: number, clientY: number): string | null => {
      updatePointer(clientX, clientY);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      for (const h of hits) {
        const pid = findPartId(h.object);
        if (pid) return pid;
      }
      return null;
    };

    const onPointerMove = (e: PointerEvent) => {
      const pid = pickPart(e.clientX, e.clientY);
      renderer.domElement.style.cursor = pid ? 'pointer' : 'grab';
      if (pid !== lastHovered) {
        lastHovered = pid;
        hooks.onHoverPart?.(pid);
        composer.render();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!downPos) return;
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      downPos = null;
      if (dist >= 6) return;
      const pid = pickPart(e.clientX, e.clientY);
      if (pid) {
        hooks.onClickPart?.(pid);
        composer.render();
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      onUnavailableRef.current?.();
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const ro = new ResizeObserver(() => {
      viewW = Math.max(300, host.clientWidth);
      viewH = Math.max(240, host.clientHeight);
      camera.aspect = viewW / viewH;
      camera.updateProjectionMatrix();
      renderer.setSize(viewW, viewH);
      composer.setSize(viewW, viewH);
      bloomPass.resolution.set(viewW, viewH);
      composer.render();
      projectAnnotations();
    });
    ro.observe(host);

    let raf = 0;
    let lastTs = performance.now();
    const startTs = lastTs;
    let frameCount = 0;
    let fpsTimer = lastTs;
    let disposed = false;

    const renderFrame = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      const elapsed = (now - startTs) / 1000;
      lastTs = now;

      if (!reducedMotion) {
        if (flyTarget) {
          const alpha = 1 - Math.exp(-5.5 * dt);
          camera.position.lerp(flyTarget.pos, alpha);
          controls.target.lerp(flyTarget.target, alpha);
          if (
            camera.position.distanceTo(flyTarget.pos) < 0.025 &&
            controls.target.distanceTo(flyTarget.target) < 0.02
          ) {
            camera.position.copy(flyTarget.pos);
            controls.target.copy(flyTarget.target);
            flyTarget = null;
          }
        }
        hooks.update?.(dt, elapsed);
      }
      updateCopperplateUniforms(scene, paramsRef.current, elapsed, worldRef.current);
      controls.update();
      composer.render();
      projectAnnotations();

      frameCount += 1;
      if (now - fpsTimer >= 500) {
        const fps = Math.round((frameCount * 1000) / (now - fpsTimer));
        onFpsRef.current?.(fps);
        frameCount = 0;
        fpsTimer = now;
      }

      if (!reducedMotion && !document.hidden) {
        raf = requestAnimationFrame(renderFrame);
      }
    };

    if (reducedMotion) {
      controls.addEventListener('change', () => {
        composer.render();
        projectAnnotations();
      });
      composer.render();
      projectAnnotations();
    } else {
      raf = requestAnimationFrame(renderFrame);
    }

    const onVisibility = () => {
      if (!reducedMotion && !document.hidden && !disposed) {
        cancelAnimationFrame(raf);
        lastTs = performance.now();
        fpsTimer = lastTs;
        frameCount = 0;
        raf = requestAnimationFrame(renderFrame);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.removeEventListener('start', onControlsStart);
      hooks.dispose?.();
      controls.dispose();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose?.();
        const mat = mesh.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose?.();
      });
      composer.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      sceneRef.current = null;
      bloomPassRef.current = null;
      composerRef.current = null;
      flyToFnRef.current = null;
      projectFnRef.current = null;
      camInitRef.current = false;
    };
    // Intentionally mount WebGL context once per setupScene identity
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glSupported, setupScene]);

  // Step-by-step camera choreography + explicit reset
  const camPosX = cameraPosition[0];
  const camPosY = cameraPosition[1];
  const camPosZ = cameraPosition[2];
  const camTargetX = cameraTarget[0];
  const camTargetY = cameraTarget[1];
  const camTargetZ = cameraTarget[2];

  useEffect(() => {
    if (!camInitRef.current) {
      camInitRef.current = true;
      return;
    }
    flyToFnRef.current?.([camPosX, camPosY, camPosZ], [camTargetX, camTargetY, camTargetZ]);
  }, [camPosX, camPosY, camPosZ, camTargetX, camTargetY, camTargetZ, cameraResetNonce]);

  // Live uniform & world update without recreating WebGL context
  useEffect(() => {
    const merged = { ...COPPERPLATE_DEFAULTS, ...(params ?? {}) };
    paramsRef.current = merged;
    worldRef.current = world;

    const scene = sceneRef.current;
    if (scene) {
      scene.background = new THREE.Color(WORLD_PALETTES[world].bgMid);
      updateCopperplateUniforms(scene, merged, undefined, world);
    }
    const bloom = bloomPassRef.current;
    if (bloom) {
      bloom.threshold = merged.bloomThreshold;
      bloom.strength = merged.bloomStrength;
      bloom.radius = merged.bloomRadius;
    }
    composerRef.current?.render();
    projectFnRef.current?.();
  }, [world, params, renderTrigger, annotations]);

  if (!glSupported) {
    return null;
  }

  const vignetteStrength = params?.vignetteStrength ?? COPPERPLATE_DEFAULTS.vignetteStrength;

  return (
    <div
      data-testid={testId}
      className={`relative h-full w-full overflow-hidden rounded-[var(--radius-card)] ${className}`}
    >
      <div ref={containerRef} className="h-full w-full" />
      {annotations && annotations.length > 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden="true">
          {annotations.map((ann) => {
            const palette = PIN_TONE_CLASSES[ann.tone ?? 'gold'];
            return (
              <div
                key={ann.id}
                data-testid={`spatial-pin-${ann.id}`}
                ref={(el) => {
                  if (el) annNodesRef.current.set(ann.id, el);
                  else annNodesRef.current.delete(ann.id);
                }}
                style={{
                  opacity: 0,
                  transition: 'opacity 180ms ease',
                  willChange: 'transform, opacity',
                }}
                className="pointer-events-none absolute left-0 top-0 flex flex-col items-center"
              >
                <div
                  className={`max-w-[180px] rounded-[var(--radius-tag)] border bg-[#070B1A]/90 px-2.5 py-1 text-center shadow-lg sm:max-w-[235px] ${palette.border}`}
                >
                  <div className={`text-[14px] font-medium leading-tight ${palette.label}`}>
                    {ann.label}
                  </div>
                  {ann.sublabel && (
                    <div className={`mt-0.5 text-[14px] leading-tight opacity-90 ${palette.sub}`}>
                      {ann.sublabel}
                    </div>
                  )}
                </div>
                <div className={`h-3.5 w-px ${palette.stem}`} />
                <div className={`h-[7px] w-[7px] rounded-full ring-2 ring-[#070B1A]/85 ${palette.dot}`} />
              </div>
            );
          })}
        </div>
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 48%, transparent 52%, rgba(3, 6, 16, ${vignetteStrength}) 100%)`,
        }}
      />
      <div className="wallpaper-grain-overlay" aria-hidden="true" />
    </div>
  );
}
