import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Download,
  FileUp,
  Palette,
  Sparkles,
  Star,
  Sun,
} from 'lucide-react';
import type { KnowledgeNode, Manifest, UniverseBundle, WorldId } from '@starlight/schema';
import type { ThemeMode } from '@starlight/design-tokens';
import { TopHudBar } from '../components/TopHudBar';
import { dataProvider } from '../data/provider';
import { useUserStore } from '../store/useUserStore';
import { Button, Card, Tag, useToastStore } from '../ui';
import {
  buildAnkiCsv,
  buildObsidianMarkdownBundle,
  triggerFileDownload,
} from '../utils/exportNotes';

interface MyStarsPageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

const THEME_OPTIONS: Array<{
  id: ThemeMode;
  name: string;
  desc: string;
  swatch: string;
}> = [
  { id: 'sky', name: '夜空主题 (Sky)', desc: '深蓝夜幕 × 暖金星光（默认）', swatch: '#070B1A' },
  { id: 'sea', name: '深海主题 (Sea)', desc: '墨青潜渊 × 荧光青蓝', swatch: '#04131C' },
  { id: 'paper', name: '纸质阅读 (Paper)', desc: '浅暖宣纸 × 墨色高对比白天读本', swatch: '#F6F3EC' },
];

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

  // Deterministic "Daily Star" based on current calendar date
  const dailyStar = useMemo(() => {
    if (flatNodes.length === 0) return null;
    const today = new Date().toISOString().slice(0, 10);
    let hash = 0;
    for (let i = 0; i < today.length; i++) {
      hash = (hash * 31 + today.charCodeAt(i)) >>> 0;
    }
    return flatNodes[hash % flatNodes.length];
  }, [flatNodes]);

  // Render Personal Constellation Canvas across all 144 nodes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !bundle) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 720;
    const H = 360;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#050916';
    ctx.fillRect(0, 0, W, H);

    // Subtle horizon divider
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(40, H / 2);
    ctx.lineTo(W - 40, H / 2);
    ctx.stroke();

    const clusterCenters: Record<string, [number, number]> = {
      existentialism: [360, 86],
      stoicism: [160, 96],
      nihilism: [560, 96],
      psychoanalysis: [360, 274],
      behaviorism: [160, 264],
      'positive-psychology': [560, 264],
    };

    for (const ism of bundle.isms) {
      const [cx, cy] = clusterCenters[ism.id] ?? [360, 180];
      const accent = ism.world === 'sea' ? '#5ce1e6' : '#e4b363';

      ctx.font = '600 13px "Noto Serif SC", serif';
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.textAlign = 'center';
      ctx.fillText(ism.title, cx, cy);

      ism.nodes.forEach((n, idx) => {
        const angle = (n.angleDeg * Math.PI) / 180;
        const dist = 24 + n.ring * 15 + (idx % 2) * 4;
        const x = cx + Math.cos(angle) * dist * 1.15;
        const y = cy + Math.sin(angle) * dist * 0.72;
        const isLit = Boolean(visitedNodeIds[n.id]);
        const isFav = favorites.includes(n.id);

        if (isLit) {
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(x, y);
          ctx.strokeStyle = ism.world === 'sea' ? 'rgba(92,225,230,0.38)' : 'rgba(228,179,99,0.38)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(x, y, isFav ? 4.4 : isLit ? 3.2 : 1.7, 0, Math.PI * 2);
        ctx.fillStyle = isLit ? accent : 'rgba(255,255,255,0.20)';
        ctx.fill();

        if (isFav) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      });
    }
    ctx.restore();
  }, [bundle, visitedNodeIds, favorites]);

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

  return (
    <div className="min-h-screen w-full bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <TopHudBar mode="subpage" onOpenSearch={onOpenSearch} />

      <main className="mx-auto w-full max-w-[1160px] space-y-8 px-5 pb-20 pt-24 md:px-10 md:pt-28">
        <header className="border-b border-[var(--border-subtle)] pb-6">
          <div className="flex items-center gap-2 text-[13px] text-[var(--text-muted)]">
            <Sparkles className="h-4 w-4 text-[var(--accent-sky)]" />
            <span>个人探索星海档案（本地持久化）</span>
          </div>
          <h1 className="font-serif-display mt-2 text-[32px] font-bold text-[var(--text-primary)] md:text-[40px]">
            每日一星 · 我的个人星图
          </h1>
          <p className="mt-2 text-[15px] text-[var(--text-secondary)]">
            查看你点亮的所有概念星辰、个人笔记、跨工具导出以及三套阅读主题皮肤切换。
          </p>
        </header>

        {/* Daily Star + Theme Skins */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {dailyStar && (
            <Card world={dailyStar.world} className="flex flex-col justify-between p-6 lg:col-span-7">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--accent-sky)]">
                    <Sun className="h-4 w-4" />
                    <span>今日推荐一星 · {new Date().toISOString().slice(0, 10)}</span>
                  </span>
                  <Tag tone={dailyStar.world}>{dailyStar.ismTitle}</Tag>
                </div>
                <h2 className="font-serif-display mt-3 text-[26px] font-bold text-[var(--text-primary)]">
                  {dailyStar.node.title}
                </h2>
                <p className="mt-2 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                  {dailyStar.node.definition}
                </p>
                <blockquote className="mt-4 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-[14px] italic text-[var(--text-secondary)]">
                  “{dailyStar.node.quote.text}”
                  <footer className="mt-1 text-right text-[13px] not-italic text-[var(--text-muted)]">
                    —— {dailyStar.node.quote.attribution}
                  </footer>
                </blockquote>
              </div>
              <div className="mt-5 flex justify-end">
                <Button
                  variant="primary"
                  world={dailyStar.world}
                  onClick={() =>
                    navigate(`/${dailyStar.world}/${dailyStar.ismId}/node/${dailyStar.node.slug}`)
                  }
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  去图谱点亮今日之星
                </Button>
              </div>
            </Card>
          )}

          {/* Theme Switcher Card */}
          <Card className="space-y-4 p-6 lg:col-span-5">
            <div className="flex items-center gap-2 text-[16px] font-semibold">
              <Palette className="h-4 w-4 text-[var(--accent-sea)]" />
              <span>全站主题皮肤切换</span>
            </div>
            <div className="space-y-2.5">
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
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-[12px] border p-3 text-left transition ${
                      active
                        ? 'border-[var(--accent-sky)] bg-[var(--accent-sky-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <span
                      className="h-7 w-7 shrink-0 rounded-full border border-[var(--border-subtle)]"
                      style={{ backgroundColor: t.swatch }}
                    />
                    <div>
                      <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                        {t.name}
                      </div>
                      <div className="text-[13px] text-[var(--text-muted)]">{t.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>
        </section>

        {/* Personal Constellation Canvas + Export Workshop */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="p-5 lg:col-span-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[14px]">
              <span className="font-semibold text-[var(--text-primary)]">
                我的双界亮灯星图（已点亮 {Object.keys(visitedNodeIds).length} / 144 · 收藏 {favorites.length}）
              </span>
              <button
                type="button"
                onClick={() => navigate('/universe')}
                className="cursor-pointer text-[13px] text-[var(--accent-sky)] hover:underline"
              >
                打开 3D 全景 →
              </button>
            </div>
            <canvas
              ref={canvasRef}
              className="aspect-[2/1] w-full rounded-[12px] border border-[var(--border-subtle)]"
            />
          </Card>

          <Card className="flex flex-col justify-between space-y-4 p-6 lg:col-span-4">
            <div className="space-y-3">
              <h2 className="font-serif-display text-[20px] font-bold text-[var(--text-primary)]">
                个人知识导出工坊
              </h2>
              <p className="text-[14px] text-[var(--text-secondary)]">
                所有进度与笔记均存储在本地浏览器，可随时带走进入你的第二大脑或记忆库。
              </p>
            </div>

            <div className="space-y-2.5">
              <Button
                className="w-full justify-start"
                variant="secondary"
                leftIcon={<Download className="h-4 w-4" />}
                onClick={handleExportObsidian}
              >
                导出 Obsidian 双链 (.md)
              </Button>
              <Button
                className="w-full justify-start"
                variant="secondary"
                leftIcon={<Download className="h-4 w-4" />}
                onClick={handleExportAnki}
              >
                导出个人 Anki 卡片 (.csv)
              </Button>
              <Button
                className="w-full justify-start"
                variant="secondary"
                leftIcon={<Download className="h-4 w-4" />}
                onClick={() => {
                  triggerFileDownload(
                    'starlight-mind-backup.json',
                    exportBackupJson(),
                    'application/json;charset=utf-8',
                  );
                  pushToast('全量 JSON 备份已下载', 'success');
                }}
              >
                导出全量 JSON 备份
              </Button>
              <Button
                className="w-full justify-start"
                variant="text"
                leftIcon={<FileUp className="h-4 w-4" />}
                onClick={() => fileRef.current?.click()}
              >
                从 JSON 备份恢复记录
              </Button>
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
          </Card>
        </section>

        {/* Favorites & Notes List */}
        <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card className="p-6">
            <h2 className="font-serif-display flex items-center gap-2 text-[20px] font-bold">
              <Star className="h-5 w-5 text-[var(--accent-sky)]" />
              <span>我的收藏（{favorites.length}）</span>
            </h2>
            {favorites.length === 0 ? (
              <p className="mt-4 text-[14px] text-[var(--text-muted)]">
                暂无收藏节点，在图谱卡片点击「收藏卡片」即可在此汇聚。
              </p>
            ) : (
              <div className="mt-4 flex flex-wrap gap-2">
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
                      className="cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-[13px] text-[var(--text-primary)] hover:border-[var(--accent-sky-border)]"
                    >
                      {found.ismTitle} · {found.node.title}
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="font-serif-display text-[20px] font-bold">
              我的笔记归档（{Object.keys(notes).length}）
            </h2>
            {Object.keys(notes).length === 0 ? (
              <p className="mt-4 text-[14px] text-[var(--text-muted)]">
                暂无随想笔记，在任何节点卡片底部写下思考都会自动整理在这里。
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {Object.values(notes).map((note) => (
                  <button
                    key={note.nodeId}
                    type="button"
                    onClick={() => navigate(`/${note.world}/${note.ismId}/node/${note.slug}`)}
                    className="block w-full cursor-pointer rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-left hover:border-[var(--accent-sea-border)]"
                  >
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {note.ismTitle} · {note.nodeTitle}
                      </span>
                      <span className="font-mono text-[12px] text-[var(--text-muted)]">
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
          </Card>
        </section>
      </main>
    </div>
  );
}
