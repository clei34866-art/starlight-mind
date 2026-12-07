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

interface CopperplateViewportProps {
  world: CopperplateWorld;
  params?: Partial<CopperplateParams>;
  cameraPosition?: [number, number, number];
  cameraTarget?: [number, number, number];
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
  const paramsRef = useRef<CopperplateParams>({ ...COPPERPLATE_DEFAULTS, ...(params ?? {}) });
  const worldRef = useRef<CopperplateWorld>(world);
  const onFpsRef = useRef(onFpsSample);
  const onUnavailableRef = useRef(onWebGLUnavailable);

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

    const width = Math.max(300, host.clientWidth || 800);
    const height = Math.max(240, host.clientHeight || 560);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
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
    renderer.setSize(width, height);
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
    controls.minDistance = 2.0;
    controls.maxDistance = 16.0;
    controls.maxPolarAngle = Math.PI * 0.88;
    controls.target.set(cameraTarget[0], cameraTarget[1], cameraTarget[2]);
    controls.update();

    const composer = new EffectComposer(renderer);
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    composer.setSize(width, height);
    composerRef.current = composer;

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
        return;
      }
      flyTarget = {
        pos: new THREE.Vector3(pos[0], pos[1], pos[2]),
        target: new THREE.Vector3(target[0], target[1], target[2]),
      };
    };

    const renderPass = new RenderPass(scene, camera);
    const mergedParams = paramsRef.current;
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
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
      const w = Math.max(300, host.clientWidth);
      const h = Math.max(240, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
      bloomPass.resolution.set(w, h);
      composer.render();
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
      controls.addEventListener('change', () => composer.render());
      composer.render();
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
      sceneRef.current = null;
      bloomPassRef.current = null;
      composerRef.current = null;
    };
    // Intentionally mount WebGL context once per setupScene identity
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glSupported, setupScene]);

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
  }, [world, params, renderTrigger]);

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
