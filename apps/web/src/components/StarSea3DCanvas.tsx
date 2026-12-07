import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { DepthLayer, WorldId } from '@starlight/schema';
import { ambientAudio } from '../audio/ambientAudio';
import type { LabResult } from '../store/useUserStore';
import {
  ARMILLARY_META,
  ISM_CLUSTER_CONFIG,
  type UniverseGraphData,
  type UniversePathResult,
} from '../universe/universeModel';

function buildDegreeTickGeometry(
  innerR: number,
  outerR: number,
  count: number,
  cardinalExtra = 0,
): THREE.BufferGeometry {
  const verts = new Float32Array(count * 6);
  const cardinalStep = Math.max(1, Math.floor(count / 4));
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const isCardinal = cardinalExtra > 0 && i % cardinalStep === 0;
    const rOut = isCardinal ? outerR + cardinalExtra : outerR;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    verts[i * 6] = ca * innerR;
    verts[i * 6 + 1] = sa * innerR;
    verts[i * 6 + 2] = 0;
    verts[i * 6 + 3] = ca * rOut;
    verts[i * 6 + 4] = sa * rOut;
    verts[i * 6 + 5] = 0;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  return geo;
}

export type CameraFocusPayload =
  | { kind: 'overview' }
  | { kind: 'sky' }
  | { kind: 'sea' }
  | { kind: 'bridges' }
  | { kind: 'bridge'; bridgeId: string }
  | { kind: 'profile' }
  | { kind: 'hub'; ismId: string }
  | { kind: 'node'; nodeId: string };

export type CameraFocusCommand = CameraFocusPayload & { id: number };

interface StarSea3DCanvasProps {
  graph: UniverseGraphData;
  activeYear: number;
  selectedNodeId: string | null;
  selectedHubIsmId: string | null;
  selectedBridgeId: string | null;
  activePath: UniversePathResult | null;
  labResult: LabResult | null;
  showPersonalProfile: boolean;
  visitedNodeIds?: Record<string, string | number | boolean>;
  ringOffsets?: Record<string, number>;
  cameraCommand: CameraFocusCommand | null;
  onSelectNode: (nodeId: string) => void;
  onSelectHub: (ismId: string) => void;
  onSelectBridge: (bridgeId: string) => void;
  onCameraHorizonChange?: (world: WorldId) => void;
  onWebGLFallback?: (reason: string) => void;
}

function createGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.24, 'rgba(255, 255, 255, 0.72)');
  g.addColorStop(0.55, 'rgba(255, 255, 255, 0.22)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function getCameraPoseForCommand(
  cmd: CameraFocusCommand,
  graph: UniverseGraphData,
  labResult: LabResult | null,
): { pos: THREE.Vector3; target: THREE.Vector3 } | null {
  switch (cmd.kind) {
    case 'overview':
      return { pos: new THREE.Vector3(0, 28, 224), target: new THREE.Vector3(-14, 0, 0) };
    case 'sky':
      return { pos: new THREE.Vector3(0, 74, 128), target: new THREE.Vector3(0, 44, -4) };
    case 'sea':
      return { pos: new THREE.Vector3(0, -48, 126), target: new THREE.Vector3(0, -40, 0) };
    case 'bridges':
      return { pos: new THREE.Vector3(0, 14, 118), target: new THREE.Vector3(0, 0, 0) };
    case 'bridge': {
      const br = graph.bridgesById.get(cmd.bridgeId);
      if (!br) return null;
      const midX = (br.fromPos[0] + br.toPos[0]) * 0.5;
      const midY = (br.fromPos[1] + br.toPos[1]) * 0.5;
      const midZ = (br.fromPos[2] + br.toPos[2]) * 0.5;
      const chordDist = Math.hypot(
        br.toPos[0] - br.fromPos[0],
        br.toPos[1] - br.fromPos[1],
        br.toPos[2] - br.fromPos[2],
      );
      const dx = br.toPos[0] - br.fromPos[0];
      const dz = br.toPos[2] - br.fromPos[2];
      const xzLen = Math.hypot(dx, dz) || 1;
      let nx = -dz / xzLen;
      let nz = dx / xzLen;
      // Pick the outward-facing side relative to scene origin
      if (midX * nx + midZ * nz < 0) {
        nx = -nx;
        nz = -nz;
      }
      const camDist = Math.max(96, Math.min(168, chordDist * 1.25));
      return {
        pos: new THREE.Vector3(midX + nx * camDist + 14, midY + 10, midZ + nz * camDist + 18),
        target: new THREE.Vector3(midX * 0.72, midY * 0.85, midZ * 0.72),
      };
    }
    case 'profile': {
      if (!labResult) return null;
      const [bx, by, bz] = labResult.position3D;
      return {
        pos: new THREE.Vector3(bx + 26, by + 22, bz + 58),
        target: new THREE.Vector3(bx, by, bz),
      };
    }
    case 'hub': {
      const hub = graph.hubById.get(`ism:${cmd.ismId}`);
      if (!hub) return null;
      const [hx, hy, hz] = hub.position;
      return {
        pos: new THREE.Vector3(hx * 0.75 + 18, hy + (hub.world === 'sky' ? 18 : -10), hz + 64),
        target: new THREE.Vector3(hx, hy, hz),
      };
    }
    case 'node': {
      const n = graph.nodesById.get(cmd.nodeId);
      if (!n) return null;
      const [nx, ny, nz] = n.position;
      return {
        pos: new THREE.Vector3(nx + 14, ny + (n.world === 'sky' ? 10 : -8), nz + 38),
        target: new THREE.Vector3(nx, ny, nz),
      };
    }
  }
}

