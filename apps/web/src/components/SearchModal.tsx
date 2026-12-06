import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Moon,
  Search,
  Sparkles,
  Terminal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { NodeType, SearchEntry, WorldId } from '@starlight/schema';
import type { ThemeMode } from '@starlight/design-tokens';
import { ambientAudio } from '../audio/ambientAudio';
import { dataProvider } from '../data/provider';
import { useUserStore } from '../store/useUserStore';
import { useToastStore } from '../ui';
import { enhanceSearchFilter } from '../utils/pinyinSearch';
import { DriftBottleIllustration } from './art';
import { triggerWorldSwitch } from './TopHudBar';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
}

type CommandItem =
  | { kind: 'continue'; id: string; path: string; title: string; ismTitle: string }
  | { kind: 'node'; id: string; entry: SearchEntry }
  | {
      kind: 'jump';
      id: string;
      label: string;
      summary: string;
      keywords: string;
      world?: WorldId;
      to: string;
    }
  | {
      kind: 'action';
      id: string;
      label: string;
      summary: string;
      keywords: string;
      run: () => void;
    };

const JUMP_ITEMS: Array<Extract<CommandItem, { kind: 'jump' }>> = [
  { kind: 'jump', id: 'jump:ex', label: '存在主义', summary: '哲学星空 · 自由、荒诞与存在先于本质', keywords: '存在主义 星空 哲学 sky existentialism czzy', world: 'sky', to: '/sky/existentialism' },
  { kind: 'jump', id: 'jump:st', label: '斯多葛主义', summary: '哲学星空 · 控制二分法与内在宁静', keywords: '斯多葛主义 星空 哲学 sky stoicism sdgzy', world: 'sky', to: '/sky/stoicism' },
  { kind: 'jump', id: 'jump:ni', label: '虚无主义', summary: '哲学星空 · 价值重估与意义危机', keywords: '虚无主义 星空 哲学 sky nihilism xwzy', world: 'sky', to: '/sky/nihilism' },
  { kind: 'jump', id: 'jump:pa', label: '精神分析', summary: '心理学深海 · 潜意识、梦与防御机制', keywords: '精神分析 深海 心理学 sea psychoanalysis jsfx', world: 'sea', to: '/sea/psychoanalysis' },
  { kind: 'jump', id: 'jump:pp', label: '积极心理学', summary: '心理学深海 · 心流、韧性与 PERMA 模型', keywords: '积极心理学 深海 心理学 sea positive-psychology jjxlx', world: 'sea', to: '/sea/positive-psychology' },
  { kind: 'jump', id: 'jump:bh', label: '行为主义', summary: '心理学深海 · 条件反射与强化程序', keywords: '行为主义 深海 心理学 sea behaviorism xwzy', world: 'sea', to: '/sea/behaviorism' },
  { kind: 'jump', id: 'jump:universe', label: '全景星海', summary: '双界星桥与跨流派全景索引', keywords: '全景 3d universe 星海', to: '/universe' },
  { kind: 'jump', id: 'jump:lab', label: '思想实验', summary: '六站直觉探索，定位你的双界坐标', keywords: '思想实验 lab 实验', to: '/lab' },
  { kind: 'jump', id: 'jump:mystars', label: '我的星座', summary: '个人已点亮节点星轨与笔记设置', keywords: '我的星座 档案 导出 my-stars', to: '/my-stars' },
  { kind: 'jump', id: 'jump:timeline', label: '人物时间轴', summary: '跨越古今的思想家脉络谱系', keywords: '时间轴 谱系 timeline', to: '/timeline' },
  { kind: 'jump', id: 'jump:cinema', label: '主义影单', summary: '24 部经典影片与场景思想解读', keywords: '影单 电影 cinema', to: '/cinema' },
  { kind: 'jump', id: 'jump:books', label: '原典书架', summary: '六大主义核心原著与入门书单', keywords: '书架 原典 books', to: '/books' },
  { kind: 'jump', id: 'jump:compare', label: '概念对照', summary: '并排比较两个思想节点异同', keywords: '对照 比较 compare', to: '/compare' },
  { kind: 'jump', id: 'jump:quiz', label: '测验与闪卡', summary: '自测题与间隔重复复习卡片', keywords: '测验 闪卡 quiz', to: '/quiz' },
  { kind: 'jump', id: 'jump:quotes', label: '思想名句', summary: '原话摘录与出处索引', keywords: '名句 quotes', to: '/quotes' },
  { kind: 'jump', id: 'jump:glossary', label: '术语词典', summary: '核心概念与哲学心理学术语速查', keywords: '术语 词典 glossary', to: '/glossary' },
];

