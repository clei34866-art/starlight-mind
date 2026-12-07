import * as THREE from 'three';

export type CopperplateWorld = 'sky' | 'sea' | 'nihilism';

export interface CopperplateParams {
  hatchDensity: number;
  lineWidth: number;
  goldBrightness: number;
  outlineStrength: number;
  grainOpacity: number;
  bloomThreshold: number;
  bloomStrength: number;
  bloomRadius: number;
  vignetteStrength: number;
  causticsIntensity: number;
}

export const COPPERPLATE_DEFAULTS: CopperplateParams = {
  hatchDensity: 56,
  lineWidth: 0.95,
  goldBrightness: 1.0,
  outlineStrength: 1.05,
  grainOpacity: 0.055,
  bloomThreshold: 0.72,
  bloomStrength: 0.42,
  bloomRadius: 0.55,
  vignetteStrength: 0.32,
  causticsIntensity: 0.38,
};

export const WORLD_PALETTES: Record<
  CopperplateWorld,
  { bgDeep: string; bgMid: string; bgLight: string; shadowTint: string }
> = {
  sky: {
    bgDeep: '#070B1A',
    bgMid: '#0A0F24',
    bgLight: '#1B2350',
    shadowTint: '#0D1433',
  },
  sea: {
    bgDeep: '#030F15',
    bgMid: '#04141C',
    bgLight: '#0B3D44',
    shadowTint: '#062029',
  },
  nihilism: {
    bgDeep: '#05070F',
    bgMid: '#05070F',
    bgLight: '#0B0F20',
    shadowTint: '#070A14',
  },
};

