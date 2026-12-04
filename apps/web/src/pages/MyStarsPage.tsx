import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Download, FileUp, Sparkles, Star } from 'lucide-react';
import type { IsmData, KnowledgeNode, Manifest, UniverseBundle, WorldId } from '@starlight/schema';
import type { ThemeMode } from '@starlight/design-tokens';
import { TopHudBar } from '../components/TopHudBar';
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

const CONSTELLATION_NAMES: Record<string, { full: string; en: string }> = {
  existentialism: { full: '存在主义 · 你的猎户', en: 'ORION OF FREEDOM' },
  stoicism: { full: '斯多葛主义 · 你的仙后', en: 'CASSIOPEIA OF ORDER' },
  nihilism: { full: '虚无主义 · 你的天鹅', en: 'CYGNUS OF REVALUATION' },
  psychoanalysis: { full: '精神分析 · 你的深渊星轨', en: 'ABYSSAL STREAM' },
  'positive-psychology': { full: '积极心理学 · 你的流光星群', en: 'PELAGIC FLOURISH' },
  behaviorism: { full: '行为主义 · 你的潮汐星路', en: 'TIDAL CIRCUIT' },
};

const THEME_OPTIONS: Array<{
  id: ThemeMode;
  name: string;
  desc: string;
  swatch: string;
}> = [
  { id: 'sky', name: '星空墨黑', desc: '墨黑夜幕 × 星光金', swatch: '#05070F' },
  { id: 'sea', name: '深海暗蓝', desc: '深渊暗蓝 × 生物荧光青', swatch: '#020D14' },
  { id: 'paper', name: '图录纸白', desc: '暖宣纸底 × 高对比墨字', swatch: '#F6F3EC' },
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
  const accent = isSea ? '#6fd6d2' : '#f2c46d';

  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, isSea ? '#031520' : '#080b18');
  bgGrad.addColorStop(1, isSea ? '#020d14' : '#05070f');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  if (forPoster) {
    ctx.strokeStyle = isSea ? 'rgba(111,214,210,0.24)' : 'rgba(242,196,109,0.24)';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, W - 72, H - 72);
  }

  if (activeIsm) {
    const cx = W / 2;
    const cy = forPoster ? H * 0.45 : H * 0.48;
    const scale = Math.min(W / 720, H / 400);

    // Collect positions + chronological lit trail
    const positioned = activeIsm.nodes.map((node, idx) => ({
      node,
      ...computeNodePos(node, idx, cx, cy, scale),
      litAt: visitedNodeIds[node.id] ?? null,
    }));

    const litTrail = positioned
      .filter((p) => p.litAt !== null)
      .sort((a, b) => (a.litAt ?? '').localeCompare(b.litAt ?? ''));

    // Faint reference unlit stars
    for (const p of positioned) {
      if (p.litAt) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.8 * scale, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(207, 200, 184, 0.18)';
      ctx.fill();
    }

    // Chronological constellation polyline
    if (litTrail.length > 1) {
      ctx.beginPath();
      litTrail.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = isSea ? 'rgba(111, 214, 210, 0.62)' : 'rgba(242, 196, 109, 0.62)';
      ctx.lineWidth = 1.15 * scale;
      ctx.stroke();
    }

    // Lit stars along user's trail
    litTrail.forEach((p, orderIdx) => {
      const isFav = favorites.includes(p.node.id);
      const r = (p.node.type === 'concept' ? 4.2 : 3.0) * scale;
      const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4.5);
      halo.addColorStop(0, isSea ? 'rgba(111,214,210,0.45)' : 'rgba(242,196,109,0.45)');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
      if (isFav) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2 * scale;
        ctx.stroke();
      }

      if (forPoster || orderIdx === 0 || orderIdx === litTrail.length - 1 || p.node.type === 'concept') {
        ctx.font = `${Math.round(11 * scale)}px "Noto Serif SC", serif`;
        ctx.fillStyle = 'rgba(236, 230, 216, 0.78)';
        ctx.textAlign = 'center';
        ctx.fillText(p.node.title, p.x, p.y - r - 6 * scale);
      }
    });

    // Caption overlay
    const meta = CONSTELLATION_NAMES[activeIsm.id] ?? {
      full: `${activeIsm.title} · 你的星轨`,
      en: activeIsm.enTitle.toUpperCase(),
    };
    const isComplete = litTrail.length >= activeIsm.nodes.length;

    ctx.textAlign = 'left';
    ctx.font = `500 ${Math.round(11 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = 'rgba(220, 214, 200, 0.52)';
    ctx.fillText(
      `MY CONSTELLATION · ${litTrail.length} / ${activeIsm.nodes.length} LIT${isComplete ? ` · ${meta.en}` : ''}`,
      forPoster ? 72 : 28,
      forPoster ? 88 : 34,
    );

    ctx.font = `700 ${Math.round((forPoster ? 28 : 19) * scale)}px "Noto Serif SC", serif`;
    ctx.fillStyle = '#f5f0e6';
    ctx.fillText(
      isComplete ? meta.full : `${activeIsm.title} · 你的第一段星轨`,
      forPoster ? 72 : 28,
      H - (forPoster ? 92 : 42),
    );

    ctx.font = `400 ${Math.round(11 * scale)}px "Noto Sans SC", sans-serif`;
    ctx.fillStyle = 'rgba(220, 214, 200, 0.52)';
    ctx.fillText(
      isComplete
        ? '已集满 24 颗星 · 专属星座命名已解锁 · 星空心灵'
        : '按点亮时间先后连线 · 集满 24 颗解锁专属星座命名',
      forPoster ? 72 : 28,
      H - (forPoster ? 62 : 20),
    );
    return;
  }

  // Dual-World Full Atlas Overview (All 6 isms with chronological trails inside each cluster)
  const scale = Math.min(W / 760, H / 400);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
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
    const clusterAccent = ism.world === 'sea' ? '#6fd6d2' : '#f2c46d';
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
      ctx.strokeStyle =
        ism.world === 'sea' ? 'rgba(111,214,210,0.52)' : 'rgba(242,196,109,0.52)';
      ctx.lineWidth = 0.95 * scale;
      ctx.stroke();
    }

    for (const p of positioned) {
      const isLit = Boolean(p.litAt);
      const isFav = favorites.includes(p.node.id);
      ctx.beginPath();
      ctx.arc(p.x, p.y, (isFav ? 3.8 : isLit ? 2.8 : 1.5) * scale, 0, Math.PI * 2);
      ctx.fillStyle = isLit ? clusterAccent : 'rgba(207,200,184,0.18)';
      ctx.fill();
    }

    ctx.font = `600 ${Math.round(12 * scale)}px "Noto Serif SC", serif`;
    ctx.fillStyle = 'rgba(245, 240, 230, 0.8)';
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
  const favorites = useUserStore((s) => s.favorites);
  const notes = useUserStore((s) => s.notes);
  const exportBackupJson = useUserStore((s) => s.exportBackupJson);
  const importBackupJson = useUserStore((s) => s.importBackupJson);

  const [bundle, setBundle] = useState<UniverseBundle | null>(null);
  const [selectedIsmId, setSelectedIsmId] = useState<string | 'all'>('existentialism');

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
    drawConstellationCanvas(
      ctx,
      1440,
      1080,
      bundle.isms,
      selectedIsmId,
      visitedNodeIds,
      favorites,
      true,
    );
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
    pushToast('已导出 Obsidian Markdown 双链笔记', 'success');
  };

  const handleExportAnki = () => {
    const selectedNodes = flatNodes.filter(
      (item) => visitedNodeIds[item.node.id] || favorites.includes(item.node.id) || notes[item.node.id],
    );
    const list = selectedNodes.length > 0 ? selectedNodes : flatNodes;
    const csv = buildAnkiCsv(list, notes);
    triggerFileDownload('starlight-personal-anki.csv', csv, 'text/csv;charset=utf-8');
    pushToast(`已导出 ${list.length} 张个人 Anki CSV 记忆卡`, 'success');
  };

  const totalLit = Object.keys(visitedNodeIds).length;
  const activeIsmObj = bundle?.isms.find((i) => i.id === selectedIsmId) ?? null;
  const activeLitCount = activeIsmObj
    ? activeIsmObj.nodes.filter((n) => Boolean(visitedNodeIds[n.id])).length
    : totalLit;
  const activeUnlocked = activeIsmObj ? activeLitCount >= activeIsmObj.nodes.length : totalLit >= 144;

  return (
    <div className="min-h-screen w-full bg-[var(--bg-canvas)] pb-24 text-[var(--text-primary)]">
      <TopHudBar mode="subpage" onOpenSearch={onOpenSearch} />

      <main className="mx-auto w-full max-w-[1160px] space-y-14 px-6 pt-24 md:px-10 md:pt-28">
        {/* Atlas Editorial Header */}
        <header className="border-b border-[var(--border-subtle)] pb-7">
          <div className="label-mono flex items-center gap-2 text-[var(--star)]">
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>MY CONSTELLATION · 个人星座档案</span>
          </div>
          <h1 className="font-serif-display mt-3 text-[36px] font-bold leading-tight text-[var(--text-primary)] md:text-[48px]">
            我的星座
          </h1>
          <p className="mt-2 max-w-[38em] text-[15px] text-[var(--text-secondary)]">
            你点亮的每一颗思想节点按访问顺序彼此连线，绘成只属于你的个人星座。任一主义集满 24 颗星，即刻解锁专属星座命名与高清星图海报。
          </p>
        </header>

        {/* N1 · Personal Constellation Canvas */}
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 border-b border-[var(--border-subtle)] pb-2">
              <button
                type="button"
                onClick={() => setSelectedIsmId('all')}
                className={`-mb-[9px] cursor-pointer border-b-2 pb-2 text-[13px] transition ${
                  selectedIsmId === 'all'
                    ? 'border-[var(--star)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                }`}
              >
                全部双界（{totalLit}/144）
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
                    className={`-mb-[9px] inline-flex cursor-pointer items-center gap-1.5 border-b-2 pb-2 text-[13px] transition ${
                      active
                        ? ism.world === 'sea'
                          ? 'border-[var(--accent-sea)] text-[var(--text-primary)]'
                          : 'border-[var(--star)] text-[var(--text-primary)]'
                        : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                    }`}
                  >
                    <span>{ism.title}</span>
                    <span className="num text-[11px] opacity-70">{count}/24</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="download-constellation-poster-btn"
              onClick={handleDownloadPoster}
              className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-4 text-[13px] font-medium transition ${
                activeUnlocked
                  ? 'bg-[var(--star)] text-[var(--text-on-accent)] glow-star'
                  : 'border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{activeUnlocked ? '下载已命名星图海报' : '导出当前星轨海报'}</span>
            </button>
          </div>

          <canvas
            ref={canvasRef}
            data-testid="my-constellation-canvas"
            className="aspect-[2/1] w-full border border-[var(--border-subtle)] bg-[#05070f]"
          />
        </section>

        {/* Daily Star + Theme Skins (Ledger Split) */}
        <section className="grid grid-cols-1 gap-10 border-t border-[var(--border-subtle)] pt-10 lg:grid-cols-12">
          {dailyStar && (
            <div className="flex flex-col justify-between lg:col-span-7">
              <div>
                <div className="label-mono text-[var(--star)]">
                  DAILY STAR · 今日一星 · {new Date().toISOString().slice(0, 10)}
                </div>
                <h2 className="font-serif-display mt-2.5 text-[28px] font-bold text-[var(--text-primary)]">
                  {dailyStar.node.title}
                </h2>
                <p className="mt-2 text-[15px] leading-[1.72] text-[var(--text-secondary)]">
                  {dailyStar.node.definition}
                </p>
                <blockquote className="mt-5 border-l-2 border-[var(--star)] py-0.5 pl-4">
                  <p className="font-serif-display text-[18px] italic text-[var(--text-primary)]">
                    “{dailyStar.node.quote.text}”
                  </p>
                  <footer className="mt-1.5 text-[12.5px] text-[var(--text-muted)]">
                    — {dailyStar.node.quote.attribution}
                  </footer>
                </blockquote>
              </div>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() =>
                    navigate(`/${dailyStar.world}/${dailyStar.ismId}/node/${dailyStar.node.slug}`)
                  }
                  className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full bg-[var(--star)] px-5 text-[13px] font-semibold text-[var(--text-on-accent)] transition hover:brightness-105"
                >
                  <span>前往星图点亮</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          )}

          {/* Theme Skins + Export Ledger */}
          <div className="space-y-8 border-t border-[var(--border-subtle)] pt-8 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <div>
              <div className="label-mono mb-3 text-[var(--text-muted)]">THEME · 阅读主题</div>
              <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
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
                          className="h-4 w-4 rounded-full border border-[var(--border-subtle)]"
                          style={{ backgroundColor: t.swatch }}
                        />
                        <span>
                          <span className="block text-[14px] font-medium text-[var(--text-primary)]">
                            {t.name}
                          </span>
                          <span className="block text-[12px] text-[var(--text-muted)]">{t.desc}</span>
                        </span>
                      </span>
                      {active && <span className="h-2 w-2 rounded-full bg-[var(--star)] glow-star" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="label-mono mb-3 text-[var(--text-muted)]">EXPORT · 个人知识带走</div>
              <div className="flex flex-wrap gap-x-5 gap-y-2.5 text-[13px]">
                <button
                  type="button"
                  onClick={handleExportObsidian}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Obsidian (.md)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportAnki}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <Download className="h-3.5 w-3.5" />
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
                  className="inline-flex cursor-pointer items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>JSON 备份</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <FileUp className="h-3.5 w-3.5" />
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
        </section>

        {/* Favorites & Notes Ledger */}
        <section className="grid grid-cols-1 gap-10 border-t border-[var(--border-subtle)] pt-10 md:grid-cols-2">
          <div>
            <div className="label-mono mb-3 flex items-center gap-2 text-[var(--text-muted)]">
              <Star className="h-3.5 w-3.5 text-[var(--star)]" />
              <span>FAVORITES 收藏星标 · {favorites.length}</span>
            </div>
            {favorites.length === 0 ? (
              <p className="text-[14px] text-[var(--text-muted)]">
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
                      <span className="font-serif-display text-[15px] text-[var(--text-primary)]">
                        {found.node.title}
                      </span>
                      <span className="text-[12px] text-[var(--text-muted)]">{found.ismTitle}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <div className="label-mono mb-3 text-[var(--text-muted)]">
              NOTES 个人笔记归档 · {Object.keys(notes).length}
            </div>
            {Object.keys(notes).length === 0 ? (
              <p className="text-[14px] text-[var(--text-muted)]">
                暂无随想笔记，在任何节点卡片底部写下思考都会自动整理在这里。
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
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-serif-display text-[15px] text-[var(--text-primary)]">
                        {note.nodeTitle}
                        <span className="ml-2 font-sans text-[12px] text-[var(--text-muted)]">
                          {note.ismTitle}
                        </span>
                      </span>
                      <span className="num text-[11px] text-[var(--text-muted)]">
                        {note.updatedAt.slice(0, 10)}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[13.5px] text-[var(--text-secondary)]">
                      {note.text}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