export function StarSea3DCanvas({
  graph,
  activeYear,
  selectedNodeId,
  selectedHubIsmId,
  selectedBridgeId,
  activePath,
  labResult,
  showPersonalProfile,
  visitedNodeIds = {},
  ringOffsets = {},
  cameraCommand,
  onSelectNode,
  onSelectHub,
  onSelectBridge,
  onCameraHorizonChange,
  onWebGLFallback,
}: StarSea3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const labelCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hoveredBridgeId, setHoveredBridgeId] = useState<string | null>(null);

  // Live prop refs so the Three animation loop reads latest state without recreating the WebGL context
  const stateRef = useRef({
    activeYear,
    selectedNodeId,
    selectedHubIsmId,
    selectedBridgeId,
    activePath,
    labResult,
    showPersonalProfile,
    visitedNodeIds,
    ringOffsets,
    hoveredId,
    hoveredBridgeId,
  });
  stateRef.current = {
    activeYear,
    selectedNodeId,
    selectedHubIsmId,
    selectedBridgeId,
    activePath,
    labResult,
    showPersonalProfile,
    visitedNodeIds,
    ringOffsets,
    hoveredId,
    hoveredBridgeId,
  };

  const callbacksRef = useRef({
    onSelectNode,
    onSelectHub,
    onSelectBridge,
    onCameraHorizonChange,
    onWebGLFallback,
  });
  callbacksRef.current = {
    onSelectNode,
    onSelectHub,
    onSelectBridge,
    onCameraHorizonChange,
    onWebGLFallback,
  };

  const flyTargetRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    progress: number;
  } | null>(null);

  useEffect(() => {
    if (!cameraCommand) return;
    const pose = getCameraPoseForCommand(cameraCommand, graph, labResult);
    if (pose) {
      flyTargetRef.current = { ...pose, progress: 0 };
    }
  }, [cameraCommand, graph, labResult]);

  // Dynamic group builders triggered on path / labResult change
  const dynamicUpdateRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    dynamicUpdateRef.current?.();
  }, [activePath, labResult, showPersonalProfile, graph]);

  useEffect(() => {
    const container = containerRef.current;
    const labelCanvas = labelCanvasRef.current;
    if (!container || !labelCanvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
      const glCtx = renderer.getContext();
      if (!glCtx || glCtx.isContextLost()) {
        renderer.dispose();
        throw new Error('WebGL 上下文不可用');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'WebGL 初始化失败';
      setWebglError(msg);
      callbacksRef.current.onWebGLFallback?.(msg);
      return;
    }

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      const msg = 'WebGL 渲染上下文已断开';
      setWebglError(msg);
      callbacksRef.current.onWebGLFallback?.(msg);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const rect = container.getBoundingClientRect();
    const initW = Math.max(1, Math.floor(rect.width || window.innerWidth));
    const initH = Math.max(1, Math.floor(rect.height || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    renderer.setPixelRatio(dpr);
    renderer.setSize(initW, initH);
    renderer.setClearColor(0x040812, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x040812, 0.0021);

    const camera = new THREE.PerspectiveCamera(48, initW / initH, 0.5, 650);
    camera.position.set(0, 28, 224);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.rotateSpeed = 0.72;
    controls.zoomSpeed = 0.92;
    controls.panSpeed = 0.75;
    controls.minDistance = 26;
    controls.maxDistance = 310;
    controls.target.set(-14, 0, 0);

    const onControlsStart = () => {
      flyTargetRef.current = null;
    };
    controls.addEventListener('start', onControlsStart);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xd9e8ff, 0.9);
    const skyLight = new THREE.DirectionalLight(0xffe1a8, 1.3);
    skyLight.position.set(40, 120, 60);
    const seaLight = new THREE.DirectionalLight(0x5ce1e6, 1.1);
    seaLight.position.set(-40, -110, 50);
    scene.add(ambientLight, skyLight, seaLight);

    const glowTexture = createGlowTexture();
    const disposables: Array<{ dispose: () => void }> = [glowTexture];

    // 1. Star-dust sky particles & deep sea rising plankton
    const skyDustGeo = new THREE.BufferGeometry();
    const skyCount = 900;
    const skyPos = new Float32Array(skyCount * 3);
    let seed = 20261203;
    const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < skyCount; i++) {
      const r = 60 + rand() * 210;
      const theta = rand() * Math.PI * 2;
      const phi = rand() * Math.PI * 0.48;
      skyPos[i * 3] = r * Math.sin(phi) * Math.cos(theta) * 1.4;
      skyPos[i * 3 + 1] = 8 + r * Math.cos(phi) * 0.78;
      skyPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) * 1.3;
    }
    skyDustGeo.setAttribute('position', new THREE.BufferAttribute(skyPos, 3));
    const skyDustMat = new THREE.PointsMaterial({
      size: 1.45,
      map: glowTexture,
      color: new THREE.Color('#f7dfad'),
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const skyDust = new THREE.Points(skyDustGeo, skyDustMat);
    scene.add(skyDust);
    disposables.push(skyDustGeo, skyDustMat);

    const seaDustGeo = new THREE.BufferGeometry();
    const seaCount = 450;
    const seaPos = new Float32Array(seaCount * 3);
    for (let i = 0; i < seaCount; i++) {
      const r = 35 + rand() * 195;
      const theta = rand() * Math.PI * 2;
      seaPos[i * 3] = Math.cos(theta) * r;
      seaPos[i * 3 + 1] = -8 - rand() * 125;
      seaPos[i * 3 + 2] = Math.sin(theta) * r;
    }
    seaDustGeo.setAttribute('position', new THREE.BufferAttribute(seaPos, 3));
    const seaDustMat = new THREE.PointsMaterial({
      size: 1.75,
      map: glowTexture,
      color: new THREE.Color('#D9A441'),
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const seaDust = new THREE.Points(seaDustGeo, seaDustMat);
    scene.add(seaDust);
    disposables.push(seaDustGeo, seaDustMat);

    // 2. Luminous Dual-World Sea Horizon Plane (Y = 0)
    const waterUniforms = {
      uTime: { value: 0 },
    };
    const waterGeo = new THREE.CircleGeometry(175, 96);
    const waterMat = new THREE.ShaderMaterial({
      uniforms: waterUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        uniform float uTime;
        void main() {
          vUv = uv;
          vec3 p = position;
          float d = length(p.xy);
          p.z += sin(d * 0.14 - uTime * 1.1) * 0.45 + cos(p.x * 0.08 + uTime * 0.7) * 0.25;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        uniform float uTime;
        void main() {
          float dist = length(vWorldPos.xz);
          float edgeFade = 1.0 - smoothstep(92.0, 174.0, dist);
          float rings = 0.5 + 0.5 * sin(dist * 0.22 - uTime * 1.25);
          float fine = 0.5 + 0.5 * sin(vWorldPos.x * 0.18 + vWorldPos.z * 0.14 + uTime * 0.9);
          float horizonBand = smoothstep(78.0, 96.0, dist) * (1.0 - smoothstep(96.0, 110.0, dist));
          vec3 deepCol = vec3(0.03, 0.15, 0.26);
          vec3 cyanRim = vec3(0.42, 0.88, 0.90);
          vec3 goldHint = vec3(0.92, 0.75, 0.44);
          vec3 col = mix(deepCol, cyanRim, rings * 0.26 + fine * 0.10 + horizonBand * 0.28);
          col = mix(col, goldHint, horizonBand * 0.22 + (1.0 - smoothstep(0.0, 48.0, dist)) * 0.12);
          float alpha = edgeFade * (0.14 + rings * 0.075 + horizonBand * 0.16);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    scene.add(waterMesh);
    disposables.push(waterGeo, waterMat);

    // Subtle concentric horizon ring markers + Luminous Star-Sea Astrolabe Chassis
    const ringGeo = new THREE.RingGeometry(108, 108.4, 144);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x8adff0,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const horizonRing = new THREE.Mesh(ringGeo, ringMat);
    horizonRing.rotation.x = -Math.PI / 2;
    scene.add(horizonRing);
    disposables.push(ringGeo, ringMat);

    const armillaryGroup = new THREE.Group();
    scene.add(armillaryGroup);

    // 2a. Equatorial Horizon Astrolabe (fine gold inner halo, cyan outer halo, 72 degree ticks)
    const horizonAstrolabeGroup = new THREE.Group();
    horizonAstrolabeGroup.rotation.x = -Math.PI / 2;
    armillaryGroup.add(horizonAstrolabeGroup);

    const eqInnerGeo = new THREE.RingGeometry(95.4, 96.0, 180);
    const eqInnerMat = new THREE.MeshBasicMaterial({
      color: 0xe8c47a,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    horizonAstrolabeGroup.add(new THREE.Mesh(eqInnerGeo, eqInnerMat));

    const eqOuterGeo = new THREE.RingGeometry(101.6, 102.0, 180);
    const eqOuterMat = new THREE.MeshBasicMaterial({
      color: 0x7cdad4,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    horizonAstrolabeGroup.add(new THREE.Mesh(eqOuterGeo, eqOuterMat));

    const eqTickGeo = buildDegreeTickGeometry(96.3, 98.2, 72, 3.0);
    const eqTickMat = new THREE.LineBasicMaterial({
      color: 0xf2dca8,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    horizonAstrolabeGroup.add(new THREE.LineSegments(eqTickGeo, eqTickMat));

    // 2b. Delicate Inclined Ecliptic Ribbon + 36 Ecliptic Star Beads
    const eclipticGroup = new THREE.Group();
    eclipticGroup.rotation.set(Math.PI / 2 + (23.4 * Math.PI) / 180, 0.15, 0);
    armillaryGroup.add(eclipticGroup);

    const eclipticGeo = new THREE.RingGeometry(91.7, 92.05, 180);
    const eclipticMat = new THREE.MeshBasicMaterial({
      color: 0xf2dca8,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    eclipticGroup.add(new THREE.Mesh(eclipticGeo, eclipticMat));

    const eclipticBeadCount = 36;
    const eclipticBeadPos = new Float32Array(eclipticBeadCount * 3);
    for (let i = 0; i < eclipticBeadCount; i++) {
      const a = (i / eclipticBeadCount) * Math.PI * 2;
      eclipticBeadPos[i * 3] = Math.cos(a) * 91.88;
      eclipticBeadPos[i * 3 + 1] = Math.sin(a) * 91.88;
      eclipticBeadPos[i * 3 + 2] = 0;
    }
    const eclipticBeadGeo = new THREE.BufferGeometry();
    eclipticBeadGeo.setAttribute('position', new THREE.BufferAttribute(eclipticBeadPos, 3));
    const eclipticBeadMat = new THREE.PointsMaterial({
      size: 2.2,
      map: glowTexture,
      color: 0xf7dfad,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    eclipticGroup.add(new THREE.Points(eclipticBeadGeo, eclipticBeadMat));

    // 2c. Two Orthogonal Airy Meridian Hairlines + Celestial Polar Beacons
    const meridianGeo = new THREE.RingGeometry(95.85, 96.15, 180);
    const meridianMatA = new THREE.MeshBasicMaterial({
      color: 0xd8c79a,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const meridianMeshA = new THREE.Mesh(meridianGeo, meridianMatA);
    armillaryGroup.add(meridianMeshA);

    const meridianMatB = new THREE.MeshBasicMaterial({
      color: 0x9ec5ff,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const meridianMeshB = new THREE.Mesh(meridianGeo, meridianMatB);
    meridianMeshB.rotation.y = Math.PI / 2;
    armillaryGroup.add(meridianMeshB);

    const polarAxisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -96, 0),
      new THREE.Vector3(0, 96, 0),
    ]);
    const polarAxisMat = new THREE.LineBasicMaterial({
      color: 0xe8c47a,
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    armillaryGroup.add(new THREE.Line(polarAxisGeo, polarAxisMat));

    const northBeaconMat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0xf5dfa6,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const northBeacon = new THREE.Sprite(northBeaconMat);
    northBeacon.position.set(0, 96, 0);
    northBeacon.scale.set(7, 7, 1);
    armillaryGroup.add(northBeacon);

    const southBeaconMat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0x78dce0,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const southBeacon = new THREE.Sprite(southBeaconMat);
    southBeacon.position.set(0, -96, 0);
    southBeacon.scale.set(7, 7, 1);
    armillaryGroup.add(southBeacon);

    // 2d. Upper Sky Nocturnal Vault & Submerged Sea Hemisphere Dome
    const skyDomeGeo = new THREE.SphereGeometry(95, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2);
    const skyDomeMat = new THREE.MeshBasicMaterial({
      color: 0x121b42,
      transparent: true,
      opacity: 0.09,
      side: THREE.BackSide,
      depthWrite: false,
    });
    armillaryGroup.add(new THREE.Mesh(skyDomeGeo, skyDomeMat));

    const seaBowlGeo = new THREE.SphereGeometry(94, 48, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    const seaBowlMat = new THREE.MeshBasicMaterial({
      color: 0x072b36,
      transparent: true,
      opacity: 0.13,
      side: THREE.BackSide,
      depthWrite: false,
    });
    armillaryGroup.add(new THREE.Mesh(seaBowlGeo, seaBowlMat));

    disposables.push(
      eqInnerGeo,
      eqInnerMat,
      eqOuterGeo,
      eqOuterMat,
      eqTickGeo,
      eqTickMat,
      eclipticGeo,
      eclipticMat,
      eclipticBeadGeo,
      eclipticBeadMat,
      meridianGeo,
      meridianMatA,
      meridianMatB,
      polarAxisGeo,
      polarAxisMat,
      northBeaconMat,
      southBeaconMat,
      skyDomeGeo,
      skyDomeMat,
      seaBowlGeo,
      seaBowlMat,
    );

    // Per-Ism Orbital Luminous Astrolabe Halos (拨动各自的星海光环)
    interface IsmRingVisual {
      ismId: string;
      center: [number, number, number];
      group: THREE.Group;
      orbitalRing: THREE.Group;
      satellite: THREE.Sprite;
      satRadius: number;
      satSpeed: number;
      satPhase: number;
      currentAngle: number;
    }
    const ismRingVisuals = new Map<string, IsmRingVisual>();
    let hubIdx = 0;
    for (const hub of graph.hubs) {
      const grp = new THREE.Group();
      grp.position.set(hub.position[0], hub.position[1], hub.position[2]);
      scene.add(grp);

      const meta = ARMILLARY_META[hub.ismId];
      const radius = meta?.ringRadius ?? 26;
      const isSeaHub = hub.world === 'sea';
      const isNihilismHub = hub.ismId === 'nihilism';
      const primaryColor = isSeaHub ? 0x76dce0 : isNihilismHub ? 0xd9a441 : 0xf2dca8;
      const secondaryColor = isSeaHub ? 0xe8c47a : isNihilismHub ? 0x9ab4d8 : 0x7cdad4;

      const orbitPlane = new THREE.Group();
      orbitPlane.rotation.set(
        Math.PI / 2 + (meta?.ringTiltX ?? 0.25),
        0,
        meta?.ringTiltZ ?? 0.18,
      );
      grp.add(orbitPlane);

      const mainHaloGeo = new THREE.RingGeometry(radius - 0.16, radius + 0.16, 128);
      const mainHaloMat = new THREE.MeshBasicMaterial({
        color: primaryColor,
        transparent: true,
        opacity: isSeaHub ? 0.34 : isNihilismHub ? 0.28 : 0.36,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      orbitPlane.add(new THREE.Mesh(mainHaloGeo, mainHaloMat));

      const accentHaloGeo = new THREE.RingGeometry(radius + 1.18, radius + 1.42, 128);
      const accentHaloMat = new THREE.MeshBasicMaterial({
        color: secondaryColor,
        transparent: true,
        opacity: isSeaHub ? 0.18 : 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      orbitPlane.add(new THREE.Mesh(accentHaloGeo, accentHaloMat));

      const tickGeo = buildDegreeTickGeometry(radius + 0.35, radius + 1.0, 12, 0.45);
      const tickMat = new THREE.LineBasicMaterial({
        color: primaryColor,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      orbitPlane.add(new THREE.LineSegments(tickGeo, tickMat));

      const satMat = new THREE.SpriteMaterial({
        map: glowTexture,
        color: primaryColor,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const satPhase = hubIdx * 1.1;
      const satellite = new THREE.Sprite(satMat);
      satellite.position.set(Math.cos(satPhase) * radius, Math.sin(satPhase) * radius, 0);
      satellite.scale.set(4.5, 4.5, 1);
      orbitPlane.add(satellite);

      disposables.push(
        mainHaloGeo,
        mainHaloMat,
        accentHaloGeo,
        accentHaloMat,
        tickGeo,
        tickMat,
        satMat,
      );

      ismRingVisuals.set(hub.ismId, {
        ismId: hub.ismId,
        center: [...hub.position],
        group: grp,
        orbitalRing: orbitPlane,
        satellite,
        satRadius: radius,
        satSpeed: 0.18 + (hubIdx % 3) * 0.04,
        satPhase,
        currentAngle: 0,
      });
      hubIdx += 1;
    }

    // 3. Shared Geometries for Nodes & Hubs
    const geoConcept = new THREE.SphereGeometry(1.12, 20, 20);
    const geoFigure = new THREE.OctahedronGeometry(1.08, 0);
    const geoBook = new THREE.BoxGeometry(1.38, 1.38, 1.38);
    const geoArticle = new THREE.TorusGeometry(0.82, 0.28, 10, 24);
    const geoHub = new THREE.IcosahedronGeometry(2.65, 1);
    const geoRipplePlane = new THREE.PlaneGeometry(18, 18);
    const geoBeacon = new THREE.OctahedronGeometry(2.8, 0);
    disposables.push(geoConcept, geoFigure, geoBook, geoArticle, geoHub, geoRipplePlane, geoBeacon);

    const pickables: THREE.Object3D[] = [];
    const bridgePickables: THREE.Object3D[] = [];

    interface HubVisual {
      hub: UniverseGraphData['hubs'][number];
      mesh: THREE.Mesh;
      mat: THREE.MeshStandardMaterial;
      sprite: THREE.Sprite;
      spriteMat: THREE.SpriteMaterial;
      color: THREE.Color;
    }

    const hubVisuals: HubVisual[] = [];
    for (const hub of graph.hubs) {
      const parentGroup = ismRingVisuals.get(hub.ismId)?.group ?? scene;
      const col = new THREE.Color(hub.accent);
      const mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.72,
        roughness: 0.25,
        metalness: 0.35,
        transparent: true,
        opacity: 0.96,
      });
      const mesh = new THREE.Mesh(geoHub, mat);
      mesh.position.set(0, 0, 0);
      mesh.userData = { pickType: 'hub', ismId: hub.ismId };
      parentGroup.add(mesh);
      pickables.push(mesh);

      const spriteMat = new THREE.SpriteMaterial({
        map: glowTexture,
        color: col,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.position.set(0, 0, 0);
      sprite.scale.set(16, 16, 1);
      parentGroup.add(sprite);

      disposables.push(mat, spriteMat);
      hubVisuals.push({ hub, mesh, mat, sprite, spriteMat, color: col });
    }

    interface NodeVisual {
      node: UniverseGraphData['nodes'][number];
      mesh: THREE.Mesh;
      mat: THREE.MeshStandardMaterial;
      sprite: THREE.Sprite;
      spriteMat: THREE.SpriteMaterial;
      color: THREE.Color;
      baseScale: number;
      liveWorldPos: THREE.Vector3;
    }

    const nodeVisuals = new Map<string, NodeVisual>();
    for (const node of graph.nodes) {
      const ismEntry = ismRingVisuals.get(node.ismId);
      const parentGroup = ismEntry?.group ?? scene;
      const cx = ismEntry?.center[0] ?? 0;
      const cy = ismEntry?.center[1] ?? 0;
      const cz = ismEntry?.center[2] ?? 0;

      const col = new THREE.Color(node.accent);
      const geo =
        node.type === 'figure'
          ? geoFigure
          : node.type === 'book'
            ? geoBook
            : node.type === 'article'
              ? geoArticle
              : geoConcept;
      const baseScale =
        node.type === 'concept' ? 1.12 : node.type === 'figure' ? 1.0 : 0.9;

      const mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.58,
        roughness: 0.28,
        metalness: 0.25,
        transparent: true,
        opacity: 0.95,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(node.position[0] - cx, node.position[1] - cy, node.position[2] - cz);
      mesh.scale.setScalar(baseScale);
      if (node.type === 'book') {
        mesh.rotation.set(0.45, 0.7, 0.2);
      }
      mesh.userData = { pickType: 'node', nodeId: node.id };
      parentGroup.add(mesh);
      pickables.push(mesh);

      const spriteMat = new THREE.SpriteMaterial({
        map: glowTexture,
        color: col,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.position.set(node.position[0] - cx, node.position[1] - cy, node.position[2] - cz);
      sprite.scale.setScalar(baseScale * 7.2);
      parentGroup.add(sprite);

      disposables.push(mat, spriteMat);
      nodeVisuals.set(node.id, {
        node,
        mesh,
        mat,
        sprite,
        spriteMat,
        color: col,
        baseScale,
        liveWorldPos: new THREE.Vector3(...node.position),
      });
    }

    // 3b. Recognizable Gold Constellation Silhouettes inside each rotated Ism Group
    interface ConstellationVisual {
      ismId: string;
      segments: Array<{ fromId: string; toId: string }>;
      colorAttr: THREE.BufferAttribute;
    }
    const constellationVisuals: ConstellationVisual[] = [];
    const byIsmSeg = new Map<string, Array<{ fromId: string; toId: string }>>();
    for (const seg of graph.constellationSegments) {
      const list = byIsmSeg.get(seg.ismId) ?? [];
      list.push(seg);
      byIsmSeg.set(seg.ismId, list);
    }
    for (const [ismId, segs] of byIsmSeg.entries()) {
      const ismEntry = ismRingVisuals.get(ismId);
      if (!ismEntry || segs.length === 0) continue;
      const cx = ismEntry.center[0];
      const cy = ismEntry.center[1];
      const cz = ismEntry.center[2];
      const posArr = new Float32Array(segs.length * 6);
      const colArr = new Float32Array(segs.length * 6);
      segs.forEach((seg, idx) => {
        const a = graph.nodesById.get(seg.fromId);
        const b = graph.nodesById.get(seg.toId);
        if (!a || !b) return;
        posArr[idx * 6] = a.position[0] - cx;
        posArr[idx * 6 + 1] = a.position[1] - cy;
        posArr[idx * 6 + 2] = a.position[2] - cz;
        posArr[idx * 6 + 3] = b.position[0] - cx;
        posArr[idx * 6 + 4] = b.position[1] - cy;
        posArr[idx * 6 + 5] = b.position[2] - cz;
      });
      const cGeo = new THREE.BufferGeometry();
      cGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      const colorAttr = new THREE.BufferAttribute(colArr, 3);
      cGeo.setAttribute('color', colorAttr);
      const cMat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const cLines = new THREE.LineSegments(cGeo, cMat);
      ismEntry.group.add(cLines);
      disposables.push(cGeo, cMat);
      constellationVisuals.push({ ismId, segments: segs, colorAttr });
    }

    // 4. Batched 240 Intra-Ism Edges via Single Additive VertexColor LineSegments
    const posById = new Map<string, [number, number, number]>();
    for (const h of graph.hubs) posById.set(h.id, h.position);
    for (const n of graph.nodes) posById.set(n.id, n.position);

    const validEdges = graph.edges.filter((e) => posById.has(e.from) && posById.has(e.to));
    const edgePositions = new Float32Array(validEdges.length * 6);
    const edgeColors = new Float32Array(validEdges.length * 6);
    const edgeMeta: Array<{
      id: string;
      minYear: number;
      isBelong: boolean;
      baseR: number;
      baseG: number;
      baseB: number;
    }> = [];

    validEdges.forEach((e, idx) => {
      const p1 = posById.get(e.from)!;
      const p2 = posById.get(e.to)!;
      edgePositions[idx * 6] = p1[0];
      edgePositions[idx * 6 + 1] = p1[1];
      edgePositions[idx * 6 + 2] = p1[2];
      edgePositions[idx * 6 + 3] = p2[0];
      edgePositions[idx * 6 + 4] = p2[1];
      edgePositions[idx * 6 + 5] = p2[2];

      const col = new THREE.Color(ISM_CLUSTER_CONFIG[e.ismId]?.accent ?? '#D9A441');
      edgeMeta.push({
        id: e.id,
        minYear: e.minYear,
        isBelong: e.kind === 'belong',
        baseR: col.r,
        baseG: col.g,
        baseB: col.b,
      });
    });

    const edgeGeo = new THREE.BufferGeometry();
    edgeGeo.setAttribute('position', new THREE.BufferAttribute(edgePositions, 3));
    const edgeColorAttr = new THREE.BufferAttribute(edgeColors, 3);
    edgeGeo.setAttribute('color', edgeColorAttr);
    const edgeMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const edgeSegments = new THREE.LineSegments(edgeGeo, edgeMat);
    scene.add(edgeSegments);
    disposables.push(edgeGeo, edgeMat);

    // 5. 15 Volumetric Gradient Star-Bridge Ribbons + Bidirectional Twin-Strands + Horizon Piercing Ripples
    const BRIDGE_VERT = `
      varying float vU;
      varying float vFacing;
      void main() {
        vU = uv.x;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vec3 nView = normalize(normalMatrix * normal);
        vec3 vDir = normalize(-mvPos.xyz);
        vFacing = abs(dot(nView, vDir));
        gl_Position = projectionMatrix * mvPos;
      }
    `;

    const BRIDGE_FRAG = `
      varying float vU;
      varying float vFacing;
      uniform float uTime;
      uniform vec3 uColorFrom;
      uniform vec3 uColorTo;
      uniform float uHorizonT;
      uniform float uOpacity;
      uniform float uHighlight;
      uniform float uBidirectional;
      uniform float uIsCrossWorld;
      uniform float uPhase;

      void main() {
        float taper = smoothstep(0.0, 0.08, vU) * (1.0 - smoothstep(0.92, 1.0, vU));
        vec3 gradCol = mix(uColorFrom, uColorTo, smoothstep(0.08, 0.92, vU));

        float hDist = abs(vU - uHorizonT);
        float horizonSheen = uIsCrossWorld * exp(-hDist * hDist * 140.0);
        vec3 baseCol = mix(gradCol, vec3(0.92, 0.98, 1.0), horizonSheen * 0.65);

        float tFwd = fract(uTime * 0.22 + uPhase);
        float dFwd = fract(tFwd - vU);
        float pulseFwd = exp(-dFwd * 9.5) * smoothstep(0.0, 0.04, 1.0 - dFwd);

        float tRev = fract(-uTime * 0.20 + uPhase * 1.37 + 0.5);
        float dRev = fract(vU - tRev);
        float pulseRev = uBidirectional * exp(-dRev * 9.5) * smoothstep(0.0, 0.04, 1.0 - dRev);

        float core = pow(vFacing, 1.35);
        float pulseBoost = max(pulseFwd, pulseRev);
        vec3 finalCol = mix(baseCol, vec3(1.0, 0.98, 0.94), pulseBoost * 0.55 + uHighlight * 0.10);

        float baseBody = (0.30 + uIsCrossWorld * 0.14 + uHighlight * 0.36) * core;
        float energy = baseBody + pulseBoost * (0.72 + uHighlight * 0.25) * pow(vFacing, 0.75);
        float alpha = energy * taper * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(finalCol * (1.0 + pulseBoost * 0.45 + uHighlight * 0.24), min(1.0, alpha));
      }
    `;

    const RIPPLE_VERT = `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;

    const RIPPLE_FRAG = `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uPhase;
      uniform float uOpacity;
      uniform float uHighlight;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float w1 = fract(uTime * 0.35 + uPhase);
        float w2 = fract(w1 + 0.5);
        float ring1 = exp(-pow((r - (0.14 + w1 * 0.78)) * 18.0, 2.0)) * (1.0 - w1);
        float ring2 = exp(-pow((r - (0.14 + w2 * 0.78)) * 18.0, 2.0)) * (1.0 - w2);
        float centerDot = exp(-r * r * 42.0) * 0.92;

        float intensity = (ring1 + ring2) * 0.85 + centerDot;
        vec3 col = mix(vec3(0.45, 0.92, 0.96), vec3(1.0, 0.93, 0.76), centerDot * 0.65 + uHighlight * 0.35);
        float alpha = intensity * uOpacity * (0.62 + uHighlight * 0.55);
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col, min(1.0, alpha));
      }
    `;

    const colliderMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    });
    disposables.push(colliderMat);

    interface BridgeVisual {
      bridge: UniverseGraphData['bridges'][number];
      curve: THREE.QuadraticBezierCurve3;
      midPoint: [number, number, number];
      tubeMesh: THREE.Mesh;
      tubeMat: THREE.ShaderMaterial;
      sisterMesh: THREE.Mesh | null;
      sisterMat: THREE.ShaderMaterial | null;
      rippleMesh: THREE.Mesh | null;
      rippleMat: THREE.ShaderMaterial | null;
      phaseOffset: number;
    }

    const bridgeVisuals: BridgeVisual[] = graph.bridges.map((bridge, idx) => {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(...bridge.fromPos),
        new THREE.Vector3(...bridge.controlPos),
        new THREE.Vector3(...bridge.toPos),
      );
      const midVec = curve.getPoint(bridge.isCrossWorld ? Math.min(0.65, Math.max(0.35, bridge.horizonT)) : 0.5);
      const midPoint: [number, number, number] = [midVec.x, midVec.y, midVec.z];

      const fromCol = new THREE.Color(ISM_CLUSTER_CONFIG[bridge.fromIsmId]?.accent ?? '#E8C47A');
      const toCol = new THREE.Color(ISM_CLUSTER_CONFIG[bridge.targetIsmId]?.accent ?? '#D9A441');
      const phaseOffset = idx / Math.max(1, graph.bridges.length);

      const baseRadius = bridge.bidirectional ? 0.34 : bridge.isCrossWorld ? 0.28 : 0.19;
      const tubeGeo = new THREE.TubeGeometry(curve, 64, baseRadius, 10, false);
      const tubeMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uColorFrom: { value: fromCol },
          uColorTo: { value: toCol },
          uHorizonT: { value: bridge.horizonT },
          uOpacity: { value: 0.9 },
          uHighlight: { value: 0 },
          uBidirectional: { value: bridge.bidirectional ? 1 : 0 },
          uIsCrossWorld: { value: bridge.isCrossWorld ? 1 : 0 },
          uPhase: { value: phaseOffset },
        },
        vertexShader: BRIDGE_VERT,
        fragmentShader: BRIDGE_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      scene.add(tubeMesh);
      disposables.push(tubeGeo, tubeMat);

      // Braided secondary twin-strand when bidirectional reciprocal bridge exists
      let sisterMesh: THREE.Mesh | null = null;
      let sisterMat: THREE.ShaderMaterial | null = null;
      if (bridge.bidirectional) {
        const dx = bridge.toPos[0] - bridge.fromPos[0];
        const dz = bridge.toPos[2] - bridge.fromPos[2];
        const xzLen = Math.hypot(dx, dz) || 1;
        const sisterCtrl = new THREE.Vector3(
          bridge.controlPos[0] + (-dz / xzLen) * 4.2,
          bridge.controlPos[1],
          bridge.controlPos[2] + (dx / xzLen) * 4.2,
        );
        const sisterCurve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(...bridge.fromPos),
          sisterCtrl,
          new THREE.Vector3(...bridge.toPos),
        );
        const sisterGeo = new THREE.TubeGeometry(sisterCurve, 56, 0.17, 8, false);
        sisterMat = new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uColorFrom: { value: toCol.clone().lerp(fromCol, 0.3) },
            uColorTo: { value: fromCol.clone().lerp(toCol, 0.3) },
            uHorizonT: { value: bridge.horizonT },
            uOpacity: { value: 0.72 },
            uHighlight: { value: 0 },
            uBidirectional: { value: 1 },
            uIsCrossWorld: { value: bridge.isCrossWorld ? 1 : 0 },
            uPhase: { value: (phaseOffset + 0.48) % 1 },
          },
          vertexShader: BRIDGE_VERT,
          fragmentShader: BRIDGE_FRAG,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        sisterMesh = new THREE.Mesh(sisterGeo, sisterMat);
        scene.add(sisterMesh);
        disposables.push(sisterGeo, sisterMat);
      }

      // Luminous water-piercing ripple rings on Y = 0.08
      let rippleMesh: THREE.Mesh | null = null;
      let rippleMat: THREE.ShaderMaterial | null = null;
      if (bridge.horizonPoint) {
        rippleMat = new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uPhase: { value: phaseOffset },
            uOpacity: { value: 0.9 },
            uHighlight: { value: 0 },
          },
          vertexShader: RIPPLE_VERT,
          fragmentShader: RIPPLE_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        });
        rippleMesh = new THREE.Mesh(geoRipplePlane, rippleMat);
        rippleMesh.rotation.x = -Math.PI / 2;
        rippleMesh.position.set(bridge.horizonPoint[0], 0.08, bridge.horizonPoint[2]);
        scene.add(rippleMesh);
        disposables.push(rippleMat);
      }

      // Invisible 3D picking collider tube for responsive hover/click interaction
      const pickGeo = new THREE.TubeGeometry(curve, 28, 1.45, 6, false);
      const pickMesh = new THREE.Mesh(pickGeo, colliderMat);
      pickMesh.userData = { pickType: 'bridge', bridgeId: bridge.id };
      scene.add(pickMesh);
      bridgePickables.push(pickMesh);
      disposables.push(pickGeo);

      return {
        bridge,
        curve,
        midPoint,
        tubeMesh,
        tubeMat,
        sisterMesh,
        sisterMat,
        rippleMesh,
        rippleMat,
        phaseOffset,
      };
    });

    // 6. Dynamic Groups for Active Path Ribbon & Personal Lab Beacon
    const pathGroup = new THREE.Group();
    const profileGroup = new THREE.Group();
    scene.add(pathGroup, profileGroup);

    let pathPulseCurve: THREE.CurvePath<THREE.Vector3> | null = null;
    let pathPulseBead: THREE.Mesh | null = null;
    let beaconMesh: THREE.Mesh | null = null;

    const clearGroup = (group: THREE.Group) => {
      while (group.children.length > 0) {
        const child = group.children[0];
        group.remove(child);
        if (child instanceof THREE.Mesh || child instanceof THREE.Line || child instanceof THREE.Sprite) {
          if ('geometry' in child && child.geometry) child.geometry.dispose();
          if (child.material instanceof THREE.Material) child.material.dispose();
        }
      }
    };

    const rebuildDynamicOverlays = () => {
      clearGroup(pathGroup);
      clearGroup(profileGroup);
      pathPulseCurve = null;
      pathPulseBead = null;
      beaconMesh = null;

      const { activePath: ap, labResult: lr, showPersonalProfile: showProf } = stateRef.current;

      // Active Shortest Path glowing tubes
      if (ap && ap.steps.length > 0) {
        const curvePath = new THREE.CurvePath<THREE.Vector3>();
        for (const step of ap.steps) {
          const pFrom = posById.get(step.fromId);
          const pTo = posById.get(step.toId);
          if (!pFrom || !pTo) continue;

          const startVec = new THREE.Vector3(...pFrom);
          const endVec = new THREE.Vector3(...pTo);
          const midVec = startVec.clone().lerp(endVec, 0.5);
          if (step.kind === 'bridge') {
            const matchedBridge = graph.bridges.find(
              (b) =>
                (b.fromNodeId === step.fromId && b.targetNodeId === step.toId) ||
                (b.fromNodeId === step.toId && b.targetNodeId === step.fromId),
            );
            if (matchedBridge) {
              midVec.set(...matchedBridge.controlPos);
            }
          }
          const segCurve = new THREE.QuadraticBezierCurve3(startVec, midVec, endVec);
          curvePath.add(segCurve);

          const tubeGeo = new THREE.TubeGeometry(segCurve, 28, 0.42, 8, false);
          const tubeMat = new THREE.MeshBasicMaterial({
            color: step.kind === 'bridge' ? 0xfff0be : 0x7ef5fa,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          pathGroup.add(new THREE.Mesh(tubeGeo, tubeMat));
        }

        if (curvePath.curves.length > 0) {
          pathPulseCurve = curvePath;
          const pulseGeo = new THREE.SphereGeometry(1.15, 16, 16);
          const pulseMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.98,
          });
          pathPulseBead = new THREE.Mesh(pulseGeo, pulseMat);
          pathGroup.add(pathPulseBead);
        }
      }

      // Personal Lab Coordinate Beacon (D -> A Synergy)
      if (lr && showProf) {
        const [bx, by, bz] = lr.position3D;
        const beaconMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xffdf9b,
          emissiveIntensity: 1.0,
          roughness: 0.15,
          metalness: 0.5,
        });
        beaconMesh = new THREE.Mesh(geoBeacon, beaconMat);
        beaconMesh.position.set(bx, by, bz);
        profileGroup.add(beaconMesh);

        // Luminous vertical beacon pillar crossing horizon
        const pillarGeo = new THREE.CylinderGeometry(0.18, 1.85, 58, 24, 1, true);
        const pillarMat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            varying vec2 vUv;
            void main() {
              float fade = sin(vUv.y * 3.14159);
              vec3 cTop = vec3(0.95, 0.78, 0.45);
              vec3 cBot = vec3(0.36, 0.88, 0.90);
              vec3 col = mix(cBot, cTop, vUv.y);
              gl_FragColor = vec4(col, fade * fade * 0.42);
            }
          `,
        });
        const pillar = new THREE.Mesh(pillarGeo, pillarMat);
        pillar.position.set(bx, by, bz);
        profileGroup.add(pillar);

        const beaconSpriteMat = new THREE.SpriteMaterial({
          map: glowTexture,
          color: 0xffe5a8,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const beaconSprite = new THREE.Sprite(beaconSpriteMat);
        beaconSprite.position.set(bx, by, bz);
        beaconSprite.scale.set(22, 22, 1);
        profileGroup.add(beaconSprite);

        // 5 Resonance lines connecting personal beacon to recommended stars
        for (const recId of lr.recommendedNodeIds) {
          const targetPos = posById.get(recId);
          if (!targetPos) continue;
          const startV = new THREE.Vector3(bx, by, bz);
          const endV = new THREE.Vector3(...targetPos);
          const midV = startV.clone().lerp(endV, 0.5);
          midV.y += 4;
          const curve = new THREE.QuadraticBezierCurve3(startV, midV, endV);
          const lineGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(30));
          const lineMat = new THREE.LineBasicMaterial({
            color: targetPos[1] >= 0 ? 0xf6d388 : 0x73eef3,
            transparent: true,
            opacity: 0.78,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          profileGroup.add(new THREE.Line(lineGeo, lineMat));
        }
      }
    };

    dynamicUpdateRef.current = rebuildDynamicOverlays;
    rebuildDynamicOverlays();

    // 7. Pointer Raycasting (Click vs Orbit Drag discrimination)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const updatePointerNdc = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointerNdc(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length > 0) {
        const ud = hits[0].object.userData;
        const id = ud.pickType === 'node' ? (ud.nodeId as string) : `ism:${ud.ismId as string}`;
        setHoveredId((prev) => (prev === id ? prev : id));
        setHoveredBridgeId((prev) => (prev === null ? prev : null));
        renderer.domElement.style.cursor = 'pointer';
        return;
      }

      const bHits = raycaster.intersectObjects(bridgePickables, false);
      if (bHits.length > 0) {
        const bId = bHits[0].object.userData.bridgeId as string;
        setHoveredId((prev) => (prev === null ? prev : null));
        setHoveredBridgeId((prev) => (prev === bId ? prev : bId));
        renderer.domElement.style.cursor = 'pointer';
      } else {
        setHoveredId((prev) => (prev === null ? prev : null));
        setHoveredBridgeId((prev) => (prev === null ? prev : null));
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const moveDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moveDist > 6) return;
      updatePointerNdc(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length > 0) {
        const ud = hits[0].object.userData;
        if (ud.pickType === 'node') {
          callbacksRef.current.onSelectNode(ud.nodeId as string);
        } else if (ud.pickType === 'hub') {
          callbacksRef.current.onSelectHub(ud.ismId as string);
        }
        return;
      }
      const bHits = raycaster.intersectObjects(bridgePickables, false);
      if (bHits.length > 0) {
        callbacksRef.current.onSelectBridge(bHits[0].object.userData.bridgeId as string);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // 8. Resize Handling (syncs WebGL canvas & 2D HUD label canvas)
    let viewW = initW;
    let viewH = initH;
    const handleResize = () => {
      const r = container.getBoundingClientRect();
      viewW = Math.max(1, Math.floor(r.width || window.innerWidth));
      viewH = Math.max(1, Math.floor(r.height || window.innerHeight));
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(nextDpr);
      renderer.setSize(viewW, viewH);
      camera.aspect = viewW / viewH;
      camera.updateProjectionMatrix();

      if (labelCanvas.width !== Math.floor(viewW * nextDpr) || labelCanvas.height !== Math.floor(viewH * nextDpr)) {
        labelCanvas.width = Math.floor(viewW * nextDpr);
        labelCanvas.height = Math.floor(viewH * nextDpr);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    // Ambient Audio Zone Tracking
    let lastAudioBand = '';

    // 9. Render Loop + Collision-Culled 2D Label Overlay
    const clock = new THREE.Clock();
    const tmpVec = new THREE.Vector3();
    const pathNodeOrder = new Map<string, number>();
    let rafId = 0;
    let disposed = false;

    const animate = () => {
      if (disposed || document.hidden) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      waterUniforms.uTime.value = elapsed;

      const {
        activeYear: curYear,
        selectedNodeId: selNode,
        selectedHubIsmId: selHub,
        selectedBridgeId: selBridge,
        activePath: curPath,
        labResult: curLab,
        showPersonalProfile: showProf,
        visitedNodeIds: curVisited,
        ringOffsets: curRingOffsets,
        hoveredId: hovId,
        hoveredBridgeId: hovBridge,
      } = stateRef.current;

      // Orbiting astrolabe micro-stars & smooth dialed ring rotation
      let anyRingMoving = false;
      for (const [ismId, rv] of ismRingVisuals.entries()) {
        const satAng = rv.satPhase + elapsed * rv.satSpeed;
        rv.satellite.position.set(
          Math.cos(satAng) * rv.satRadius,
          Math.sin(satAng) * rv.satRadius,
          0,
        );
        const targetRad = ((curRingOffsets?.[ismId] ?? 0) * Math.PI) / 180;
        const diff = targetRad - rv.currentAngle;
        if (Math.abs(diff) > 0.0008) {
          anyRingMoving = true;
          rv.currentAngle += diff * Math.min(1, dt * 7);
          rv.group.rotation.y = rv.currentAngle;
        }
      }

      // Smooth camera fly-to
      const fly = flyTargetRef.current;
      if (fly) {
        const lerpAlpha = 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(fly.pos, lerpAlpha);
        controls.target.lerp(fly.target, lerpAlpha);
        if (camera.position.distanceTo(fly.pos) < 0.45 && controls.target.distanceTo(fly.target) < 0.35) {
          camera.position.copy(fly.pos);
          controls.target.copy(fly.target);
          flyTargetRef.current = null;
        }
      }

      controls.update();

      // Sync Web Audio ambient filter when crossing horizon or depth bands
      const camY = camera.position.y;
      const worldNow: WorldId = camY >= 0 ? 'sky' : 'sea';
      const depthNow: DepthLayer | undefined =
        camY >= 0 ? undefined : camY < -50 ? 'abyss' : camY < -28 ? 'sunlight' : 'shallow';
      const bandKey = `${worldNow}:${depthNow ?? 'none'}`;
      if (bandKey !== lastAudioBand) {
        lastAudioBand = bandKey;
        ambientAudio.setContext(worldNow, depthNow);
        callbacksRef.current.onCameraHorizonChange?.(worldNow);
      }

      // Drift ambient sea plankton upward slowly
      const seaArr = seaDustGeo.attributes.position.array as Float32Array;
      for (let i = 1; i < seaArr.length; i += 3) {
        seaArr[i] += dt * 1.15;
        if (seaArr[i] > -5) seaArr[i] = -130;
      }
      seaDustGeo.attributes.position.needsUpdate = true;

      // Active Path Lookup
      const hasPath = Boolean(curPath && curPath.nodeIds.length > 1);
      const pathSet = hasPath ? new Set(curPath!.nodeIds) : null;
      pathNodeOrder.clear();
      if (curPath) {
        curPath.nodeIds.forEach((id, idx) => pathNodeOrder.set(id, idx + 1));
      }

      // Personal resonance set
      const recSet = curLab && showProf ? new Set(curLab.recommendedNodeIds) : null;

      // Active/Hovered Bridge Endpoint lookup
      const activeBridgeId = hovBridge ?? selBridge;
      const activeBridgeObj = activeBridgeId ? graph.bridgesById.get(activeBridgeId) ?? null : null;
      const activeBridgeEndpoints = new Set<string>();
      if (activeBridgeObj) {
        activeBridgeEndpoints.add(activeBridgeObj.fromNodeId);
        activeBridgeEndpoints.add(activeBridgeObj.targetNodeId);
      }

      // Update hubs
      for (const hv of hubVisuals) {
        hv.mesh.rotation.y += dt * 0.28;
        const unlocked = hv.hub.historicalYear <= curYear;
        const isSelHub = selHub === hv.hub.ismId || hovId === hv.hub.id;
        const isOnPath = pathSet?.has(hv.hub.id) ?? false;
        const dimFactor = !unlocked ? 0.14 : hasPath && !isOnPath ? 0.25 : 1.0;

        hv.mat.opacity = 0.96 * dimFactor;
        hv.mat.emissiveIntensity = isSelHub || isOnPath ? 1.35 : 0.72 * dimFactor;
        hv.spriteMat.opacity = (isSelHub || isOnPath ? 0.95 : 0.65) * dimFactor;
        const pulse = 1 + 0.06 * Math.sin(elapsed * 2 + hv.hub.position[0]);
        hv.mesh.scale.setScalar(isSelHub ? 1.25 : pulse);
      }

      // Update 144 nodes + live world position + 「我的星座」已学节点点亮
      for (const [id, nv] of nodeVisuals.entries()) {
        if (nv.node.type === 'figure' || nv.node.type === 'book') {
          nv.mesh.rotation.y += dt * 0.4;
        }
        nv.mesh.getWorldPosition(nv.liveWorldPos);

        const unlocked = nv.node.historicalYear <= curYear;
        const isLit = Boolean(curVisited?.[id]);
        const isFocus = selNode === id || hovId === id || activeBridgeEndpoints.has(id);
        const isPathNode = pathSet?.has(id) ?? false;
        const isRecNode = recSet?.has(id) ?? false;

        let dim = unlocked ? 1.0 : 0.1;
        if (hasPath && !isPathNode) dim = Math.min(dim, 0.18);
        else if (activeBridgeObj && !activeBridgeEndpoints.has(id)) dim = Math.min(dim, 0.36);

        nv.mat.opacity = 0.95 * dim;
        nv.mat.emissiveIntensity =
          isFocus || isPathNode || isRecNode
            ? 1.65
            : isLit && unlocked
              ? 1.18
              : unlocked
                ? 0.42
                : 0.08;
        nv.spriteMat.opacity =
          isFocus || isPathNode || isRecNode
            ? 0.94
            : isLit && unlocked
              ? 0.78
              : unlocked
                ? 0.34
                : 0.04;

        const targetScale =
          nv.baseScale *
          (isFocus ? 1.65 : isPathNode ? 1.48 : isRecNode ? 1.36 : isLit && unlocked ? 1.2 : unlocked ? 0.96 : 0.65);
        nv.mesh.scale.setScalar(targetScale);
        nv.sprite.scale.setScalar(targetScale * (isFocus || isPathNode ? 10 : isLit ? 8.6 : 6.6));
      }

      // Refresh intra-ism edge vertex positions while an armillary ring rotates
      if (anyRingMoving) {
        const edgePosArr = edgeGeo.attributes.position.array as Float32Array;
        validEdges.forEach((e, idx) => {
          const nvA = nodeVisuals.get(e.from);
          const nvB = nodeVisuals.get(e.to);
          const p1 = nvA ? nvA.liveWorldPos : null;
          const p2 = nvB ? nvB.liveWorldPos : null;
          const h1 = !p1 ? posById.get(e.from) : null;
          const h2 = !p2 ? posById.get(e.to) : null;
          if (p1 || h1) {
            edgePosArr[idx * 6] = p1 ? p1.x : h1![0];
            edgePosArr[idx * 6 + 1] = p1 ? p1.y : h1![1];
            edgePosArr[idx * 6 + 2] = p1 ? p1.z : h1![2];
          }
          if (p2 || h2) {
            edgePosArr[idx * 6 + 3] = p2 ? p2.x : h2![0];
            edgePosArr[idx * 6 + 4] = p2 ? p2.y : h2![1];
            edgePosArr[idx * 6 + 5] = p2 ? p2.z : h2![2];
          }
        });
        edgeGeo.attributes.position.needsUpdate = true;
      }

      // Light up recognizable Constellation Skeletons based on visitedNodeIds
      for (const cv of constellationVisuals) {
        const cArr = cv.colorAttr.array as Float32Array;
        cv.segments.forEach((seg, idx) => {
          const litA = Boolean(curVisited?.[seg.fromId]);
          const litB = Boolean(curVisited?.[seg.toId]);
          const litFactor = litA && litB ? 1.0 : litA || litB ? 0.68 : 0.28;
          const r = 0.95 * litFactor;
          const g = 0.78 * litFactor;
          const b = 0.42 * litFactor;
          const off = idx * 6;
          cArr[off] = r;
          cArr[off + 1] = g;
          cArr[off + 2] = b;
          cArr[off + 3] = r;
          cArr[off + 4] = g;
          cArr[off + 5] = b;
        });
        cv.colorAttr.needsUpdate = true;
      }

      // Update batched 240 edges vertex colors
      const colAttrArr = edgeColorAttr.array as Float32Array;
      for (let i = 0; i < edgeMeta.length; i++) {
        const em = edgeMeta[i];
        const unlocked = em.minYear <= curYear;
        const onPath = curPath?.edgeIds.has(em.id) ?? false;
        let bright = unlocked ? (em.isBelong ? 0.28 : 0.52) : 0.04;
        if (hasPath) bright = onPath ? 1.0 : 0.05;
        else if (activeBridgeObj) bright *= 0.4;

        const r = em.baseR * bright;
        const g = em.baseG * bright;
        const b = em.baseB * bright;
        const off = i * 6;
        colAttrArr[off] = r;
        colAttrArr[off + 1] = g;
        colAttrArr[off + 2] = b;
        colAttrArr[off + 3] = r;
        colAttrArr[off + 4] = g;
        colAttrArr[off + 5] = b;
      }
      edgeColorAttr.needsUpdate = true;

      // Update 15 Volumetric Gradient Bridges + Braided Sister Tubes + Horizon Piercing Ripples
      const activeFocusNode = hovId ?? selNode;
      for (const bv of bridgeVisuals) {
        const unlocked = bv.bridge.minYear <= curYear;
        const onBridgePath = curPath?.bridgeIds.has(bv.bridge.id) ?? false;
        const isAttachedToNode =
          activeFocusNode !== null &&
          (bv.bridge.fromNodeId === activeFocusNode || bv.bridge.targetNodeId === activeFocusNode);
        const isActiveBridge = activeBridgeId === bv.bridge.id || isAttachedToNode;

        let opacity = unlocked ? 0.15 : 0.04;
        if (hasPath) opacity = onBridgePath ? 1.0 : 0.06;
        else if (isActiveBridge) opacity = 1.0;
        else if (activeBridgeObj) opacity = 0.09;

        const hl = isActiveBridge || onBridgePath ? 1.0 : 0.0;
        bv.tubeMat.uniforms.uTime.value = elapsed;
        bv.tubeMat.uniforms.uOpacity.value = opacity;
        bv.tubeMat.uniforms.uHighlight.value = hl;

        if (bv.sisterMat) {
          bv.sisterMat.uniforms.uTime.value = elapsed;
          bv.sisterMat.uniforms.uOpacity.value = opacity * 0.85;
          bv.sisterMat.uniforms.uHighlight.value = hl;
        }
        if (bv.rippleMat) {
          bv.rippleMat.uniforms.uTime.value = elapsed;
          bv.rippleMat.uniforms.uOpacity.value = unlocked ? (isActiveBridge || onBridgePath ? 0.95 : 0.18) : 0;
          bv.rippleMat.uniforms.uHighlight.value = hl;
        }
      }

      // Animate Shortest Path traveling energy bead
      if (pathPulseCurve && pathPulseBead) {
        const pt = (elapsed * 0.22) % 1;
        pathPulseCurve.getPoint(pt, pathPulseBead.position);
      }

      // Spin Personal Coordinate Beacon
      if (beaconMesh) {
        beaconMesh.rotation.y += dt * 0.75;
        beaconMesh.rotation.z = Math.sin(elapsed * 1.4) * 0.14;
      }

      renderer.render(scene, camera);

      // 10. Draw Synchronized Collision-Culled 2D Labels
      const ctx = labelCanvas.getContext('2d');
      if (ctx) {
        const curDpr = Math.min(window.devicePixelRatio || 1, 2);
        ctx.save();
        ctx.scale(curDpr, curDpr);
        ctx.clearRect(0, 0, viewW, viewH);

        const occupiedBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
        const canPlace = (x: number, y: number, w: number, h: number, force = false) => {
          if (x < 40 || x > viewW - 40 || y < 56 || y > viewH - 56) return false;
          const x1 = x - w / 2 - 4;
          const y1 = y - h / 2 - 2;
          const x2 = x + w / 2 + 4;
          const y2 = y + h / 2 + 2;
          if (!force) {
            for (const box of occupiedBoxes) {
              if (!(x2 < box.x1 || x1 > box.x2 || y2 < box.y1 || y1 > box.y2)) {
                return false;
              }
            }
          }
          occupiedBoxes.push({ x1, y1, x2, y2 });
          return true;
        };

        const projectToScreen = (p: [number, number, number]) => {
          tmpVec.set(p[0], p[1], p[2]);
          tmpVec.project(camera);
          if (tmpVec.z > 1) return null;
          return {
            x: (tmpVec.x * 0.5 + 0.5) * viewW,
            y: (-tmpVec.y * 0.5 + 0.5) * viewH,
            depth: camera.position.distanceTo(new THREE.Vector3(...p)),
          };
        };

        // Priority 1: Personal Coordinate Beacon Label
        if (curLab && showProf) {
          const proj = projectToScreen(curLab.position3D);
          if (proj) {
            const label = `✦ ${curLab.archetypeTitle}`;
            ctx.font = '600 13px "Noto Sans SC", sans-serif';
            const tw = ctx.measureText(label).width + 20;
            if (canPlace(proj.x, proj.y - 24, tw, 24, true)) {
              ctx.fillStyle = 'rgba(7, 13, 25, 0.88)';
              ctx.strokeStyle = 'rgba(246, 223, 178, 0.85)';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.roundRect(proj.x - tw / 2, proj.y - 36, tw, 24, 12);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#f6dfb2';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(label, proj.x, proj.y - 24);
            }
          }
        }

        // Priority 1.5: Hovered / Selected Star-Bridge Dialogue Pill
        if (activeBridgeObj) {
          const bv = bridgeVisuals.find((v) => v.bridge.id === activeBridgeObj.id);
          const fromNode = graph.nodesById.get(activeBridgeObj.fromNodeId);
          const toNode = graph.nodesById.get(activeBridgeObj.targetNodeId);
          if (bv && fromNode && toNode) {
            const proj = projectToScreen(bv.midPoint);
            if (proj) {
              const sep = activeBridgeObj.bidirectional ? ' ⇄ ' : ' → ';
              const line1 = `${fromNode.title}${sep}${toNode.title}`;
              const rawRel = activeBridgeObj.relation;
              const line2 = rawRel.length > 26 ? `${rawRel.slice(0, 26)}…` : rawRel;
              ctx.font = '600 12.5px "Noto Sans SC", sans-serif';
              const w1 = ctx.measureText(line1).width;
              ctx.font = '400 11px "Noto Sans SC", sans-serif';
              const w2 = ctx.measureText(line2).width;
              const boxW = Math.max(w1, w2) + 26;
              const boxH = 44;
              if (canPlace(proj.x, proj.y, boxW, boxH, true)) {
                ctx.fillStyle = 'rgba(7, 12, 24, 0.90)';
                ctx.strokeStyle = activeBridgeObj.isCrossWorld
                  ? 'rgba(228, 179, 99, 0.72)'
                  : 'rgba(92, 225, 230, 0.65)';
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.roundRect(proj.x - boxW / 2, proj.y - boxH / 2, boxW, boxH, 12);
                ctx.fill();
                ctx.stroke();

                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = '#f6dfb2';
                ctx.font = '600 12.5px "Noto Sans SC", sans-serif';
                ctx.fillText(line1, proj.x, proj.y - 9);

                ctx.fillStyle = '#bff6fa';
                ctx.font = '400 11px "Noto Sans SC", sans-serif';
                ctx.fillText(line2, proj.x, proj.y + 10);
              }
            }
          }
        }

        // Priority 2: Selected & Hovered Nodes, Active Bridge Endpoints & Active Path Nodes
        const priorityNodes: Array<{ id: string; badge?: number; force: boolean }> = [];
        if (selNode) priorityNodes.push({ id: selNode, force: true });
        if (hovId && hovId !== selNode && !hovId.startsWith('ism:')) {
          priorityNodes.push({ id: hovId, force: true });
        }
        if (activeBridgeObj) {
          for (const eid of activeBridgeEndpoints) {
            if (eid !== selNode && eid !== hovId) {
              priorityNodes.push({ id: eid, force: true });
            }
          }
        }
        if (curPath) {
          curPath.nodeIds.forEach((id, idx) => {
            if (!id.startsWith('ism:') && id !== selNode && id !== hovId) {
              priorityNodes.push({ id, badge: idx + 1, force: false });
            }
          });
        }
        if (recSet) {
          for (const id of recSet) {
            if (id !== selNode && id !== hovId) {
              priorityNodes.push({ id, force: false });
            }
          }
        }

        for (const item of priorityNodes) {
          const nv = nodeVisuals.get(item.id);
          if (!nv) continue;
          const proj = projectToScreen([nv.liveWorldPos.x, nv.liveWorldPos.y, nv.liveWorldPos.z]);
          if (!proj) continue;
          const stepNum = pathNodeOrder.get(item.id);
          const text = stepNum ? `${stepNum}. ${nv.node.title}` : nv.node.title;
          ctx.font = '600 12px "Noto Sans SC", sans-serif';
          const tw = ctx.measureText(text).width + 16;
          if (!canPlace(proj.x, proj.y - 16, tw, 22, item.force)) continue;

          ctx.fillStyle = 'rgba(5, 9, 18, 0.84)';
          ctx.strokeStyle = nv.node.accent;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(proj.x - tw / 2, proj.y - 27, tw, 22, 11);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f5f2eb';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, proj.x, proj.y - 16);
        }

        // Priority 3: 6 Ism Cluster Headers (26px serif, pill-less floating typography)
        for (const hv of hubVisuals) {
          const proj = projectToScreen(hv.hub.position);
          if (!proj) continue;
          const unlocked = hv.hub.historicalYear <= curYear;
          const text = hv.hub.title;
          ctx.font = '700 26px "Noto Serif SC", serif';
          const tw = ctx.measureText(text).width + 14;
          if (!canPlace(proj.x, proj.y - 28, tw, 30, true)) continue;

          ctx.save();
          ctx.globalAlpha = unlocked ? (hasPath ? 0.55 : 0.96) : 0.35;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 4.5;
          ctx.strokeStyle = 'rgba(4, 8, 18, 0.88)';
          ctx.strokeText(text, proj.x, proj.y - 28);
          ctx.fillStyle = hv.hub.world === 'sky' ? '#f6dfb2' : '#bff6fa';
          ctx.fillText(text, proj.x, proj.y - 28);
          ctx.restore();
        }

        // Priority 4: Nearby Core Concepts visible only when zoomed in close (depth <= 115, >= 13px floor)
        const nearbyConcepts: Array<{ nv: NodeVisual; x: number; y: number; depth: number }> = [];
        for (const [id, nv] of nodeVisuals.entries()) {
          if (nv.node.type !== 'concept') continue;
          if (nv.node.historicalYear > curYear) continue;
          if (id === selNode || id === hovId || pathSet?.has(id)) continue;
          const proj = projectToScreen([nv.liveWorldPos.x, nv.liveWorldPos.y, nv.liveWorldPos.z]);
          if (!proj || proj.depth > 115) continue;
          nearbyConcepts.push({ nv, ...proj });
        }
        nearbyConcepts.sort((a, b) => a.depth - b.depth);
        let placedConcepts = 0;
        for (const item of nearbyConcepts) {
          if (placedConcepts >= 14) break;
          ctx.font = '400 13px "Noto Sans SC", sans-serif';
          const tw = ctx.measureText(item.nv.node.title).width + 10;
          if (!canPlace(item.x, item.y - 14, tw, 18, false)) continue;
          placedConcepts += 1;
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(4, 8, 18, 0.86)';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.strokeText(item.nv.node.title, item.x, item.y - 14);
          ctx.fillStyle = hasPath ? 'rgba(185,195,212,0.34)' : 'rgba(235, 242, 252, 0.78)';
          ctx.fillText(item.nv.node.title, item.x, item.y - 14);
        }

        ctx.restore();
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!disposed && !rafId) {
        clock.getDelta();
        animate();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    if (!document.hidden) {
      animate();
    }

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onControlsStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      clearGroup(pathGroup);
      clearGroup(profileGroup);
      for (const d of disposables) {
        d.dispose();
      }
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [graph]);

  if (webglError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#040812] p-8 text-center">
        <div className="max-w-md rounded-2xl border border-white/15 bg-[#080c16]/85 p-6 backdrop-blur-xl">
          <h2 className="font-serif-display text-xl text-[#f6dfb2]">3D 星海引擎未能开启 WebGL</h2>
          <p className="mt-2 text-sm text-[#b9c3d4]">{webglError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#040812]">
      <div ref={containerRef} data-testid="universe-canvas" className="h-full w-full" />
      <canvas
        ref={labelCanvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
    </div>
  );
}
