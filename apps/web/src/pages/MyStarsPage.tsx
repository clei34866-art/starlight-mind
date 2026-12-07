import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Box, ChevronDown, Download, FileUp, Settings, Sparkles, Star } from 'lucide-react';
import type { IsmData, KnowledgeNode, Manifest, UniverseBundle, WorldId } from '@starlight/schema';
import type { ThemeMode } from '@starlight/design-tokens';
import { TopHudBar } from '../components/TopHudBar';
import { FallenStarIllustration } from '../components/art';
import { dataProvider } from '../data/provider';
import { useUserStore } from '../store/useUserStore';
import { useToastStore } from '../ui';
import {
  buildAnkiCsv,
  buildObsidianMarkdownBundle,
  triggerFileDownload,
} from '../utils/exportNotes';

interface MyStarsPageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

const CONSTELLATION_NAMES: Record<string, string> = {
  existentialism: '存在主义 · 你的猎户',
  stoicism: '斯多葛主义 · 你的仙后',
  nihilism: '虚无主义 · 你的天鹅',
  psychoanalysis: '精神分析 · 你的深渊星轨',
  'positive-psychology': '积极心理学 · 你的流光星群',
  behaviorism: '行为主义 · 你的潮汐星路',
};

const SCENE_3D_CATALOG: Array<{ key: string; label: string; to: string }> = [
  { key: 'inst:existentialism', label: '《禁闭》房间', to: '/lab?mode=installations&inst=existentialism' },
  { key: 'inst:stoicism', label: '控制二分天平', to: '/lab?mode=installations&inst=stoicism' },
  { key: 'inst:nihilism', label: '熄灭四角星', to: '/lab?mode=installations&inst=nihilism' },
  { key: 'inst:psychoanalysis', label: '冰山剖切', to: '/lab?mode=installations&inst=psychoanalysis' },
  { key: 'inst:behaviorism', label: '斯金纳箱', to: '/lab?mode=installations&inst=behaviorism' },
  { key: 'inst:positive-psychology', label: 'PERMA 树', to: '/lab?mode=installations&inst=positive-psychology' },
  { key: 'exp:pavlov', label: '巴甫洛夫反射', to: '/lab?mode=classics&exp=pavlov' },
  { key: 'exp:milgram', label: '米尔格拉姆实验', to: '/lab?mode=classics&exp=milgram' },
  { key: 'exp:hawthorne', label: '霍桑照明实验', to: '/lab?mode=classics&exp=hawthorne' },
];

const THEME_OPTIONS: Array<{
  id: ThemeMode;
  name: string;
  desc: string;
  swatch: string;
}> = [
  { id: 'auto', name: '跟随双界底色（推荐）', desc: '哲学自动切换紫蓝星空，心理学自动切换青绿深海', swatch: '#0A0F24' },
  { id: 'sky', name: '星空紫蓝', desc: '深靛星空渐变配统一古铜金', swatch: '#1B2350' },
  { id: 'sea', name: '深海青绿', desc: '深渊青绿渐变配统一古铜金', swatch: '#0B3D44' },
  { id: 'nihilism', name: '虚无深空', desc: '近黑哑光底配静谧金线', swatch: '#05070F' },
];

function computeNodePos(n: KnowledgeNode, idx: number, cx: number, cy: number, scale: number) {
  const angle = (n.angleDeg * Math.PI) / 180;
  const dist = (48 + n.ring * 42 + (idx % 2) * 10) * scale;
  return {
    x: cx + Math.cos(angle) * dist * 1.24,
    y: cy + Math.sin(angle) * dist * 0.72,
  };
}