const VERTEX_SHADER = /* glsl */ `
varying vec3 vNormalView;
varying vec3 vViewPos;
varying vec3 vWorldPos;
varying vec3 vNormalWorld;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPosition.xyz;
  vNormalWorld = normalize(mat3(modelMatrix) * normal);

  vec4 mvPosition = viewMatrix * worldPosition;
  vViewPos = -mvPosition.xyz;
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uBgDeep;
uniform vec3 uShadowTint;
uniform vec3 uGoldBase;
uniform vec3 uGoldLight;
uniform vec3 uGoldBright;
uniform vec3 uGoldAntique;
uniform float uHatchDensity;
uniform float uLineWidth;
uniform float uGoldBrightness;
uniform float uOutlineStrength;
uniform float uGrainOpacity;
uniform float uCausticsIntensity;
uniform float uToneBias;
uniform float uEmissiveBoost;
uniform float uHighlight;
uniform float uTime;

varying vec3 vNormalView;
varying vec3 vViewPos;
varying vec3 vWorldPos;
varying vec3 vNormalWorld;
varying vec2 vUv;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float hatchPattern(vec2 coord, float angleRad, float freq, float widthScale) {
  float c = cos(angleRad);
  float s = sin(angleRad);
  float proj = coord.x * c + coord.y * s;
  float phase = abs(fract(proj / max(3.5, freq) - 0.5) - 0.5) * max(3.5, freq);
  float halfW = clamp(widthScale * 0.72, 0.25, 2.2);
  return 1.0 - smoothstep(halfW - 0.35, halfW + 0.55, phase);
}

float causticWaves(vec2 p, float t) {
  float w1 = sin(p.x * 2.1 + t * 0.85 + sin(p.y * 1.7 - t * 0.6));
  float w2 = cos(p.y * 2.4 - t * 0.75 + cos(p.x * 1.5 + t * 0.5));
  float ridge = 1.0 - abs(w1 + w2) * 0.5;
  return pow(clamp(ridge, 0.0, 1.0), 3.6);
}

void main() {
  vec3 N = normalize(vNormalWorld);
  vec3 V = normalize(vViewPos);
  vec3 Nv = normalize(vNormalView);

  // Soft top-down key light + subtle rim fill (DESIGN.md §3)
  vec3 L1 = normalize(vec3(0.35, 0.88, 0.45));
  vec3 L2 = normalize(vec3(-0.5, 0.3, -0.6));
  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0) * 0.28;
  float lum = clamp(diff1 * 0.72 + diff2 + 0.24 + uToneBias, 0.0, 1.0);

  // Screen-space copperplate hatching coordinates
  float spacing = clamp(440.0 / max(16.0, uHatchDensity), 3.8, 20.0);
  vec2 sc = gl_FragCoord.xy;
  float hNeg45 = hatchPattern(sc, -0.785398, spacing, uLineWidth);
  float hPos45 = hatchPattern(sc, 0.785398, spacing * 1.12, uLineWidth * 0.88);
  float hHoriz = hatchPattern(sc, 0.0, spacing * 1.35, uLineWidth * 0.75);

  vec3 col = uBgDeep;
  float lineMask = 0.0;

  if (lum > 0.72) {
    // Bright plane: sparse single diagonal lines & warm gold highlight
    lineMask = hNeg45 * 0.45;
    col = mix(uShadowTint * 1.35, uGoldBase * 0.55, 0.42);
    col = mix(col, uGoldLight * uGoldBrightness, lineMask * 0.78);
  } else if (lum > 0.42) {
    // Mid-tone: regular -45deg parallel copperplate hatching
    lineMask = hNeg45 * 0.82;
    col = mix(uShadowTint, uGoldAntique * 0.45, 0.35);
    col = mix(col, uGoldBase * uGoldBrightness, lineMask * 0.88);
  } else if (lum > 0.18) {
    // Shadow: dense crossed -45deg +45deg hatching
    lineMask = max(hNeg45 * 0.88, hPos45 * 0.74);
    col = mix(uBgDeep, uShadowTint, 0.55);
    col = mix(col, uGoldAntique * uGoldBrightness, lineMask * 0.82);
  } else {
    // Deep shadow: dark matte ground with subtle triple cross-hatch
    lineMask = max(max(hNeg45, hPos45), hHoriz) * 0.42;
    col = uBgDeep;
    col = mix(col, uGoldAntique * 0.65 * uGoldBrightness, lineMask * 0.55);
  }

  // Normal-derivative + Fresnel silhouette contour outline
  float fresnel = pow(1.0 - clamp(abs(dot(Nv, V)), 0.0, 1.0), 2.35);
  float normalEdge = clamp(length(fwidth(N)) * 2.1, 0.0, 1.0);
  float contour = clamp(max(fresnel * 1.05, normalEdge * 0.85) * uOutlineStrength, 0.0, 1.0);
  vec3 edgeColor = mix(uGoldLight, uGoldBright, clamp(uHighlight, 0.0, 1.0)) * uGoldBrightness;
  col = mix(col, edgeColor, contour * 0.92);

  // Sea-world top-down caustic veins
  if (uCausticsIntensity > 0.001) {
    float topMask = smoothstep(-0.15, 0.85, N.y);
    float cVal = causticWaves(vWorldPos.xz * 0.78 + vec2(vWorldPos.y * 0.18), uTime);
    col += mix(uGoldBase, vec3(0.45, 0.76, 0.74), 0.35) * cVal * uCausticsIntensity * topMask * 0.65;
  }

  // Restrained gold bloom focus exclusively for interactive highlighted parts / emissive accents
  float boost = clamp(uEmissiveBoost + uHighlight * 0.34, 0.0, 1.15);
  if (boost > 0.001) {
    col += uGoldBright * boost * (0.16 + 0.52 * contour + 0.22 * lineMask);
  }

  // Unified film grain matching art-pack tokens.css
  float noise = (hash12(gl_FragCoord.xy + fract(uTime * 13.7)) - 0.5) * 2.0;
  col += noise * uGrainOpacity * 0.45;

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`;

export interface CreateCopperplateMaterialOptions {
  world: CopperplateWorld;
  params?: Partial<CopperplateParams>;
  toneBias?: number;
  emissiveBoost?: number;
  side?: THREE.Side;
}