const NODE_TYPE_GROUP_ORDER: Array<{ type: NodeType; heading: string }> = [
  { type: 'concept', heading: '概念' },
  { type: 'figure', heading: '人物' },
  { type: 'book', heading: '著作' },
  { type: 'article', heading: '文献' },
];

export function SearchModal({ open, onClose }: SearchModalProps) {
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const visitedNodeIds = useUserStore((s) => s.visitedNodeIds);
  const lastRead = useUserStore((s) => s.lastRead);
  const theme = useUserStore((s) => s.theme);
  const setTheme = useUserStore((s) => s.setTheme);
  const ambientSoundEnabled = useUserStore((s) => s.ambientSoundEnabled);
  const toggleAmbientSound = useUserStore((s) => s.toggleAmbientSound);

  const [query, setQuery] = useState('');
  const [allEntries, setAllEntries] = useState<SearchEntry[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 30);
    let cancelled = false;
    void dataProvider.search('', { limit: 200 }).then((items) => {
      if (!cancelled) setAllEntries(items);
    });
    return () => {
      window.clearTimeout(id);
      cancelled = true;
    };
  }, [open]);

  const actions = useMemo<Array<Extract<CommandItem, { kind: 'action' }>>>(() => {
    const cycleTheme = () => {
      const order: ThemeMode[] = ['auto', 'sky', 'sea', 'nihilism'];
      const next = order[(order.indexOf(theme) + 1) % order.length];
      setTheme(next);
      const label =
        next === 'auto'
          ? '跟随双界底色'
          : next === 'sea'
            ? '深海青绿'
            : next === 'nihilism'
              ? '虚无深空'
              : '星空紫蓝';
      pushToast(`已切换底色主题：${label}`, 'info');
    };
    const toggleSound = () => {
      const next = !ambientSoundEnabled;
      toggleAmbientSound();
      ambientAudio.setEnabled(next);
      pushToast(next ? '已开启氛围声' : '已静音氛围声', 'info');
    };
    return [
      {
        kind: 'action',
        id: 'act:theme-cycle',
        label: '切换底色主题（跟随双界 / 星空 / 深海 / 虚无）',
        summary: '依据当前所在世界或固定深色主题切换页面底色',
        keywords: '切换主题 theme 皮肤 星空 深海 虚无',
        run: cycleTheme,
      },
      {
        kind: 'action',
        id: 'act:sound',
        label: ambientSoundEnabled ? '关闭氛围声' : '开启氛围声',
        summary: '切换观测背景氛围声效',
        keywords: '氛围声 声音 静音 audio sound mute',
        run: toggleSound,
      },
      {
        kind: 'action',
        id: 'act:cover',
        label: '返回封面',
        summary: '回到星空心灵双界封面',
        keywords: '封面 首页 home cover',
        run: () => navigate('/'),
      },
    ];
  }, [ambientSoundEnabled, navigate, pushToast, setTheme, theme, toggleAmbientSound]);

  const recentLitEntries = useMemo(() => {
    if (allEntries.length === 0) return [];
    const byId = new Map(allEntries.map((e) => [e.id, e]));
    return Object.entries(visitedNodeIds)
      .sort((a, b) => b[1].localeCompare(a[1]))
      .map(([id]) => byId.get(id))
      .filter((e): e is SearchEntry => Boolean(e))
      .slice(0, 5);
  }, [allEntries, visitedNodeIds]);

  const sections = useMemo(() => {
    const raw = query.trim();
    const isJumpPrefix = raw.startsWith('>') || raw.startsWith('》');
    const isActionPrefix = raw.startsWith('!') || raw.startsWith('！');
    const clean = (isJumpPrefix || isActionPrefix ? raw.slice(1) : raw).trim().toLowerCase();

    const continueItem: Extract<CommandItem, { kind: 'continue' }> | null =
      !raw && lastRead
        ? {
            kind: 'continue',
            id: `continue:${lastRead.path}`,
            path: lastRead.path,
            title: lastRead.title,
            ismTitle: lastRead.ismTitle,
          }
        : null;

    if (!raw) {
      const recentNodes = (recentLitEntries.length > 0 ? recentLitEntries : allEntries.slice(0, 5)).map<
        Extract<CommandItem, { kind: 'node' }>
      >((entry) => ({
        kind: 'node',
        id: `recent:${entry.id}`,
        entry,
      }));
      return {
        continueItem,
        ismJumps: JUMP_ITEMS.slice(0, 6),
        nodeGroups: [
          {
            heading: recentLitEntries.length > 0 ? '最近点亮的节点' : '推荐节点',
            items: recentNodes,
          },
        ],
        jumpItems: JUMP_ITEMS.slice(6, 10),
        actionItems: actions.slice(0, 2),
      };
    }

    const matchText = (label: string, summary: string, keywords: string) =>
      !clean ||
      label.toLowerCase().includes(clean) ||
      summary.toLowerCase().includes(clean) ||
      keywords.toLowerCase().includes(clean);

    const matchedIsms = isActionPrefix
      ? []
      : JUMP_ITEMS.slice(0, 6).filter((j) => matchText(j.label, j.summary, j.keywords));

    const matchedNodes =
      isJumpPrefix || isActionPrefix ? [] : enhanceSearchFilter(allEntries, raw).slice(0, 16);

    const nodeGroups = NODE_TYPE_GROUP_ORDER.map(({ type, heading }) => ({
      heading,
      items: matchedNodes
        .filter((entry) => entry.type === type)
        .map<Extract<CommandItem, { kind: 'node' }>>((entry) => ({
          kind: 'node',
          id: `node:${entry.id}`,
          entry,
        })),
    })).filter((g) => g.items.length > 0);

    const jumpItems = isActionPrefix
      ? []
      : JUMP_ITEMS.slice(6)
          .filter((j) => matchText(j.label, j.summary, j.keywords))
          .slice(0, isJumpPrefix ? 12 : 4);

    const actionItems = isJumpPrefix
      ? []
      : actions
          .filter((a) => matchText(a.label, a.summary, a.keywords))
          .slice(0, isActionPrefix ? 6 : 3);

    return {
      continueItem: null,
      ismJumps: matchedIsms,
      nodeGroups,
      jumpItems,
      actionItems,
    };
  }, [actions, allEntries, lastRead, query, recentLitEntries]);

  const flatItems = useMemo<CommandItem[]>(() => {
    const out: CommandItem[] = [];
    if (sections.continueItem) out.push(sections.continueItem);
    out.push(...sections.ismJumps);
    for (const g of sections.nodeGroups) out.push(...g.items);
    out.push(...sections.jumpItems, ...sections.actionItems);
    return out;
  }, [sections]);

  if (!open) return null;

  const executeItem = (item: CommandItem) => {
    onClose();
    if (item.kind === 'continue') {
      navigate(item.path);
    } else if (item.kind === 'node') {
      navigate(`/${item.entry.world}/${item.entry.ismId}/node/${item.entry.slug}`);
    } else if (item.kind === 'jump') {
      if (item.world) {
        triggerWorldSwitch(item.world, navigate, item.to);
      } else {
        navigate(item.to);
      }
    } else {
      item.run();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-16 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="全站搜索与命令面板"
    >
      <div
        data-testid="observatory-command-palette"
        className="w-full max-w-2xl overflow-hidden rounded-[var(--radius-card)] border border-[var(--accent-gold-border)] bg-[var(--bg-panel-solid)] text-[var(--text-primary)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-5 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-[var(--accent-gold)]" strokeWidth={1.5} />
          <input
            ref={inputRef}
            data-testid="search-modal-input"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => (flatItems.length > 0 ? (i + 1) % flatItems.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) =>
                  flatItems.length > 0 ? (i - 1 + flatItems.length) % flatItems.length : 0,
                );
              } else if (e.key === 'Enter' && flatItems[activeIndex]) {
                e.preventDefault();
                executeItem(flatItems[activeIndex]);
              }
            }}
            placeholder="搜索主义、概念、人物、著作（支持拼音首字母 / 英文），输 > 跳转、输 ! 动作"
            className="flex-1 bg-transparent text-[15px] text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none"
          />
          <button
            type="button"
            aria-label="关闭命令面板"
            onClick={onClose}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[var(--radius-control)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Quick Mode Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-5 py-2 text-[14px] text-[var(--text-muted)]">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="cursor-pointer hover:text-[var(--text-primary)]"
            >
              全部搜索
            </button>
            <button
              type="button"
              onClick={() => {
                setQuery('> ');
                inputRef.current?.focus();
              }}
              className="cursor-pointer hover:text-[var(--accent-gold-light)]"
            >
              &gt; 跳转页面
            </button>
            <button
              type="button"
              onClick={() => {
                setQuery('! ');
                inputRef.current?.focus();
              }}
              className="cursor-pointer hover:text-[var(--accent-gold-light)]"
            >
              ! 快捷动作
            </button>
          </div>
          <span>↑↓ 选择 · Enter 打开 · Esc 关闭</span>
        </div>

        {/* Results — Height adapts dynamically to result count (Project Book §4.2) */}
        <div
          data-testid="command-palette-results"
          className="thin-scroll max-h-[60vh] divide-y divide-[var(--border-subtle)] overflow-y-auto"
        >
          {flatItems.length === 0 ? (
            <div className="flex flex-col items-center px-5 py-8 text-center text-[15px] text-[var(--text-muted)]">
              <DriftBottleIllustration className="mb-2 h-24 w-32" />
              <p>未找到匹配「{query}」的结果，可尝试拼音首字母、英文名，或输入 &gt; 跳转。</p>
            </div>
          ) : (
            <>
              {/* Continue Last Reading (Project Book §5.1) */}
              {sections.continueItem && (
                <div className="py-2">
                  <div className="px-5 py-1.5 text-[14px] font-medium text-[var(--accent-gold-light)]">
                    继续上次阅读
                  </div>
                  {(() => {
                    const item = sections.continueItem;
                    const idx = flatItems.indexOf(item);
                    const focused = idx === activeIndex;
                    return (
                      <button
                        type="button"
                        data-testid="palette-continue-reading"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => executeItem(item)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-2.5 text-left transition ${
                          focused ? 'bg-[var(--gold-veil)]' : 'hover:bg-[var(--gold-veil)]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <BookOpen className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.5} />
                          <span className="text-[15px] font-medium text-[var(--text-primary)]">
                            {item.title}
                          </span>
                          <span className="rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-2 py-0.5 text-[14px] text-[var(--accent-gold-light)]">
                            {item.ismTitle}
                          </span>
                        </div>
                        <ArrowRight className="h-4 w-4 text-[var(--text-muted)]" />
                      </button>
                    );
                  })()}
                </div>
              )}

              {/* Grouped Isms (主义) */}
              {sections.ismJumps.length > 0 && (
                <div className="py-2">
                  <div className="px-5 py-1.5 text-[14px] font-medium text-[var(--text-muted)]">
                    主义
                  </div>
                  {sections.ismJumps.map((item) => {
                    const idx = flatItems.indexOf(item);
                    const focused = idx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => executeItem(item)}
                        className={`flex w-full cursor-pointer flex-col gap-0.5 px-5 py-2.5 text-left transition ${
                          focused ? 'bg-[var(--gold-veil)]' : 'hover:bg-[var(--gold-veil)]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-serif-display text-[15px] font-semibold text-[var(--text-primary)]">
                            {item.label}
                          </span>
                          <span className="rounded-[var(--radius-tag)] border border-[var(--border-subtle)] px-2 py-0.5 text-[14px] text-[var(--accent-gold-light)]">
                            {item.world === 'sea' ? '心理学深海' : '哲学星空'}
                          </span>
                        </div>
                        <p className="line-clamp-1 text-[14px] text-[var(--text-secondary)]">
                          {item.summary}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Grouped Nodes: 概念 / 人物 / 著作 / 文献 — Strictly 2 lines per result */}
              {sections.nodeGroups.map((group) => (
                <div key={group.heading} className="py-2">
                  <div className="px-5 py-1.5 text-[14px] font-medium text-[var(--text-muted)]">
                    {group.heading}
                  </div>
                  {group.items.map((item) => {
                    const idx = flatItems.indexOf(item);
                    const focused = idx === activeIndex;
                    const e = item.entry;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`search-result-${e.slug}`}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => executeItem(item)}
                        className={`flex w-full cursor-pointer flex-col gap-1 px-5 py-2.5 text-left transition ${
                          focused ? 'bg-[var(--gold-veil)]' : 'hover:bg-[var(--gold-veil)]'
                        }`}
                      >
                        {/* Line 1: Chinese Title + Ism Tag */}
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`text-[15px] font-medium ${
                              focused ? 'text-[var(--gold-bright)]' : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {e.title}
                          </span>
                          <span className="shrink-0 rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-2 py-0.5 text-[14px] text-[var(--accent-gold-light)]">
                            {e.ismTitle}
                          </span>
                        </div>
                        {/* Line 2: Summary Definition */}
                        <p className="line-clamp-1 text-[14px] text-[var(--text-secondary)]">
                          {e.definition}
                        </p>
                      </button>
                    );
                  })}
                </div>
              ))}

              {/* Navigation Jumps */}
              {sections.jumpItems.length > 0 && (
                <div className="py-2">
                  <div className="px-5 py-1.5 text-[14px] font-medium text-[var(--text-muted)]">
                    页面跳转（&gt;）
                  </div>
                  {sections.jumpItems.map((item) => {
                    const idx = flatItems.indexOf(item);
                    const focused = idx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => executeItem(item)}
                        className={`flex w-full cursor-pointer flex-col gap-0.5 px-5 py-2.5 text-left transition ${
                          focused ? 'bg-[var(--gold-veil)]' : 'hover:bg-[var(--gold-veil)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-[15px] font-medium text-[var(--text-primary)]">
                            <Compass className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.5} />
                            <span>{item.label}</span>
                          </span>
                          <ArrowRight className="h-4 w-4 text-[var(--text-muted)]" />
                        </div>
                        <p className="line-clamp-1 text-[14px] text-[var(--text-secondary)]">
                          {item.summary}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Actions */}
              {sections.actionItems.length > 0 && (
                <div className="py-2">
                  <div className="px-5 py-1.5 text-[14px] font-medium text-[var(--text-muted)]">
                    快捷动作（!）
                  </div>
                  {sections.actionItems.map((item) => {
                    const idx = flatItems.indexOf(item);
                    const focused = idx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => executeItem(item)}
                        className={`flex w-full cursor-pointer flex-col gap-0.5 px-5 py-2.5 text-left transition ${
                          focused ? 'bg-[var(--gold-veil)]' : 'hover:bg-[var(--gold-veil)]'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-[15px] font-medium text-[var(--text-primary)]">
                          {item.id.includes('sound') ? (
                            ambientSoundEnabled ? (
                              <Volume2 className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.5} />
                            ) : (
                              <VolumeX className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                            )
                          ) : item.id.includes('theme') ? (
                            <Moon className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.5} />
                          ) : item.id.includes('cover') ? (
                            <Sparkles className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.5} />
                          ) : (
                            <Terminal className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                          )}
                          <span>{item.label}</span>
                        </div>
                        <p className="line-clamp-1 text-[14px] text-[var(--text-secondary)]">
                          {item.summary}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
