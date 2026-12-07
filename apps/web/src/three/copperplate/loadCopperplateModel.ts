import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { assetUrl } from '../../utils/assetUrl';
import {
  createCopperplateMaterial,
  createEngravingLineMaterial,
  type CopperplateParams,
  type CopperplateRole,
  type CopperplateWorld,
} from './copperplateShader';

export interface LoadedCopperplateModel {
  root: THREE.Group;
  byName: Map<string, THREE.Object3D>;
  parts: Map<string, THREE.Object3D[]>;
  dispose: () => void;
}

const VALID_ROLES = new Set<CopperplateRole>([
  'obsidian',
  'wood',
  'brass',
  'glass',
  'ceramic',
  'emissive',
  'silhouette',
  'burgundy',
  'emerald',
  'indigo',
]);

let sharedLoader: GLTFLoader | null = null;
let sharedDraco: DRACOLoader | null = null;

function getLoader(): GLTFLoader {
  if (!sharedDraco) {
    sharedDraco = new DRACOLoader();
    sharedDraco.setDecoderPath(assetUrl('/draco/'));
    sharedDraco.setDecoderConfig({ type: 'wasm' });
  }
  if (!sharedLoader) {
    sharedLoader = new GLTFLoader();
    sharedLoader.setDRACOLoader(sharedDraco);
  }
  return sharedLoader;
}

function resolveRole(matName?: string): CopperplateRole {
  if (!matName) return 'obsidian';
  const cleaned = matName.replace(/^mat_/, '').replace(/\.\d+$/, '').toLowerCase();
  return VALID_ROLES.has(cleaned as CopperplateRole)
    ? (cleaned as CopperplateRole)
    : 'obsidian';
}

function extractPartId(name: string): string | null {
  if (!name.startsWith('part_')) return null;
  const rest = name.slice(5);
  const dblIdx = rest.indexOf('__');
  return (dblIdx >= 0 ? rest.slice(0, dblIdx) : rest).replace(/\.\d+$/, '') || null;
}

function buildRoleMaterial(
  role: CopperplateRole,
  world: CopperplateWorld,
  params?: Partial<CopperplateParams>,
): THREE.ShaderMaterial {
  return createCopperplateMaterial({
    world,
    role,
    params,
  });
}

function addCrispEdges(
  mesh: THREE.Mesh,
  role: CopperplateRole,
  edgeAngle: number,
): THREE.LineSegments | null {
  if (role === 'glass' || role === 'emissive' || mesh.name.includes('_noedge')) {
    return null;
  }
  const edgeGeo = new THREE.EdgesGeometry(mesh.geometry, edgeAngle);
  if (edgeGeo.attributes.position.count === 0) {
    edgeGeo.dispose();
    return null;
  }
  const opacity =
    role === 'silhouette' ? 0.85 : role === 'brass' ? 0.45 : role === 'ceramic' ? 0.42 : 0.34;
  const color = role === 'silhouette' ? '#F2DCA8' : '#E8C47A';
  const edgeMat = createEngravingLineMaterial({ color, opacity });
  const segs = new THREE.LineSegments(edgeGeo, edgeMat);
  segs.raycast = () => {};
  mesh.add(segs);
  return segs;
}

export interface LoadCopperplateModelOptions {
  params?: Partial<CopperplateParams>;
  edgeAngle?: number;
}

/**
 * 异步加载 Blender 导出并经 Draco 压缩的 `.glb` 资产，
 * 按 Blender 材质名（`mat_obsidian`/`mat_brass`/`mat_glass` 等）自动替换统一古铜金铜版画着色器，
 * 并解析 `part_<id>__` 命名标签以支持光线投射点击联动。
 */
export async function loadCopperplateModel(
  modelRelPath: string,
  world: CopperplateWorld,
  opts: LoadCopperplateModelOptions = {},
): Promise<LoadedCopperplateModel> {
  const loader = getLoader();
  const gltf = await loader.loadAsync(assetUrl(modelRelPath));
  const root = gltf.scene;
  const edgeAngle = opts.edgeAngle ?? 32;

  const byName = new Map<string, THREE.Object3D>();
  const parts = new Map<string, THREE.Object3D[]>();
  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];

  const bindAncestryPartId = (obj: THREE.Object3D): string | null => {
    let cur: THREE.Object3D | null = obj;
    while (cur && cur !== root.parent) {
      const pid = extractPartId(cur.name);
      if (pid) return pid;
      cur = cur.parent;
    }
    return null;
  };

  const toDecorate: Array<{ mesh: THREE.Mesh; role: CopperplateRole }> = [];

  root.traverse((obj) => {
    if (obj.name) {
      byName.set(obj.name, obj);
      const stripped = obj.name.replace(/\.\d+$/, '');
      if (!byName.has(stripped)) {
        byName.set(stripped, obj);
      }
    }

    const partId = bindAncestryPartId(obj);
    if (partId) {
      obj.userData.partId = partId;
      if (!parts.has(partId)) parts.set(partId, []);
      parts.get(partId)!.push(obj);
    }

    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;

    const origMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const role = resolveRole(origMat?.name);

    const shaderMat = buildRoleMaterial(role, world, opts.params);
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => m.dispose());
    } else {
      origMat?.dispose?.();
    }
    mesh.material = shaderMat;
    disposableGeometries.push(mesh.geometry);
    disposableMaterials.push(shaderMat);
    toDecorate.push({ mesh, role });
  });

  for (const { mesh, role } of toDecorate) {
    const segs = addCrispEdges(mesh, role, edgeAngle);
    if (segs) {
      disposableGeometries.push(segs.geometry);
      disposableMaterials.push(segs.material as THREE.Material);
    }
  }

  return {
    root,
    byName,
    parts,
    dispose: () => {
      disposableGeometries.forEach((g) => g.dispose());
      disposableMaterials.forEach((m) => m.dispose());
    },
  };
}
