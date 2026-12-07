import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Sparkles, Waves } from 'lucide-react';
import type { IsmData, WorldId } from '@starlight/schema';
import { getCachedIsm, loadIsmCached } from '../../data/provider';
import { useUserStore } from '../../store/useUserStore';
import { EmblemDraw } from '../art';
import { ThoughtInstallationSection } from '../ThoughtInstallationSection';

export type InstallationIsmId =
  | 'existentialism'
  | 'stoicism'
  | 'nihilism'
  | 'psychoanalysis'
  | 'behaviorism'
  | 'positive-psychology';

export interface InstallationGalleryItem {
  id: InstallationIsmId;
  world: WorldId;
  worldLabel: string;
  tabLabel: string;
}

export const INSTALLATION_GALLERY_ITEMS: InstallationGalleryItem[] = [
  {
    id: 'existentialism',
    world: 'sky',
    worldLabel: '哲学星空',
    tabLabel: '存在主义 · 《禁闭》的房间',
  },
  {
    id: 'stoicism',
    world: 'sky',
    worldLabel: '哲学星空',
    tabLabel: '斯多葛 · 控制二分天平',
  },
  {
    id: 'nihilism',
    world: 'sky',
    worldLabel: '哲学星空',
    tabLabel: '虚无主义 · 熄灭的四角星',
  },
  {
    id: 'psychoanalysis',
    world: 'sea',
    worldLabel: '心理学深海',
    tabLabel: '精神分析 · 冰山剖切',
  },
  {
    id: 'behaviorism',
    world: 'sea',
    worldLabel: '心理学深海',
    tabLabel: '行为主义 · 斯金纳箱',
  },
  {
    id: 'positive-psychology',
    world: 'sea',
    worldLabel: '心理学深海',
    tabLabel: '积极心理学 · PERMA 生长之树',
  },
];

export function isValidInstallationIsmId(value: string | null): value is InstallationIsmId {
  return INSTALLATION_GALLERY_ITEMS.some((item) => item.id === value);
}

interface InstallationsGallerySectionProps {
  activeInst: InstallationIsmId;
  onSelectInst: (id: InstallationIsmId) => void;
}

export function InstallationsGallerySection({
  activeInst,
  onSelectInst,
}: InstallationsGallerySectionProps) {
  const navigate = useNavigate();
  const visited3DIds = useUserStore((s) => s.visited3DIds);
  const activeMeta =
    INSTALLATION_GALLERY_ITEMS.find((item) => item.id === activeInst) ??
    INSTALLATION_GALLERY_ITEMS[0];

  const [ismData, setIsmData] = useState<IsmData | null>(() => getCachedIsm(activeInst));
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const cached = getCachedIsm(activeInst);
    if (cached) {
      setIsmData(cached);
      setLoadError(null);
      return;
    }

    setIsmData(null);
    setLoadError(null);
    void loadIsmCached(activeInst)
      .then((res) => {
        if (!cancelled) {
          setIsmData(res);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError('无法加载该主义数据，请稍后重试。');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeInst]);

  return (
    <section data-testid="lab-installations-section" className="space-y-4">
      {/* 6 Installation Selector Pills (Symmetric 3x2 Desktop Grid) */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {INSTALLATION_GALLERY_ITEMS.map((item) => {
          const active = activeInst === item.id;
          const visited = Boolean(visited3DIds[`inst:${item.id}`]);
          const WorldIcon = item.world === 'sky' ? Sparkles : Waves;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`lab-inst-tab-${item.id}`}
              onClick={() => onSelectInst(item.id)}
              className={`inline-flex cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-control)] border px-3.5 py-2 text-left text-[14px] transition ${
                active
                  ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--accent-gold-light)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:border-[var(--accent-gold-border)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span className="inline-flex min-w-0 items-center gap-2">
                <WorldIcon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span className="truncate">{item.tabLabel}</span>
              </span>
              {visited && (
                <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent-gold)]" strokeWidth={2} />
              )}
            </button>
          );
        })}
      </div>

      {/* Compact Active World & Link Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-2.5 text-[14px]">
        <div className="flex flex-wrap items-center gap-2.5 text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-2.5 py-0.5 text-[14px] text-[var(--accent-gold-light)]">
            {activeMeta.worldLabel}
          </span>
          <span>{ismData ? `${ismData.title} · ${ismData.nodes.length} 个关联星图节点` : activeMeta.tabLabel}</span>
        </div>

        <button
          type="button"
          data-testid="lab-inst-goto-ism-btn"
          onClick={() => navigate(`/${activeMeta.world}/${activeMeta.id}`)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-3.5 py-1 text-[14px] font-medium text-[var(--accent-gold-light)] transition hover:border-[var(--accent-gold)]"
        >
          <span>前往「{ismData?.title ?? activeMeta.tabLabel.split(' · ')[0]}」专题主页</span>
          <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>

      {/* Interactive Copperplate 3D Installation Stage */}
      {loadError ? (
        <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 text-center text-[15px] text-[var(--text-secondary)]">
          {loadError}
        </div>
      ) : ismData && ismData.id === activeMeta.id ? (
        <ThoughtInstallationSection key={ismData.id} ism={ismData} world={activeMeta.world} />
      ) : (
        <div className="flex flex-col items-center justify-center gap-4 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] py-16 text-center">
          <EmblemDraw
            ismId={activeMeta.id}
            size={104}
            playKey={`lab-inst-load-${activeMeta.id}`}
            duration={800}
          />
          <div className="text-[15px] text-[var(--accent-gold-light)]">
            正在载入「{activeMeta.tabLabel}」3D 思想装置…
          </div>
        </div>
      )}
    </section>
  );
}
