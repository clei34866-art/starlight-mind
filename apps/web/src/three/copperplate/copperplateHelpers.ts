import * as THREE from 'three';
import {
  createCopperplateMaterial,
  createEngravingLineMaterial,
  createSilhouetteMaterial,
  type CopperplateParams,
  type CopperplateWorld,
} from './copperplateShader';

/** 标记 3D 构件标识，供光线投射与教学点击命中识别 */
export function tagPart(obj: THREE.Object3D, partId: string): void {
  obj.userData.partId = partId;
}

export interface CreateEngravedMeshOptions {
  partId?: string;
  toneBias?: number;
  emissiveBoost?: number;
  addEdges?: boolean;
  edgeOpacity?: number;
  edgeColor?: string;
  edgeThreshold?: number;
  side?: THREE.Side;
  params?: Partial<CopperplateParams>;
}

/**
 * 构建带铜版画排线材质与可选细金蚀刻边线的 3D 构件。
 * 默认保持克制自发光，确保交叉排线层次清晰不泛白。
 */
export function createEngravedMesh(
  geo: THREE.BufferGeometry,
  world: CopperplateWorld,
  opts: CreateEngravedMeshOptions = {},
): THREE.Mesh {
  const mat = createCopperplateMaterial({
    world,
    toneBias: opts.toneBias ?? 0,
    emissiveBoost: opts.emissiveBoost ?? 0.08,
    side: opts.side,
    params: opts.params,
  });
  const mesh = new THREE.Mesh(geo, mat);
  if (opts.partId) {
    tagPart(mesh, opts.partId);
  }

  if (opts.addEdges !== false) {
    const edgeGeo = new THREE.EdgesGeometry(geo, opts.edgeThreshold ?? 22);
    const edgeMat = createEngravingLineMaterial({
      color: opts.edgeColor ?? '#E8C47A',
      opacity: opts.edgeOpacity ?? 0.72,
    });
    const edges = new THREE.LineSegments(edgeGeo, edgeMat);
    mesh.add(edges);
  }

  return mesh;
}

/**
 * 构建平面发光铜版剪影（严格遵守项目书「不建人物与动物 3D 模型，一律使用平面剪影」约束）。
 */
export function createSilhouettePlane(
  points: Array<[number, number]>,
  world: CopperplateWorld,
  partId?: string,
  outlineColor = '#E8C47A',
): THREE.Mesh {
  const shape = new THREE.Shape();
  if (points.length > 0) {
    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) {
      shape.lineTo(points[i][0], points[i][1]);
    }
    shape.closePath();
  }

  const geo = new THREE.ShapeGeometry(shape);
  const mat = createSilhouetteMaterial(world);
  mat.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geo, mat);
  if (partId) {
    tagPart(mesh, partId);
  }

  const contourPts = points.map(([x, y]) => new THREE.Vector3(x, y, 0.008));
  const contourGeo = new THREE.BufferGeometry().setFromPoints(contourPts);
  const contourMat = createEngravingLineMaterial({ color: outlineColor, opacity: 0.9 });
  const frontLoop = new THREE.LineLoop(contourGeo, contourMat);
  mesh.add(frontLoop);

  const backContourPts = points.map(([x, y]) => new THREE.Vector3(x, y, -0.008));
  const backContourGeo = new THREE.BufferGeometry().setFromPoints(backContourPts);
  const backLoop = new THREE.LineLoop(backContourGeo, contourMat.clone());
  mesh.add(backLoop);

  return mesh;
}
