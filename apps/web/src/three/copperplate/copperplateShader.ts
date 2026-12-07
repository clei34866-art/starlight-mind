import * as THREE from 'three';

export type CopperplateWorld = 'sky' | 'sea' | 'nihilism';

export type CopperplateRole =
  | 'obsidian'
  | 'wood'
  | 'brass'
  | 'glass'
  | 'ceramic'
  | 'emissive'
  | 'silhouette'
  | 'burgundy'
  | 'emerald'
  | 'indigo';

const ROLE_CODE: Record<CopperplateRole, number> = {
  obsidian: 0,
  wood: 1,
  brass: 2,
  glass: 3,
  ceramic: 4,
  emissive: 5,
  silhouette: 6,
  burgundy: 7,
  emerald: 8,
  indigo: 9,
};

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
  grainOpacity: 0.022,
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
uniform float uDimFactor;
uniform vec3 uSignalTint;
uniform float uTime;
uniform float uRole;
uniform float uOpacity;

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
  float halfW = clamp(widthScale * 0.56, 0.2, 1.85);
  return 1.0 - smoothstep(halfW - 0.3, halfW + 0.45, phase);
}

float causticWaves(vec2 p, float t) {
  float w1 = sin(p.x * 2.1 + t * 0.85 + sin(p.y * 1.7 - t * 0.6));
  float w2 = cos(p.y * 2.4 - t * 0.75 + cos(p.x * 1.5 + t * 0.5));
  float ridge = 1.0 - abs(w1 + w2) * 0.5;
  return pow(clamp(ridge, 0.0, 1.0), 3.6);
}

