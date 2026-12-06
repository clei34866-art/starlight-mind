import { useCallback, useRef, useState } from 'react';
import * as THREE from 'three';
import { Copy, RotateCcw } from 'lucide-react';
import { TopHudBar } from '../components/TopHudBar';
import { CornerFrame } from '../components/art';
import { CopperplateViewport, type CopperplateSceneSetupContext } from '../three/copperplate/CopperplateViewport';
import {
  COPPERPLATE_DEFAULTS,
  createCopperplateMaterial,
  createEngravingLineMaterial,
  setCopperplateHighlight,
  type CopperplateParams,
  type CopperplateWorld,
} from '../three/copperplate/copperplateShader';
import { useToastStore } from '../ui';

interface ShaderLabPageProps {
  onOpenSearch: () => void;
}

const PART_INFO: Record<string, { title: string; hint: string }> = {
  astrolabe: { title: '星象仪铜环与核心球体', hint: '高光弧面 + 轮廓线 + 多环旋转对照' },
  column: { title: '古希腊凹槽石柱', hint: '竖向凹槽对明暗分层排线密度变化的测试' },
  plinth: { title: '阶梯底座立方体', hint: '硬棱角法线导数描边与暗面交叉排线测试' },
  torus: { title: '双叶纽结环体', hint: '连续负曲率遮挡与深海焦散投影测试' },
};

const SLIDER_SPECS: Array<{
  key: keyof CopperplateParams;
  label: string;
  min: number;
  max: number;
  step: number;
  seaOnly?: boolean;
}> = [
  { key: 'hatchDensity', label: '排线密度', min: 20, max: 120, step: 2 },
  { key: 'lineWidth', label: '铜版线宽', min: 0.3, max: 2.0, step: 0.05 },
  { key: 'goldBrightness', label: '金色亮度', min: 0.5, max: 1.8, step: 0.05 },
  { key: 'outlineStrength', label: '轮廓强度', min: 0.0, max: 2.0, step: 0.05 },
  { key: 'grainOpacity', label: '胶片颗粒', min: 0.0, max: 0.14, step: 0.005 },
  { key: 'bloomStrength', label: '金色泛光', min: 0.0, max: 1.2, step: 0.02 },
  { key: 'causticsIntensity', label: '深海焦散光纹', min: 0.0, max: 1.0, step: 0.02, seaOnly: true },
];

