import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, Search, Sparkles, Waves } from 'lucide-react';
import { DESIGN_TOKENS, type ThemeMode } from '@starlight/design-tokens';
import {
  Button,
  Card,
  Dialog,
  Drawer,
  EmptyState,
  IconButton,
  Kbd,
  ProgressBar,
  SearchBox,
  Skeleton,
  Tabs,
  Tag,
  Tooltip,
  useToastStore,
} from '../ui';
import { useUserStore } from '../store/useUserStore';

export function DesignSystemPage() {
  const navigate = useNavigate();
  const theme = useUserStore((s) => s.theme);
  const setTheme = useUserStore((s) => s.setTheme);
  const pushToast = useToastStore((s) => s.push);

  const [tab, setTab] = useState<'all' | 'sky' | 'sea'>('all');
  const [searchVal, setSearchVal] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <main className="thin-scroll h-screen w-screen overflow-y-auto bg-[var(--bg-canvas)] px-4 py-8 text-[var(--text-primary)] sm:px-8">
      <div className="mx-auto max-w-[1040px] space-y-10 pb-16">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
          <div>
            <Button
              variant="text"
              size="sm"
              leftIcon={<ArrowLeft className="h-4 w-4" strokeWidth={1.5} />}
              onClick={() => navigate('/')}
            >
              返回封面
            </Button>
            <h1 className="font-serif-display mt-2 text-[32px] font-bold">
              星空心灵 v3.0 设计系统
            </h1>
            <p className="mt-1 text-[15px] text-[var(--text-secondary)]">
              统一美术包 v1.5.1 色板、字号阶梯、圆角规格、动效节拍与可复用 UI 组件验收台
            </p>
          </div>

          <div className="flex items-center gap-2">
            {(['sky', 'sea', 'nihilism'] as ThemeMode[]).map((t) => (
              <Button
                key={t}
                variant={theme === t ? 'primary' : 'secondary'}
                world={t === 'sea' ? 'sea' : 'sky'}
                size="sm"
                onClick={() => setTheme(t)}
              >
                {t === 'sky' ? '星空紫蓝' : t === 'sea' ? '深海青绿' : '虚无深空'}
              </Button>
            ))}
          </div>
        </header>

        {/* 1. Colors & Swatches */}
        <section className="space-y-4">
          <h2 className="font-serif-display text-[24px] font-semibold">色彩令牌与双界色阶</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: '星空深底 Sky Obsidian', hex: DESIGN_TOKENS.colors.sky.obsidian },
              { label: '统一古铜金 Gold', hex: DESIGN_TOKENS.colors.gold.primary },
              { label: '深海深底 Sea Abyss', hex: DESIGN_TOKENS.colors.sea.abyss },
              { label: '亮金高光 Gold Bright', hex: DESIGN_TOKENS.colors.gold.bright },
            ].map((sw) => (
              <Card key={sw.label} className="p-4">
                <div
                  className="mb-3 h-14 w-full rounded-[8px] border border-[var(--border-subtle)]"
                  style={{ backgroundColor: sw.hex }}
                />
                <div className="text-[15px] font-medium">{sw.label}</div>
                <div className="font-mono text-[14px] text-[var(--text-secondary)]">{sw.hex}</div>
              </Card>
            ))}
          </div>
        </section>

        {/* 2. Type Scale */}
        <section className="space-y-4">
          <h2 className="font-serif-display text-[24px] font-semibold">字号阶梯与行宽</h2>
          <Card className="space-y-3">
            <div className="text-[32px] font-serif-display font-bold">32px / 二级标题 · 思源宋体</div>
            <div className="text-[20px] font-serif-display font-semibold">20px / 卡片标题与主义入口</div>
            <p className="reading-measure text-[17px] text-[var(--text-primary)]">
              17px / 正文阅读基准：单行不超过 36 个汉字，行高 1.7，确保长时间在星空或纸质主题下阅读不产生视觉疲劳。
            </p>
            <div className="flex flex-wrap items-center gap-4 text-[14px] text-[var(--text-secondary)]">
              <span>13px / 最小中文辅助文本</span>
              <span>·</span>
              <span className="text-[14px] text-[var(--text-muted)]">14px+ / 弱化辅助色（0.50 透明）</span>
            </div>
          </Card>
        </section>

        {/* 3. Controls & Inputs */}
        <section className="space-y-4">
          <h2 className="font-serif-display text-[24px] font-semibold">按钮、标签、搜索与进度</h2>
          <Card className="space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" world="sky" leftIcon={<Sparkles className="h-4 w-4" strokeWidth={1.5} />}>
                星空主按钮
              </Button>
              <Button variant="primary" world="sea" leftIcon={<Waves className="h-4 w-4" strokeWidth={1.5} />}>
                深海主按钮
              </Button>
              <Button variant="secondary" world="sky">次级按钮</Button>
              <Button variant="text">文字按钮</Button>
              <IconButton aria-label="快速搜索" onClick={() => pushToast('已触发图标按钮', 'info')}>
                <Search className="h-4 w-4" strokeWidth={1.5} />
              </IconButton>
              <Kbd>Ctrl+K</Kbd>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Tag tone="sky">概念标签 4px</Tag>
              <Tag tone="sea">深海深度</Tag>
              <Tag tone="success">已人工审核</Tag>
              <Tag tone="warning">待复核</Tag>
              <Tag tone="error">需关注</Tag>
              <Tooltip content="悬浮解释卡片圆角 8px，对比度符合 WCAG AA">
                <Tag>悬停看 Tooltip</Tag>
              </Tooltip>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <SearchBox value={searchVal} onChange={setSearchVal} shortcut="Ctrl+K" />
              <Tabs
                value={tab}
                onChange={setTab}
                items={[
                  { id: 'all', label: '全部世界', count: 144 },
                  { id: 'sky', label: '星空哲学', count: 72 },
                  { id: 'sea', label: '深海心理', count: 72 },
                ]}
              />
            </div>

            <ProgressBar value={14} max={24} label="当前阅读路径点亮进度" world="sky" />
          </Card>
        </section>

        {/* 4. Overlay & States */}
        <section className="space-y-4">
          <h2 className="font-serif-display text-[24px] font-semibold">抽屉、弹窗、骨架与空态</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" world="sky" onClick={() => setDrawerOpen(true)}>
                  打开自适应抽屉
                </Button>
                <Button variant="secondary" world="sea" onClick={() => setDialogOpen(true)}>
                  打开规范弹窗
                </Button>
                <Button
                  variant="text"
                  onClick={() => pushToast('设计系统操作已记录', 'success')}
                >
                  弹出 Toast
                </Button>
              </div>
              <div className="space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </Card>

            <EmptyState
              icon={<BookOpen className="h-6 w-6" strokeWidth={1.5} />}
              title="暂无待复习卡片"
              description="当前流派测验全部正确掌握，可前往原典书架继续深化阅读。"
              action={<Button variant="secondary">浏览原典书架</Button>}
            />
          </div>
        </section>
      </div>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        world="sky"
        title={<h3 className="font-serif-display text-[20px] font-bold">自适应抽屉（桌面右滑 / 手机半屏全屏）</h3>}
      >
        <p className="reading-measure text-[15px] text-[var(--text-secondary)]">
          在桌面视口保持 24px 侧边抽屉圆角与舒适行宽；在 390px 手机视口自动切换为底部抽屉，支持点击或手势拖拉半屏与全屏切换。
        </p>
      </Drawer>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} title="设计令牌规范确认">
        <p className="text-[15px] text-[var(--text-secondary)]">
          支持 Esc 键与遮罩点击关闭，聚焦框与排版严格对齐设计令牌。
        </p>
      </Dialog>
    </main>
  );
}