void main() {
  vec3 N = normalize(vNormalWorld);
  vec3 V_world = normalize(cameraPosition - vWorldPos);
  vec3 V = normalize(vViewPos);
  vec3 Nv = normalize(vNormalView);

  // Studio museum lighting (overhead key + soft opposite rim fill)
  vec3 L1 = normalize(vec3(0.42, 0.86, 0.52));
  vec3 L2 = normalize(vec3(-0.6, 0.35, -0.5));
  vec3 H1 = normalize(L1 + V_world);

  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0) * 0.25;
  float spec = pow(max(dot(N, H1), 0.0), 28.0);
  float lum = clamp(diff1 * 0.74 + diff2 + 0.14 + uToneBias, 0.0, 1.0);

  // Fine copperplate screen-space hatches
  float spacing = clamp(420.0 / max(16.0, uHatchDensity), 4.0, 20.0);
  vec2 sc = gl_FragCoord.xy;
  float hNeg45 = hatchPattern(sc, -0.785398, spacing, uLineWidth);
  float hPos45 = hatchPattern(sc, 0.785398, spacing * 1.12, uLineWidth * 0.85);
  float hWood = hatchPattern(sc, -0.14, spacing * 0.95, uLineWidth * 0.72);

  // Crisp silhouette & crease contour detection
  float ndotv = clamp(abs(dot(Nv, V)), 0.0, 1.0);
  float fresnelExp = (uRole < 1.5) ? 4.4 : 2.6;
  float fresnel = pow(1.0 - ndotv, fresnelExp);
  float normalEdge = clamp(length(fwidth(N)) * 1.9, 0.0, 1.0);
  float contour = clamp(max(fresnel * 0.92, normalEdge * 0.82) * uOutlineStrength, 0.0, 1.0);

  vec3 col = uBgDeep;
  float alpha = uOpacity;

  int role = int(uRole + 0.5);

  if (role == 6) {
    // Silhouette: sleek pitch-dark matte figure with crisp etched antique-gold contour
    col = uBgDeep * 0.52;
    float edgeGlow = pow(1.0 - ndotv, 4.6) + normalEdge * 0.35;
    col = mix(col, uGoldLight * uGoldBrightness, clamp(edgeGlow * 0.92, 0.0, 1.0));
    col += uGoldBright * uHighlight * (0.12 + 0.42 * clamp(edgeGlow, 0.0, 1.0));
  } else if (role == 3) {
    // Glass: translucent dark crystal body + luminous Fresnel rim & specular glint
    float rim = clamp(pow(1.0 - ndotv, 1.9) * 1.25 + normalEdge * 0.4, 0.0, 1.0);
    float sheen = pow(max(dot(N, H1), 0.0), 42.0);
    col = mix(uShadowTint * 1.35, uGoldLight * uGoldBrightness, rim * 0.78);
    col += uGoldBright * sheen * 0.72;
    alpha = clamp(0.14 + rim * 0.62 + sheen * 0.35 + uHighlight * 0.25, 0.0, 0.88);
  } else if (role == 5) {
    // Emissive: controlled scientific light source (default gold, or custom uSignalTint)
    float core = clamp(0.32 + lum * 0.38, 0.0, 1.0);
    float boost = clamp(0.35 + uEmissiveBoost + uHighlight * 0.5, 0.0, 1.35);
    col = mix(uGoldAntique, uGoldLight, core) * uGoldBrightness;
    col = mix(col, uGoldBright, clamp(boost * 0.55, 0.0, 1.0)) * (0.75 + boost * 0.55);
    float customTint = clamp(length(uSignalTint - vec3(1.0)) * 3.0, 0.0, 1.0);
    vec3 tinted = uSignalTint * (0.45 + 0.42 * core + boost * 0.52);
    col = mix(col, tinted, customTint);
  } else if (role == 2) {
    // Brass: sculpted burnished antique brass hardware & bevel speculars
    vec3 brassDark = mix(uBgDeep, uGoldAntique, 0.22);
    vec3 brassMid = mix(uGoldAntique * 0.55, uGoldBase * 0.62, lum);
    float hatchMask = (1.0 - smoothstep(0.28, 0.68, lum)) * hNeg45 * 0.48;
    col = mix(brassDark, brassMid, smoothstep(0.12, 0.85, lum));
    col = mix(col, uGoldAntique * 0.42, hatchMask);
    col += uGoldBright * spec * 0.72 * uGoldBrightness;
    vec3 edgeCol = mix(uGoldLight, uGoldBright, clamp(uHighlight, 0.0, 1.0)) * uGoldBrightness;
    col = mix(col, edgeCol, contour * 0.82);
  } else if (role == 1) {
    // Wood: dark smoked walnut / mahogany lab furniture with fine woodcut lines
    vec3 woodDark = mix(uBgDeep, uGoldAntique, 0.06);
    vec3 woodLit = mix(uShadowTint, uGoldAntique * 0.20, lum * 0.72);
    float hatch = hWood * (0.22 + (1.0 - lum) * 0.28);
    col = mix(woodDark, woodLit, lum);
    col = mix(col, uGoldAntique * 0.24 * uGoldBrightness, hatch * 0.55);
    col += uGoldLight * spec * 0.14;
    col = mix(col, uGoldLight * 0.78 * uGoldBrightness, contour * 0.50);
  } else if (role == 4) {
    // Ceramic / Etched Plate: kymograph drum, meter face, stele, tally board
    vec3 slateBase = mix(uShadowTint * 1.15, uGoldBase * 0.24, lum * 0.85);
    float fineHatch = max(hNeg45 * 0.42, hPos45 * (1.0 - lum) * 0.32);
    col = mix(slateBase, uGoldLight * 0.46 * uGoldBrightness, fineHatch * 0.58);
    col = mix(col, uGoldLight * uGoldBrightness, contour * 0.85);
  } else if (role >= 7) {
    // Nocturnal velvet upholstery accents (7=burgundy, 8=emerald, 9=indigo)
    vec3 tint = role == 7
      ? vec3(0.085, 0.022, 0.032)
      : role == 8
        ? vec3(0.018, 0.068, 0.048)
        : vec3(0.022, 0.038, 0.092);
    col = mix(uBgDeep, tint, 0.48 + lum * 0.42);
    float hatch = max(hNeg45, hPos45 * 0.7) * (1.0 - lum * 0.55);
    col = mix(col, uGoldAntique * 0.38 * uGoldBrightness, hatch * 0.52);
    col = mix(col, uGoldLight * 0.78 * uGoldBrightness, contour * 0.72);
  } else {
    // Obsidian (default 0): deep nocturnal chassis/walls, quiet midtones & crisp rims
    vec3 bodyBase = mix(uBgDeep, uShadowTint * 1.08, lum * 0.62);
    float midBand = smoothstep(0.14, 0.42, lum) * (1.0 - smoothstep(0.62, 0.92, lum));
    float shadowBand = 1.0 - smoothstep(0.15, 0.45, lum);
    float lineMask = max(hNeg45 * (0.45 * midBand + 0.65 * shadowBand), hPos45 * shadowBand * 0.58);
    col = mix(bodyBase, uGoldAntique * 0.22 * uGoldBrightness, lineMask * 0.46);
    col += uGoldLight * spec * 0.12;
    vec3 edgeCol = mix(uGoldBase, uGoldLight, clamp(uHighlight, 0.0, 1.0)) * uGoldBrightness;
    col = mix(col, edgeCol, contour * 0.52);
  }

  // Sea-world top-down caustic veins (subtle golden-teal shimmer on stone/metal surfaces)
  if (uCausticsIntensity > 0.001 && role != 6 && role != 5) {
    float topMask = smoothstep(-0.15, 0.85, N.y);
    float cVal = causticWaves(vWorldPos.xz * 0.78 + vec2(vWorldPos.y * 0.18), uTime);
    col += mix(uGoldBase, vec3(0.28, 0.56, 0.55), 0.35) * cVal * uCausticsIntensity * topMask * 0.28;
  }

  // Controlled gold focus highlight when hovered/active
  if (role != 5 && role != 6) {
    float boost = clamp(uEmissiveBoost * 0.55 + uHighlight * 0.42, 0.0, 1.1);
    if (boost > 0.001) {
      col += uGoldBright * boost * (0.09 + 0.45 * contour);
    }
  }

  // Subtle film grain matching art-pack tokens.css
  float noise = (hash12(gl_FragCoord.xy + fract(uTime * 13.7)) - 0.5) * 2.0;
  col += noise * uGrainOpacity * 0.20;

  // Stage spotlight / background dimming control
  col *= clamp(uDimFactor, 0.18, 1.45);

  gl_FragColor = vec4(max(col, vec3(0.0)), alpha);
}
`;

export interface CreateCopperplateMaterialOptions {
  world: CopperplateWorld;
  role?: CopperplateRole;
  params?: Partial<CopperplateParams>;
  toneBias?: number;
  emissiveBoost?: number;
  side?: THREE.Side;
  opacity?: number;
}

export function createCopperplateMaterial(
  opts: CreateCopperplateMaterialOptions,
): THREE.ShaderMaterial {
  const palette = WORLD_PALETTES[opts.world];
  const role: CopperplateRole = opts.role ?? 'obsidian';
  const isGlass = role === 'glass';
  const isSilhouette = role === 'silhouette';
  const merged = {
    ...COPPERPLATE_DEFAULTS,
    causticsIntensity: opts.world === 'sea' ? COPPERPLATE_DEFAULTS.causticsIntensity : 0,
    ...(opts.params ?? {}),
  };

  const mat = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    side: opts.side ?? (isGlass || isSilhouette ? THREE.DoubleSide : THREE.FrontSide),
    transparent: isGlass || (opts.opacity !== undefined && opts.opacity < 1),
    depthWrite: !isGlass,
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
      uEmissiveBoost: { value: opts.emissiveBoost ?? (role === 'emissive' ? 0.35 : 0) },
      uHighlight: { value: 0 },
      uDimFactor: { value: 1.0 },
      uSignalTint: { value: new THREE.Color('#FFFFFF') },
      uTime: { value: 0 },
      uRole: { value: ROLE_CODE[role] },
      uOpacity: { value: opts.opacity ?? 1.0 },
    },
  });
  mat.userData.isCopperplateShader = true;
  mat.userData.copperplateWorld = opts.world;
  mat.userData.copperplateRole = role;
  return mat;
}

export function createEngravingLineMaterial(opts?: {
  color?: string;
  opacity?: number;
}): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({
    color: new THREE.Color(opts?.color ?? '#E8C47A'),
    transparent: (opts?.opacity ?? 1) < 1,
    opacity: opts?.opacity ?? 0.65,
  });
}

/**
 * 剪影材质：项目书 P3 硬约束（不建人物与动物 3D 模型，必要时一律使用暗金细边剪影）。
 */
export function createSilhouetteMaterial(world: CopperplateWorld): THREE.ShaderMaterial {
  return createCopperplateMaterial({
    world,
    role: 'silhouette',
    side: THREE.DoubleSide,
    params: {
      outlineStrength: 1.25,
      goldBrightness: 0.95,
      causticsIntensity: 0,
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

export function setCopperplateEmissive(obj: THREE.Object3D, boost: number): void {
  obj.traverse((child) => {
    const mat = (child as THREE.Mesh).material;
    if (!mat) return;
    const mats = Array.isArray(mat) ? mat : [mat];
    for (const m of mats) {
      if (m instanceof THREE.ShaderMaterial && m.userData.isCopperplateShader && m.uniforms.uEmissiveBoost) {
        m.uniforms.uEmissiveBoost.value = boost;
      }
    }
  });
}

export function setCopperplateDim(obj: THREE.Object3D, factor: number): void {
  const clamped = Math.max(0.18, Math.min(1.45, factor));
  obj.traverse((child) => {
    const mat = (child as THREE.Mesh).material;
    if (!mat) return;
    const mats = Array.isArray(mat) ? mat : [mat];
    for (const m of mats) {
      if (m instanceof THREE.ShaderMaterial && m.userData.isCopperplateShader && m.uniforms.uDimFactor) {
        m.uniforms.uDimFactor.value = clamped;
      } else if (m instanceof THREE.LineBasicMaterial) {
        if (m.userData.baseOpacity === undefined) {
          m.userData.baseOpacity = m.opacity;
        }
        m.transparent = true;
        m.opacity = Math.max(0.05, (m.userData.baseOpacity as number) * Math.min(1.15, clamped));
      }
    }
  });
}

export function setCopperplateSignalColor(obj: THREE.Object3D, hex: string): void {
  obj.traverse((child) => {
    const mat = (child as THREE.Mesh).material;
    if (!mat) return;
    const mats = Array.isArray(mat) ? mat : [mat];
    for (const m of mats) {
      if (m instanceof THREE.ShaderMaterial && m.userData.isCopperplateShader && m.uniforms.uSignalTint) {
        (m.uniforms.uSignalTint.value as THREE.Color).set(hex);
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
