import { Suspense, lazy, useCallback, useEffect, useMemo, useState, type ComponentType } from 'react';
import { useNavigate } from 'react-router-dom';
import type { IsmData, KnowledgeNode, WorldId } from '@starlight/schema';
import type { CopperplateWorld } from '../three/copperplate/copperplateShader';
import type { InstallationCommonProps } from '../three/installations/types';
import { useUserStore } from '../store/useUserStore';
import { hasWebGLSupport } from '../utils/webglSupport';
import { CornerFrame, EmblemDraw } from './art';
import { NodeCardDrawer } from './NodeCardDrawer';

const LazySkinnerBoxScene = lazy(() => import('../three/installations/SkinnerBoxScene'));
const LazyIcebergSliceScene = lazy(() => import('../three/installations/IcebergSliceScene'));
const LazyHuisClosRoomScene = lazy(() => import('../three/installations/HuisClosRoomScene'));
const LazyControlScaleScene = lazy(() => import('../three/installations/ControlScaleScene'));
const LazyExtinguishedStarScene = lazy(() => import('../three/installations/ExtinguishedStarScene'));
const LazyPermaTreeScene = lazy(() => import('../three/installations/PermaTreeScene'));

const SCENE_MAP: Record<string, ComponentType<InstallationCommonProps>> = {
  behaviorism: LazySkinnerBoxScene,
  psychoanalysis: LazyIcebergSliceScene,
  existentialism: LazyHuisClosRoomScene,
  stoicism: LazyControlScaleScene,
  nihilism: LazyExtinguishedStarScene,
  'positive-psychology': LazyPermaTreeScene,
};

interface ThoughtInstallationSectionProps {
  ism: IsmData;
  world: WorldId;
}

function InstallationLoadingCard({ ism }: { ism: IsmData }) {
  return (
    <CornerFrame seaSurface={ism.world === 'sea'} className="p-8 md:p-10">
      <div className="flex flex-col items-center justify-center gap-4 py-10 text-center">
        <EmblemDraw ismId={ism.id} size={112} playKey={`inst-load-${ism.id}`} duration={900} />
        <div className="text-[15px] text-[var(--accent-gold-light)]">
          正在加载「{ism.title}」金线铜版画 3D 思想装置…
        </div>
      </div>
    </CornerFrame>
  );
}

export function ThoughtInstallationSection({ ism, world }: ThoughtInstallationSectionProps) {
  const navigate = useNavigate();
  const markVisited = useUserStore((s) => s.markVisited);
  const markVisited3D = useUserStore((s) => s.markVisited3D);

  useEffect(() => {
    markVisited3D(`inst:${ism.id}`);
  }, [ism.id, markVisited3D]);

  const [webglAvailable, setWebglAvailable] = useState<boolean>(() => hasWebGLSupport());
  const [drawerNode, setDrawerNode] = useState<KnowledgeNode | null>(null);

  const copperplateWorld: CopperplateWorld =
    ism.id === 'nihilism' ? 'nihilism' : world === 'sea' ? 'sea' : 'sky';

  const nodeBySlug = useMemo(() => {
    const map = new Map<string, KnowledgeNode>();
    for (const n of ism.nodes) {
      map.set(n.slug, n);
    }
    return map;
  }, [ism.nodes]);

  const handleOpenNodeSlug = useCallback(
    (slug: string) => {
      const target = nodeBySlug.get(slug) ?? ism.nodes[0] ?? null;
      if (target) {
        markVisited(target.id);
        setDrawerNode(target);
      }
    },
    [nodeBySlug, ism.nodes, markVisited],
  );

  const handleDrawerNavigateNode = useCallback(
    (next: KnowledgeNode) => {
      if (next.id.startsWith(`${ism.id}:`)) {
        markVisited(next.id);
        setDrawerNode(next);
      } else {
        const [targetIsmId] = next.id.split(':');
        const targetWorld =
          targetIsmId === 'psychoanalysis' ||
          targetIsmId === 'behaviorism' ||
          targetIsmId === 'positive-psychology'
            ? 'sea'
            : 'sky';
        navigate(`/${targetWorld}/${targetIsmId}/node/${next.slug}`);
      }
    },
    [ism.id, markVisited, navigate],
  );

  const handleOpenExperiment = useCallback(
    (expId: 'pavlov' | 'milgram' | 'hawthorne') => {
      navigate(`/lab?mode=classics&exp=${expId}`);
    },
    [navigate],
  );

  const handleWebGLUnavailable = useCallback(() => {
    setWebglAvailable(false);
  }, []);

  const SceneComponent = SCENE_MAP[ism.id];
  if (!SceneComponent) return null;

  return (
    <section data-testid="hero-installation-section" aria-labelledby="installation-heading">
      <Suspense fallback={<InstallationLoadingCard ism={ism} />}>
        <SceneComponent
          ism={ism}
          world={world}
          copperplateWorld={copperplateWorld}
          webglAvailable={webglAvailable}
          onWebGLUnavailable={handleWebGLUnavailable}
          onOpenNodeSlug={handleOpenNodeSlug}
          onOpenExperiment={handleOpenExperiment}
        />
      </Suspense>

      <NodeCardDrawer
        ism={ism}
        node={drawerNode}
        topOffsetClass="md:top-16"
        onClose={() => setDrawerNode(null)}
        onNavigateNode={handleDrawerNavigateNode}
      />
    </section>
  );
}