export function ShaderLabPage({ onOpenSearch }: ShaderLabPageProps) {
  const pushToast = useToastStore((s) => s.push);
  const [world, setWorld] = useState<CopperplateWorld>('sky');
  const [params, setParams] = useState<CopperplateParams>({ ...COPPERPLATE_DEFAULTS });
  const [fps, setFps] = useState<number>(60);
  const [selectedPart, setSelectedPart] = useState<string>('astrolabe');
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const selectedRef = useRef<string>('astrolabe');
  const groupsRef = useRef<Map<string, THREE.Group>>(new Map());

  const applySelectionToScene = useCallback((nextId: string) => {
    selectedRef.current = nextId;
    setSelectedPart(nextId);
    groupsRef.current.forEach((grp, id) => {
      setCopperplateHighlight(grp, id === nextId);
    });
  }, []);

  const setupScene = useCallback(
    ({ scene }: CopperplateSceneSetupContext) => {
      const partGroups = new Map<string, THREE.Group>();

      // Reference Astrolabe Ground Ring
      const floorRingGeom = new THREE.RingGeometry(2.8, 2.86, 96);
      floorRingGeom.rotateX(-Math.PI / 2);
      const floorRing = new THREE.Mesh(
        floorRingGeom,
        createCopperplateMaterial({ world: 'sky', emissiveBoost: 0.12, side: THREE.DoubleSide }),
      );
      floorRing.position.y = -1.2;
      scene.add(floorRing);

      // 1. Astrolabe Brass Rings + Central Sphere
      const astrolabeGrp = new THREE.Group();
      astrolabeGrp.userData.partId = 'astrolabe';
      astrolabeGrp.position.set(0, 0.35, 0);

      const coreSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 36, 24),
        createCopperplateMaterial({ world: 'sky', toneBias: 0.05 }),
      );
      const ringA = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.045, 16, 72),
        createCopperplateMaterial({ world: 'sky', toneBias: 0.08 }),
      );
      ringA.rotation.x = Math.PI * 0.25;
      const ringB = new THREE.Mesh(
        new THREE.TorusGeometry(1.18, 0.04, 16, 72),
        createCopperplateMaterial({ world: 'sky', toneBias: 0.06 }),
      );
      ringB.rotation.y = Math.PI * 0.35;
      const guideLine = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(
          Array.from({ length: 64 }, (_, i) => {
            const a = (i / 64) * Math.PI * 2;
            return new THREE.Vector3(Math.cos(a) * 1.42, 0, Math.sin(a) * 1.42);
          }),
        ),
        createEngravingLineMaterial({ opacity: 0.55 }),
      );
      astrolabeGrp.add(coreSphere, ringA, ringB, guideLine);
      scene.add(astrolabeGrp);
      partGroups.set('astrolabe', astrolabeGrp);

      // 2. Fluted Doric Column
      const colGrp = new THREE.Group();
      colGrp.userData.partId = 'column';
      colGrp.position.set(-2.0, -0.1, -0.4);
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.38, 1.8, 18),
        createCopperplateMaterial({ world: 'sky' }),
      );
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.18, 0.9),
        createCopperplateMaterial({ world: 'sky', toneBias: 0.06 }),
      );
      cap.position.y = 0.98;
      const colBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.52, 0.24, 16),
        createCopperplateMaterial({ world: 'sky', toneBias: -0.05 }),
      );
      colBase.position.y = -0.98;
      colGrp.add(shaft, cap, colBase);
      scene.add(colGrp);
      partGroups.set('column', colGrp);

      // 3. Stepped Plinth Cube
      const plinthGrp = new THREE.Group();
      plinthGrp.userData.partId = 'plinth';
      plinthGrp.position.set(2.05, -0.25, -0.35);
      const mainCube = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.95, 0.95),
        createCopperplateMaterial({ world: 'sky' }),
      );
      mainCube.position.y = 0.35;
      const baseStep = new THREE.Mesh(
        new THREE.BoxGeometry(1.32, 0.34, 1.32),
        createCopperplateMaterial({ world: 'sky', toneBias: -0.06 }),
      );
      baseStep.position.y = -0.52;
      plinthGrp.add(mainCube, baseStep);
      scene.add(plinthGrp);
      partGroups.set('plinth', plinthGrp);

      // 4. Torus Knot
      const torusGrp = new THREE.Group();
      torusGrp.userData.partId = 'torus';
      torusGrp.position.set(0, -0.42, 1.85);
      const torusKnot = new THREE.Mesh(
        new THREE.TorusKnotGeometry(0.46, 0.14, 96, 18),
        createCopperplateMaterial({ world: 'sky', toneBias: 0.04 }),
      );
      torusGrp.add(torusKnot);
      scene.add(torusGrp);
      partGroups.set('torus', torusGrp);

      groupsRef.current = partGroups;
      partGroups.forEach((grp, id) => {
        setCopperplateHighlight(grp, id === selectedRef.current);
      });

      return {
        update: (dt: number) => {
          ringA.rotation.z += dt * 0.28;
          ringB.rotation.x += dt * 0.22;
          torusKnot.rotation.y += dt * 0.35;
          mainCube.rotation.y += dt * 0.18;
        },
        onClickPart: (pid: string) => {
          applySelectionToScene(pid);
        },
      };
    },
    [applySelectionToScene],
  );

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(params, null, 2));
      pushToast('已复制当前着色器参数 JSON', 'success');
    } catch {
      pushToast('剪贴板不可用，请手动记录参数', 'warning');
    }
  };

  const activePart = PART_INFO[selectedPart] ?? PART_INFO.astrolabe;

  return (
    <>
      <TopHudBar mode="subpage" onOpenSearch={onOpenSearch} />

      <main
        className="min-h-screen w-full text-[var(--text-primary)]"
        style={{ background: 'var(--bg-sky-gradient)' }}
      >
        <div className="mx-auto max-w-[1440px] px-6 pb-12 pt-20 md:px-10">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-[14px] text-[var(--accent-gold-light)]">
                P3 · B 组版画风渲染管线调参台
              </div>
              <h1 className="font-serif-display mt-1 text-[28px] font-bold text-[var(--text-ivory)] md:text-[32px]">
                金线铜版画着色器实验室
              </h1>
            </div>

            <div className="flex items-center gap-3 text-[14px]">
              <span
                data-testid="shader-lab-fps"
                className="num rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] bg-[var(--surface-folio)] px-3 py-1 text-[var(--accent-gold-light)]"
              >
                {webglUnavailable ? '2D 回退' : `${fps} FPS`}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-6">
            {/* 3D Viewport */}
            <section className="col-span-12 lg:col-span-8">
              <div className="relative h-[560px] w-full rounded-[var(--radius-card)] border border-[var(--accent-gold-border)] bg-[var(--bg-sky-obsidian)]">
                {webglUnavailable ? (
                  <div
                    data-testid="shader-lab-fallback"
                    className="flex h-full flex-col items-center justify-center p-8 text-center"
                  >
                    <p className="font-serif-display text-[20px] font-bold text-[var(--text-primary)]">
                      当前设备不支持 WebGL 3D 渲染
                    </p>
                    <p className="mt-2 max-w-[32em] text-[15px] text-[var(--text-secondary)]">
                      已自动切换为安全静态说明，其余页面与阅读功能不受影响。
                    </p>
                  </div>
                ) : (
                  <CopperplateViewport
                    world={world}
                    params={params}
                    cameraPosition={[4.2, 2.7, 5.2]}
                    cameraTarget={[0, 0.1, 0.2]}
                    ariaLabel="金线铜版画 3D 着色器实时调参视口"
                    testId="shader-lab-viewport"
                    setupScene={setupScene}
                    onFpsSample={setFps}
                    onWebGLUnavailable={() => setWebglUnavailable(true)}
                  />
                )}

                {!webglUnavailable && (
                  <div className="pointer-events-none absolute bottom-4 left-4 z-20 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-panel-solid)]/90 px-4 py-2.5 text-[14px] backdrop-blur-md">
                    <div className="font-medium text-[var(--accent-gold-light)]">
                      已选中：{activePart.title}
                    </div>
                    <div className="text-[var(--text-secondary)]">{activePart.hint}</div>
                  </div>
                )}
              </div>
            </section>

            {/* Controls Panel */}
            <aside className="col-span-12 lg:col-span-4">
              <CornerFrame className="space-y-5 p-6">
                <div>
                  <h2 className="font-serif-display text-[20px] font-bold text-[var(--text-primary)]">
                    底色变体
                  </h2>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'sky', label: '星空紫蓝' },
                        { id: 'sea', label: '深海青绿' },
                        { id: 'nihilism', label: '虚无近黑' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`shader-world-${item.id}`}
                        onClick={() => setWorld(item.id)}
                        className={`cursor-pointer rounded-[var(--radius-control)] border px-2.5 py-2 text-[14px] transition ${
                          world === item.id
                            ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--accent-gold-light)]'
                            : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4 border-t border-[var(--border-subtle)] pt-4">
                  {SLIDER_SPECS.map((spec) => {
                    const disabled = spec.seaOnly && world !== 'sea';
                    const val = params[spec.key];
                    return (
                      <label key={spec.key} className="block text-[14px]">
                        <div className="mb-1 flex items-center justify-between">
                          <span
                            className={
                              disabled ? 'text-[var(--text-muted)]' : 'text-[var(--text-secondary)]'
                            }
                          >
                            {spec.label}
                            {spec.seaOnly ? '（深海生效）' : ''}
                          </span>
                          <span className="num text-[var(--accent-gold-light)]">
                            {Number(val).toFixed(spec.step < 0.05 ? 3 : spec.step < 1 ? 2 : 0)}
                          </span>
                        </div>
                        <input
                          type="range"
                          data-testid={`shader-slider-${spec.key}`}
                          disabled={disabled}
                          min={spec.min}
                          max={spec.max}
                          step={spec.step}
                          value={val}
                          onChange={(e) => {
                            const nextVal = Number(e.target.value);
                            setParams((prev) => ({ ...prev, [spec.key]: nextVal }));
                          }}
                          className="h-1.5 w-full cursor-pointer accent-[var(--accent-gold)] disabled:cursor-not-allowed disabled:opacity-40"
                        />
                      </label>
                    );
                  })}
                </div>

                <div className="flex flex-wrap gap-2.5 border-t border-[var(--border-subtle)] pt-4">
                  <button
                    type="button"
                    data-testid="shader-reset-btn"
                    onClick={() => setParams({ ...COPPERPLATE_DEFAULTS })}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-subtle)] px-3.5 py-2 text-[14px] text-[var(--text-secondary)] transition hover:border-[var(--accent-gold-border)] hover:text-[var(--text-primary)]"
                  >
                    <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
                    <span>恢复预设</span>
                  </button>
                  <button
                    type="button"
                    data-testid="shader-copy-btn"
                    onClick={() => void handleCopyJson()}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-3.5 py-2 text-[14px] font-semibold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-gold-light)]"
                  >
                    <Copy className="h-4 w-4" strokeWidth={1.5} />
                    <span>复制参数 JSON</span>
                  </button>
                </div>
              </CornerFrame>
            </aside>
          </div>
        </div>
      </main>
    </>
  );
}