function drawConstellationCanvas(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  isms: IsmData[],
  activeIsmId: string | 'all',
  visitedNodeIds: Record<string, string>,
  favorites: string[],
  forPoster: boolean,
) {
  const activeIsm = activeIsmId === 'all' ? null : isms.find((i) => i.id === activeIsmId) ?? null;
  const isSea = activeIsm?.world === 'sea';
  const isNihilism = activeIsm?.id === 'nihilism';
  const accent = '#D9A441';
  const brightGold = '#F2DCA8';

  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  if (isNihilism) {
    bgGrad.addColorStop(0, '#05070F');
    bgGrad.addColorStop(1, '#070B1A');
  } else if (isSea) {
    bgGrad.addColorStop(0, '#030F15');
    bgGrad.addColorStop(1, '#0B3D44');
  } else {
    bgGrad.addColorStop(0, '#070B1A');
    bgGrad.addColorStop(1, '#1B2350');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  if (forPoster) {
    ctx.strokeStyle = 'rgba(217, 164, 65, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, W - 72, H - 72);
  }

  if (activeIsm) {
    const cx = W / 2;
    const cy = forPoster ? H * 0.45 : H * 0.48;
    const scale = Math.min(W / 720, H / 400);

    const positioned = activeIsm.nodes.map((node, idx) => ({
      node,
      ...computeNodePos(node, idx, cx, cy, scale),
      litAt: visitedNodeIds[node.id] ?? null,
    }));

    const litTrail = positioned
      .filter((p) => p.litAt !== null)
      .sort((a, b) => (a.litAt ?? '').localeCompare(b.litAt ?? ''));

    for (const p of positioned) {
      if (p.litAt) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.8 * scale, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(245, 241, 230, 0.22)';
      ctx.fill();
    }

    if (litTrail.length > 1) {
      ctx.beginPath();
      litTrail.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = 'rgba(217, 164, 65, 0.65)';
      ctx.lineWidth = 1.15 * scale;
      ctx.stroke();
    }

    litTrail.forEach((p, orderIdx) => {
      const isFav = favorites.includes(p.node.id);
      const r = (p.node.type === 'concept' ? 4.2 : 3.0) * scale;
      const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4.5);
      halo.addColorStop(0, 'rgba(217, 164, 65, 0.42)');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = orderIdx === litTrail.length - 1 ? brightGold : accent;
      ctx.fill();
      if (isFav) {
        ctx.strokeStyle = '#F5F1E6';
        ctx.lineWidth = 1.2 * scale;
        ctx.stroke();
      }

      if (forPoster || orderIdx === 0 || orderIdx === litTrail.length - 1 || p.node.type === 'concept') {
        ctx.font = `${Math.round(13 * scale)}px "Source Han Sans SC", "Noto Sans SC", sans-serif`;
        ctx.fillStyle = 'rgba(245, 241, 230, 0.88)';
        ctx.textAlign = 'center';
        ctx.fillText(p.node.title, p.x, p.y - r - 6 * scale);
      }
    });

    const fullTitle = CONSTELLATION_NAMES[activeIsm.id] ?? `${activeIsm.title} · 你的星轨`;
    const isComplete = litTrail.length >= activeIsm.nodes.length;

    ctx.textAlign = 'left';
    ctx.font = `500 ${Math.round(13 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = 'rgba(245, 241, 230, 0.72)';
    ctx.fillText(
      `已点亮 ${litTrail.length} / ${activeIsm.nodes.length}`,
      forPoster ? 72 : 28,
      forPoster ? 88 : 34,
    );

    ctx.font = `700 ${Math.round((forPoster ? 28 : 20) * scale)}px "Source Han Serif SC", "Noto Serif SC", serif`;
    ctx.fillStyle = '#F5F1E6';
    ctx.fillText(
      isComplete ? fullTitle : `${activeIsm.title} · 你的阅读星轨`,
      forPoster ? 72 : 28,
      H - (forPoster ? 92 : 44),
    );

    ctx.font = `400 ${Math.round(13 * scale)}px "Source Han Sans SC", "Noto Sans SC", sans-serif`;
    ctx.fillStyle = 'rgba(245, 241, 230, 0.72)';
    ctx.fillText(
      isComplete
        ? '已集满 24 颗星 · 专属星座命名已解锁'
        : '按点亮时间先后连线 · 集满 24 颗解锁专属星座命名',
      forPoster ? 72 : 28,
      H - (forPoster ? 62 : 20),
    );
    return;
  }

  const scale = Math.min(W / 760, H / 400);
  ctx.strokeStyle = 'rgba(217, 164, 65, 0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(40 * scale, H / 2);
  ctx.lineTo(W - 40 * scale, H / 2);
  ctx.stroke();

  const clusterCenters: Record<string, [number, number]> = {
    stoicism: [W * 0.22, H * 0.26],
    existentialism: [W * 0.5, H * 0.24],
    nihilism: [W * 0.78, H * 0.26],
    behaviorism: [W * 0.22, H * 0.74],
    psychoanalysis: [W * 0.5, H * 0.76],
    'positive-psychology': [W * 0.78, H * 0.74],
  };

  for (const ism of isms) {
    const [cx, cy] = clusterCenters[ism.id] ?? [W / 2, H / 2];
    const positioned = ism.nodes.map((n, idx) => {
      const a = (n.angleDeg * Math.PI) / 180;
      const dist = (22 + n.ring * 15 + (idx % 2) * 3) * scale;
      return {
        node: n,
        x: cx + Math.cos(a) * dist * 1.18,
        y: cy + Math.sin(a) * dist * 0.72,
        litAt: visitedNodeIds[n.id] ?? null,
      };
    });

    const litTrail = positioned
      .filter((p) => p.litAt !== null)
      .sort((a, b) => (a.litAt ?? '').localeCompare(b.litAt ?? ''));

    if (litTrail.length > 1) {
      ctx.beginPath();
      litTrail.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = 'rgba(217, 164, 65, 0.55)';
      ctx.lineWidth = 0.95 * scale;
      ctx.stroke();
    }

    for (const p of positioned) {
      const isLit = Boolean(p.litAt);
      const isFav = favorites.includes(p.node.id);
      ctx.beginPath();
      ctx.arc(p.x, p.y, (isFav ? 3.8 : isLit ? 2.8 : 1.6) * scale, 0, Math.PI * 2);
      ctx.fillStyle = isLit ? accent : 'rgba(245, 241, 230, 0.22)';
      ctx.fill();
    }

    ctx.font = `600 ${Math.round(13 * scale)}px "Source Han Serif SC", "Noto Serif SC", serif`;
    ctx.fillStyle = 'rgba(245, 241, 230, 0.88)';
    ctx.textAlign = 'center';
    ctx.fillText(ism.title, cx, cy + 4 * scale);
  }
}

export function MyStarsPage({ onOpenSearch }: MyStarsPageProps) {
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const theme = useUserStore((s) => s.theme);
  const setTheme = useUserStore((s) => s.setTheme);
  const visitedNodeIds = useUserStore((s) => s.visitedNodeIds);
  const visited3DIds = useUserStore((s) => s.visited3DIds);
  const explored3DCount = SCENE_3D_CATALOG.filter((item) => Boolean(visited3DIds[item.key])).length;
  const favorites = useUserStore((s) => s.favorites);
  const notes = useUserStore((s) => s.notes);
  const exportBackupJson = useUserStore((s) => s.exportBackupJson);
  const importBackupJson = useUserStore((s) => s.importBackupJson);

  const [bundle, setBundle] = useState<UniverseBundle | null>(null);
  const [selectedIsmId, setSelectedIsmId] = useState<string | 'all'>('existentialism');
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void dataProvider.getUniverse().then((res) => {
      if (!cancelled) setBundle(res);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const flatNodes = useMemo(() => {
    if (!bundle) return [];
    const list: Array<{ ismId: string; ismTitle: string; world: WorldId; node: KnowledgeNode }> = [];
    for (const ism of bundle.isms) {
      for (const node of ism.nodes) {
        list.push({ ismId: ism.id, ismTitle: ism.title, world: ism.world, node });
      }
    }
    return list;
  }, [bundle]);

  const nodesMap = useMemo(() => {
    const map = new Map<string, { ismTitle: string; node: KnowledgeNode }>();
    for (const item of flatNodes) {
      map.set(item.node.id, { ismTitle: item.ismTitle, node: item.node });
    }
    return map;
  }, [flatNodes]);

  const dailyStar = useMemo(() => {
    if (flatNodes.length === 0) return null;
    const today = new Date().toISOString().slice(0, 10);
    let hash = 0;
    for (let i = 0; i < today.length; i++) hash = (hash * 31 + today.charCodeAt(i)) >>> 0;
    return flatNodes[hash % flatNodes.length];
  }, [flatNodes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !bundle) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 800;
    const H = 400;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    drawConstellationCanvas(ctx, W, H, bundle.isms, selectedIsmId, visitedNodeIds, favorites, false);
    ctx.restore();
  }, [bundle, selectedIsmId, visitedNodeIds, favorites]);

  const handleDownloadPoster = () => {
    if (!bundle) return;
    const off = document.createElement('canvas');
    off.width = 1440;
    off.height = 1080;
    const ctx = off.getContext('2d');
    if (!ctx) return;
    drawConstellationCanvas(ctx, 1440, 1080, bundle.isms, selectedIsmId, visitedNodeIds, favorites, true);
    const a = document.createElement('a');
    a.href = off.toDataURL('image/png');
    a.download = `starlight-constellation-${selectedIsmId}.png`;
    a.click();
    pushToast('个人星座海报（1440×1080 PNG）已导出', 'success');
  };

  const handleExportObsidian = () => {
    const noteList = Object.values(notes);
    const md = buildObsidianMarkdownBundle(noteList, nodesMap);
    triggerFileDownload('starlight-mind-obsidian.md', md, 'text/markdown;charset=utf-8');
    pushToast('已导出 Obsidian Markdown 笔记', 'success');
  };

  const handleExportAnki = () => {
    const selectedNodes = flatNodes.filter(
      (item) => visitedNodeIds[item.node.id] || favorites.includes(item.node.id) || notes[item.node.id],
    );
    const list = selectedNodes.length > 0 ? selectedNodes : flatNodes;
    const csv = buildAnkiCsv(list, notes);
    triggerFileDownload('starlight-personal-anki.csv', csv, 'text/csv;charset=utf-8');
    pushToast(`已导出 ${list.length} 张 Anki CSV 记忆卡`, 'success');
  };

  const totalLit = Object.keys(visitedNodeIds).length;
  const activeIsmObj = bundle?.isms.find((i) => i.id === selectedIsmId) ?? null;
  const activeLitCount = activeIsmObj
    ? activeIsmObj.nodes.filter((n) => Boolean(visitedNodeIds[n.id])).length
    : totalLit;
  const activeUnlocked = activeIsmObj ? activeLitCount >= activeIsmObj.nodes.length : totalLit >= 144;

  return (
    <div
      className="min-h-screen w-full pb-24 text-[var(--text-primary)]"
      style={{ background: 'var(--bg-canvas-gradient)' }}
    >
      <TopHudBar mode="subpage" onOpenSearch={onOpenSearch} />

      <main className="mx-auto w-full max-w-[1200px] space-y-12 px-6 pt-24 md:px-10 md:pt-28">
        {/* Header */}
        <header className="border-b border-[var(--border-subtle)] pb-7">
          <div className="flex items-center gap-2 text-[14px] text-[var(--accent-gold-light)]">
            <Sparkles className="h-4 w-4" strokeWidth={1.5} />
            <span>个人阅读星轨与笔记档案</span>
          </div>
          <h1 className="font-serif-display mt-2 text-[32px] font-bold leading-tight text-[var(--text-primary)] md:text-[48px]">
            我的星座
          </h1>
          <p className="mt-2 max-w-[36em] text-[15px] leading-[1.7] text-[var(--text-secondary)]">
            你点亮的每一个节点会按阅读顺序彼此连线，绘成属于你的星座；任一主义集满 24 颗星，解锁专属命名与高清星图海报。
          </p>

          {/* First-Screen Empty State CTA (Project Book §4.2 + §7 G 组掉落的星插画) */}
          {totalLit === 0 && (
            <div
              data-testid="mystars-empty-cta-box"
              className="mt-6 flex flex-wrap items-center justify-between gap-5 rounded-[var(--radius-card)] border border-[var(--accent-gold-border)] bg-[var(--bg-panel)] p-6"
            >
              <div className="flex items-center gap-5">
                <FallenStarIllustration className="hidden h-20 w-24 shrink-0 sm:block" />
                <div>
                  <h2 className="font-serif-display text-[20px] font-semibold text-[var(--text-primary)]">
                    你的星图还没有亮起第一颗星
                  </h2>
                  <p className="mt-1 text-[15px] text-[var(--text-secondary)]">
                    从存在主义出发，打开任意一个节点，你的个人星座便会立刻开始绘制。
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="mystars-light-first-star-btn"
                onClick={() => navigate('/sky/existentialism/graph')}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-6 text-[15px] font-semibold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-gold-light)] glow-cta-hover"
              >
                <span>去点亮第一颗星</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          )}
        </header>

        {/* Constellation Canvas */}
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 border-b border-[var(--border-subtle)] pb-2">
              <button
                type="button"
                onClick={() => setSelectedIsmId('all')}
                className={`-mb-[9px] cursor-pointer border-b-2 pb-2 text-[14px] transition ${
                  selectedIsmId === 'all'
                    ? 'border-[var(--accent-gold)] font-medium text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                }`}
              >
                全部双界（<span className="num">{totalLit}/144</span>）
              </button>
              {(bundle?.isms ?? []).map((ism) => {
                const count = ism.nodes.filter((n) => Boolean(visitedNodeIds[n.id])).length;
                const active = selectedIsmId === ism.id;
                return (
                  <button
                    key={ism.id}
                    type="button"
                    data-testid={`constellation-tab-${ism.id}`}
                    onClick={() => setSelectedIsmId(ism.id)}
                    className={`-mb-[9px] inline-flex cursor-pointer items-center gap-1.5 border-b-2 pb-2 text-[14px] transition ${
                      active
                        ? 'border-[var(--accent-gold)] font-medium text-[var(--text-primary)]'
                        : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                    }`}
                  >
                    <span>{ism.title}</span>
                    <span className="num text-[14px] text-[var(--text-muted)]">{count}/24</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="download-constellation-poster-btn"
              onClick={handleDownloadPoster}
              className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] px-4 text-[14px] font-medium transition ${
                activeUnlocked
                  ? 'bg-[var(--accent-gold)] text-[var(--text-on-accent)] glow-cta-hover'
                  : 'border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] text-[var(--text-primary)] hover:border-[var(--accent-gold)]'
              }`}
            >
              <Download className="h-4 w-4" strokeWidth={1.5} />
              <span>{activeUnlocked ? '下载已命名星图海报' : '导出当前星轨海报'}</span>
            </button>
          </div>

          <canvas
            ref={canvasRef}
            data-testid="my-constellation-canvas"
            className="aspect-[2/1] w-full rounded-[var(--radius-card)] border border-[var(--accent-gold-border)] bg-[var(--bg-sky-obsidian)]"
          />
        </section>

        {/* Daily Star */}
        {dailyStar && (
          <section className="folio-card p-6 md:p-8">
            <div className="text-[14px] text-[var(--accent-gold-light)]">
              今日一星 · <span className="num">{new Date().toISOString().slice(0, 10)}</span>
            </div>
            <h2 className="font-serif-display mt-2 text-[24px] font-bold text-[var(--text-primary)] md:text-[32px]">
              {dailyStar.node.title}
            </h2>
            <p className="mt-2 max-w-[36em] text-[15px] leading-[1.7] text-[var(--text-secondary)]">
              {dailyStar.node.definition}
            </p>
            <blockquote className="mt-5 max-w-[36em] border-l-2 border-[var(--accent-gold)] py-1 pl-4">
              <p className="font-serif-display text-[17px] leading-[1.7] text-[var(--text-primary)]">
                “{dailyStar.node.quote.text}”
              </p>
              <footer className="mt-1.5 text-[14px] text-[var(--text-muted)]">
                — {dailyStar.node.quote.attribution}
              </footer>
            </blockquote>
            <div className="mt-6">
              <button
                type="button"
                onClick={() =>
                  navigate(`/${dailyStar.world}/${dailyStar.ismId}/node/${dailyStar.node.slug}`)
                }
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-5 text-[14px] font-semibold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-gold-light)] glow-cta-hover"
              >
                <span>前往星图点亮</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          </section>
        )}

        {/* 3D Installations & Classic Experiments Footprint */}
        <section
          data-testid="mystars-3d-footprint"
          className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[15px] font-medium text-[var(--accent-gold-light)]">
                <Box className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.5} />
                <span>3D 思想装置与经典实验足迹</span>
                <span className="num font-semibold">
                  {explored3DCount} / {SCENE_3D_CATALOG.length}
                </span>
              </div>
              <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
                亲手拆解并操作每一座 3D 铜版画思想装置与心理学实验仪器后，此处将自动点亮记录。
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/lab?mode=installations')}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-4 text-[14px] font-medium text-[var(--accent-gold-light)] transition hover:border-[var(--accent-gold)]"
            >
              <span>前往 3D 实验室</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>

          <div className="mt-4 h-2 w-full overflow-hidden rounded-[var(--radius-tag)] bg-[var(--border-subtle)]">
            <div
              className="h-full bg-[var(--accent-gold)] transition-[width] duration-300"
              style={{ width: `${Math.round((explored3DCount / SCENE_3D_CATALOG.length) * 100)}%` }}
            />
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {SCENE_3D_CATALOG.map((item) => {
              const lit = Boolean(visited3DIds[item.key]);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => navigate(item.to)}
                  className={`cursor-pointer rounded-[var(--radius-control)] border px-3 py-1.5 text-[14px] transition ${
                    lit
                      ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--accent-gold-light)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/45 text-[var(--text-muted)] hover:border-[var(--accent-gold-border)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {lit ? '✦ ' : '○ '}
                  {item.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Favorites & Notes */}
        <section className="grid grid-cols-1 gap-10 border-t border-[var(--border-subtle)] pt-10 md:grid-cols-2">
          <div>
            <div className="mb-3 flex items-center gap-2 text-[15px] font-medium text-[var(--accent-gold-light)]">
              <Star className="h-4 w-4" strokeWidth={1.5} />
              <span>收藏星标（<span className="num">{favorites.length}</span>）</span>
            </div>
            {favorites.length === 0 ? (
              <p className="text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                暂无收藏节点，打开节点卡片按 F 或在「···」菜单即可收藏。
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                {favorites.map((id) => {
                  const found = flatNodes.find((x) => x.node.id === id);
                  if (!found) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() =>
                        navigate(`/${found.world}/${found.ismId}/node/${found.node.slug}`)
                      }
                      className="flex w-full cursor-pointer items-center justify-between py-3 text-left transition hover:bg-[var(--bg-hover)]"
                    >
                      <span className="font-serif-display text-[17px] text-[var(--text-primary)]">
                        {found.node.title}
                      </span>
                      <span className="text-[14px] text-[var(--text-muted)]">{found.ismTitle}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <div className="mb-3 text-[15px] font-medium text-[var(--accent-gold-light)]">
              个人笔记归档（<span className="num">{Object.keys(notes).length}</span>）
            </div>
            {Object.keys(notes).length === 0 ? (
              <p className="text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                暂无随想笔记，在任何节点卡片里写下思考都会自动整理在这里。
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                {Object.values(notes).map((note) => (
                  <button
                    key={note.nodeId}
                    type="button"
                    onClick={() => navigate(`/${note.world}/${note.ismId}/node/${note.slug}`)}
                    className="block w-full cursor-pointer py-3.5 text-left transition hover:bg-[var(--bg-hover)]"
                  >
                    <div className="flex items-center justify-between text-[14px]">
                      <span className="font-serif-display text-[17px] text-[var(--text-primary)]">
                        {note.nodeTitle}
                        <span className="ml-2 font-sans text-[14px] text-[var(--text-muted)]">
                          {note.ismTitle}
                        </span>
                      </span>
                      <span className="num text-[14px] text-[var(--text-muted)]">
                        {note.updatedAt.slice(0, 10)}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[14px] text-[var(--text-secondary)]">
                      {note.text}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Collapsible Settings Section: Theme, Export, Backup (Project Book §4.2) */}
        <section className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
          <button
            type="button"
            data-testid="mystars-settings-toggle"
            aria-expanded={settingsOpen}
            onClick={() => setSettingsOpen((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between px-6 py-4 text-left transition hover:bg-[var(--gold-veil)]"
          >
            <span className="inline-flex items-center gap-2.5 text-[17px] font-medium text-[var(--text-primary)]">
              <Settings className="h-4 w-4 text-[var(--accent-gold-light)]" strokeWidth={1.5} />
              <span>设置（底色主题、笔记导出与本地备份）</span>
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[var(--accent-gold-light)] transition-transform duration-200 ${
                settingsOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={1.5}
            />
          </button>

          {settingsOpen && (
            <div
              data-testid="mystars-settings-panel"
              className="grid grid-cols-1 gap-8 border-t border-[var(--border-subtle)] p-6 lg:grid-cols-12"
            >
              <div className="lg:col-span-7">
                <h3 className="mb-3 text-[15px] font-medium text-[var(--accent-gold-light)]">
                  底色主题
                </h3>
                <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                  {THEME_OPTIONS.map((t) => {
                    const active = theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setTheme(t.id);
                          pushToast(`已切换至「${t.name}」`, 'info');
                        }}
                        className="flex w-full cursor-pointer items-center justify-between py-3 text-left transition hover:bg-[var(--bg-hover)]"
                      >
                        <span className="inline-flex items-center gap-3">
                          <span
                            className="h-5 w-5 rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)]"
                            style={{ backgroundColor: t.swatch }}
                          />
                          <span>
                            <span className="block text-[15px] font-medium text-[var(--text-primary)]">
                              {t.name}
                            </span>
                            <span className="block text-[14px] text-[var(--text-muted)]">{t.desc}</span>
                          </span>
                        </span>
                        {active && (
                          <span className="rounded-[var(--radius-tag)] bg-[var(--accent-gold)] px-2 py-0.5 text-[14px] font-medium text-[var(--text-on-accent)]">
                            当前
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-5">
                <h3 className="mb-3 text-[15px] font-medium text-[var(--accent-gold-light)]">
                  导出与备份
                </h3>
                <p className="mb-4 text-[14px] leading-[1.7] text-[var(--text-secondary)]">
                  你的学习记录与笔记全部保存在本地浏览器中，可随时导出带走或恢复备份。
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleExportObsidian}
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-subtle)] px-4 text-[14px] text-[var(--text-primary)] hover:border-[var(--accent-gold-border)] hover:bg-[var(--gold-veil)]"
                  >
                    <Download className="h-4 w-4" />
                    <span>Obsidian (.md)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportAnki}
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-subtle)] px-4 text-[14px] text-[var(--text-primary)] hover:border-[var(--accent-gold-border)] hover:bg-[var(--gold-veil)]"
                  >
                    <Download className="h-4 w-4" />
                    <span>Anki (.csv)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerFileDownload(
                        'starlight-mind-backup.json',
                        exportBackupJson(),
                        'application/json;charset=utf-8',
                      );
                      pushToast('全量 JSON 备份已下载', 'success');
                    }}
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-subtle)] px-4 text-[14px] text-[var(--text-primary)] hover:border-[var(--accent-gold-border)] hover:bg-[var(--gold-veil)]"
                  >
                    <Download className="h-4 w-4" />
                    <span>JSON 备份</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-subtle)] px-4 text-[14px] text-[var(--text-secondary)] hover:border-[var(--accent-gold-border)] hover:text-[var(--text-primary)]"
                  >
                    <FileUp className="h-4 w-4" />
                    <span>恢复备份</span>
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const res = importBackupJson(await file.text());
                      pushToast(
                        res.ok ? '已成功恢复本地记录' : res.error ?? '恢复失败',
                        res.ok ? 'success' : 'warning',
                      );
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