export function createCopperplateMaterial(
  opts: CreateCopperplateMaterialOptions,
): THREE.ShaderMaterial {
  const palette = WORLD_PALETTES[opts.world];
  const merged = {
    ...COPPERPLATE_DEFAULTS,
    causticsIntensity: opts.world === 'sea' ? COPPERPLATE_DEFAULTS.causticsIntensity : 0,
    ...(opts.params ?? {}),
  };

  const mat = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    side: opts.side ?? THREE.FrontSide,
    uniforms: {
      uBgDeep: { value: new THREE.Color(palette.bgDeep) },
      uShadowTint: { value: new THREE.Color(palette.shadowTint) },
      uGoldBase: { value: new THREE.Color('#D9A441') },
      uGoldLight: { value: new THREE.Color('#E8C47A') },
      uGoldBright: { value: new THREE.Color('#F2DCA8') },
      uGoldAntique: { value: new THREE.Color('#9A7432') },
      uHatchDensity: { value: merged.hatchDensity },
      uLineWidth: { value: merged.lineWidth },
      uGoldBrightness: { value: merged.goldBrightness },
      uOutlineStrength: { value: merged.outlineStrength },
      uGrainOpacity: { value: merged.grainOpacity },
      uCausticsIntensity: {
        value: opts.world === 'sea' ? merged.causticsIntensity : 0,
      },
      uToneBias: { value: opts.toneBias ?? 0 },
      uEmissiveBoost: { value: opts.emissiveBoost ?? 0 },
      uHighlight: { value: 0 },
      uTime: { value: 0 },
    },
  });
  mat.userData.isCopperplateShader = true;
  mat.userData.copperplateWorld = opts.world;
  return mat;
}

export function createEngravingLineMaterial(opts?: {
  color?: string;
  opacity?: number;
}): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({
    color: new THREE.Color(opts?.color ?? '#E8C47A'),
    transparent: (opts?.opacity ?? 1) < 1,
    opacity: opts?.opacity ?? 0.85,
  });
}

/**
 * 剪影材质：项目书 P3 硬约束（不建人物与动物 3D 模型，必要时一律使用暗金细边剪影）。
 */
export function createSilhouetteMaterial(world: CopperplateWorld): THREE.ShaderMaterial {
  return createCopperplateMaterial({
    world,
    toneBias: -0.45,
    params: {
      hatchDensity: 84,
      lineWidth: 0.65,
      outlineStrength: 1.35,
      goldBrightness: 0.9,
      causticsIntensity: world === 'sea' ? 0.18 : 0,
    },
  });
}

export function setCopperplateHighlight(obj: THREE.Object3D, highlighted: boolean): void {
  const val = highlighted ? 1.0 : 0.0;
  obj.traverse((child) => {
    const mat = (child as THREE.Mesh).material;
    if (!mat) return;
    const mats = Array.isArray(mat) ? mat : [mat];
    for (const m of mats) {
      if (m instanceof THREE.ShaderMaterial && m.userData.isCopperplateShader && m.uniforms.uHighlight) {
        m.uniforms.uHighlight.value = val;
      }
    }
  });
}

export function updateCopperplateUniforms(
  root: THREE.Object3D,
  params: Partial<CopperplateParams>,
  timeSec?: number,
  worldOverride?: CopperplateWorld,
): void {
  root.traverse((child) => {
    const mat = (child as THREE.Mesh).material;
    if (!mat) return;
    const mats = Array.isArray(mat) ? mat : [mat];
    for (const m of mats) {
      if (!(m instanceof THREE.ShaderMaterial) || !m.userData.isCopperplateShader) continue;
      const u = m.uniforms;
      if (worldOverride) {
        const pal = WORLD_PALETTES[worldOverride];
        m.userData.copperplateWorld = worldOverride;
        if (u.uBgDeep) (u.uBgDeep.value as THREE.Color).set(pal.bgDeep);
        if (u.uShadowTint) (u.uShadowTint.value as THREE.Color).set(pal.shadowTint);
      }
      const activeWorld = (m.userData.copperplateWorld as CopperplateWorld) ?? 'sky';
      if (params.hatchDensity !== undefined && u.uHatchDensity) {
        u.uHatchDensity.value = params.hatchDensity;
      }
      if (params.lineWidth !== undefined && u.uLineWidth) {
        u.uLineWidth.value = params.lineWidth;
      }
      if (params.goldBrightness !== undefined && u.uGoldBrightness) {
        u.uGoldBrightness.value = params.goldBrightness;
      }
      if (params.outlineStrength !== undefined && u.uOutlineStrength) {
        u.uOutlineStrength.value = params.outlineStrength;
      }
      if (params.grainOpacity !== undefined && u.uGrainOpacity) {
        u.uGrainOpacity.value = params.grainOpacity;
      }
      if (params.causticsIntensity !== undefined && u.uCausticsIntensity) {
        u.uCausticsIntensity.value =
          activeWorld === 'sea' ? params.causticsIntensity : 0;
      }
      if (timeSec !== undefined && u.uTime) {
        u.uTime.value = timeSec;
      }
    }
  });
}
