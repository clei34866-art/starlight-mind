import { useEffect, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';

interface DiveTransition3DProps {
  progressRef: MutableRefObject<number>;
  direction: 'dive' | 'rise';
  onWebGLUnavailable?: () => void;
}

const VERT = /* glsl */ `
attribute float aSeed;
attribute float aSize;
uniform float uProgress;
uniform float uTime;
varying float vMorph;
varying float vTwinkle;
varying float vAboveWater;

void main() {
  vec3 p = position;
  // Subtle buoyant upward drift as camera dives or water flows
  p.y += sin(uTime * 1.4 + aSeed * 6.2831) * 0.45 + uProgress * 4.2 * (0.4 + aSeed);
  p.x += cos(uTime * 0.8 + aSeed * 12.56) * 0.25 * uProgress;

  vAboveWater = smoothstep(-1.5, 2.2, p.y);
  vMorph = clamp(uProgress * 1.15 - vAboveWater * 0.25, 0.0, 1.0);
  vTwinkle = 0.65 + 0.35 * sin(uTime * 3.2 + aSeed * 19.0);

  vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = aSize * (280.0 / max(2.0, -mvPos.z));
  gl_Position = projectionMatrix * mvPos;
}
`;

const FRAG = /* glsl */ `
varying float vMorph;
varying float vTwinkle;
varying float vAboveWater;

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float r = length(uv);
  if (r > 1.0) discard;

  // 4-point star distance in Sky vs hollow bubble ring in Sea
  float starShape = pow(max(0.0, 1.0 - abs(uv.x) * 4.5) * max(0.0, 1.0 - abs(uv.y) * 1.1), 1.4)
                  + pow(max(0.0, 1.0 - abs(uv.y) * 4.5) * max(0.0, 1.0 - abs(uv.x) * 1.1), 1.4)
                  + exp(-r * r * 14.0) * 0.9;
  starShape = clamp(starShape, 0.0, 1.0);

  float bubbleRim = exp(-pow((r - 0.62) * 5.2, 2.0));
  float highlight = exp(-pow(length(uv - vec2(-0.28, -0.3)) * 5.5, 2.0));
  float bubbleShape = clamp(bubbleRim * 0.85 + highlight * 0.95 + (1.0 - r) * 0.12, 0.0, 1.0);

  float mask = mix(starShape, bubbleShape, vMorph);
  vec3 skyCol = vec3(0.95, 0.84, 0.56);
  vec3 seaCol = vec3(0.68, 0.94, 0.92);
  vec3 col = mix(skyCol, seaCol, vMorph);

  float alpha = mask * vTwinkle * (1.0 - smoothstep(0.88, 1.0, r));
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

/**
 * P3 F 组：3D 双界下潜/上浮转场画布（星空 Y=+16 ↔ Y=0 黄金水线 ↔ 深海 Y=-16）
 * 与路由转场纯函数进度 p ∈ [0, 1] 同步。
 */
export default function DiveTransition3D({
  progressRef,
  direction,
  onWebGLUnavailable,
}: DiveTransition3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const unavailableRef = useRef(onWebGLUnavailable);
  unavailableRef.current = onWebGLUnavailable;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      const gl = renderer.getContext();
      if (!gl || gl.isContextLost()) {
        renderer.dispose();
        throw new Error('WebGL context lost');
      }
    } catch {
      unavailableRef.current?.();
      return;
    }

    const w = Math.max(300, host.clientWidth || window.innerWidth);
    const h = Math.max(240, host.clientHeight || window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = 'block h-full w-full pointer-events-none';
    renderer.domElement.setAttribute('data-testid', 'dive-transition-3d-canvas');
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(54, w / h, 0.1, 120);

    // Waterline golden-rimmed disc at Y = 0
    const waterGeo = new THREE.CircleGeometry(28, 72);
    const waterMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uProgress: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        uniform float uTime;
        void main() {
          vUv = uv;
          vec3 pos = position;
          float d = length(pos.xy);
          pos.z += sin(d * 0.7 - uTime * 2.5) * 0.18;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform float uTime;
        void main() {
          vec2 c = vUv * 2.0 - 1.0;
          float d = length(c);
          float ripple = 0.5 + 0.5 * sin(d * 24.0 - uTime * 3.0);
          float edge = 1.0 - smoothstep(0.65, 1.0, d);
          vec3 col = mix(vec3(0.08, 0.34, 0.38), vec3(0.85, 0.65, 0.25), ripple * 0.35 + (1.0 - d) * 0.2);
          gl_FragColor = vec4(col, edge * 0.42);
        }
      `,
    });
    const waterPlane = new THREE.Mesh(waterGeo, waterMat);
    waterPlane.rotation.x = -Math.PI / 2;
    scene.add(waterPlane);

    // Golden horizon meridian ring around water surface
    const rimGeo = new THREE.TorusGeometry(11.5, 0.045, 8, 96);
    const rimMat = new THREE.MeshBasicMaterial({
      color: 0xe8c47a,
      transparent: true,
      opacity: 0.65,
    });
    const rimRing = new THREE.Mesh(rimGeo, rimMat);
    rimRing.rotation.x = Math.PI / 2;
    scene.add(rimRing);

    // 180 morphing star -> bubble particles
    const count = 180;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    const sizes = new Float32Array(count);
    let seed = direction === 'dive' ? 202612 : 122026;
    const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

    for (let i = 0; i < count; i += 1) {
      const radius = 1.6 + rand() * 14;
      const angle = rand() * Math.PI * 2;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = -18 + rand() * 36;
      positions[i * 3 + 2] = Math.sin(angle) * radius - 4;
      seeds[i] = rand();
      sizes[i] = 0.9 + rand() * 1.9;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    pGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    const pMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uProgress: { value: 0 }, uTime: { value: 0 } },
      vertexShader: VERT,
      fragmentShader: FRAG,
    });
    const points = new THREE.Points(pGeo, pMat);
    scene.add(points);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      unavailableRef.current?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    let raf = 0;
    const startTs = performance.now();
    let disposed = false;

    const tick = (now: number) => {
      if (disposed) return;
      const elapsed = (now - startTs) / 1000;
      const p = Math.max(0, Math.min(1, progressRef.current));

      // Descend from Y = +14 -> 0 -> -14
      camera.position.set(Math.sin(p * Math.PI) * 0.9, 14 - p * 28, 9.2 - Math.sin(p * Math.PI) * 2.2);
      camera.lookAt(0, (1 - p * 2) * 3.0, -3);

      waterMat.uniforms.uTime.value = elapsed;
      waterMat.uniforms.uProgress.value = p;
      pMat.uniforms.uTime.value = elapsed;
      pMat.uniforms.uProgress.value = p;

      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      waterGeo.dispose();
      waterMat.dispose();
      rimGeo.dispose();
      rimMat.dispose();
      pGeo.dispose();
      pMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [direction, progressRef]);

  return <div ref={hostRef} className="pointer-events-none absolute inset-0 h-full w-full" />;
}
