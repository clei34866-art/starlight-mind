import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Compass,
  Moon,
  Search,
  Sparkles,
  Sun,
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
import { triggerWorldSwitch } from './TopHudBar';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
}

type CommandItem =
  | { kind: 'node'; id: string; entry: SearchEntry }
  | {
      kind: 'jump';
      id: string;
      label: string;
      en: string;
      keywords: string;
      world?: WorldId;
      to: string;
    }
  | {
      kind: 'action';
      id: string;
      label: string;
      en: string;
      keywords: string;
      run: () => void;
    };

const JUMP_ITEMS: Array<Extract<CommandItem, { kind: 'jump' }>> = [
  { kind: 'jump', id: 'jump:sky', label: '哲学星空 · 存在主义', en: 'SKY', keywords: '星空 哲学 sky existentialism', world: 'sky', to: '/sky/existentialism' },
  { kind: 'jump', id: 'jump:sea', label: '心理学深海 · 精神分析', en: 'SEA', keywords: '深海 心理学 sea psychoanalysis', world: 'sea', to: '/sea/psychoanalysis' },
  { kind: 'jump', id: 'jump:universe', label: '全景 3D 星海', en: '3D UNIVERSE', keywords: '全景 3d universe 星海', to: '/universe' },
  { kind: 'jump', id: 'jump:lab', label: '思想实验', en: 'THOUGHT LAB', keywords: '思想实验 lab 实验', to: '/lab' },
  { kind: 'jump', id: 'jump:mystars', label: '我的星座', en: 'CONSTELLATION', keywords: '我的星座 档案 导出 my-stars', to: '/my-stars' },
  { kind: 'jump', id: 'jump:timeline', label: '人物时间轴', en: 'TIMELINE', keywords: '时间轴 谱系 timeline', to: '/timeline' },
  { kind: 'jump', id: 'jump:cinema', label: '主义影单', en: 'CINEMA', keywords: '影单 电影 cinema', to: '/cinema' },
  { kind: 'jump', id: 'jump:books', label: '原典书架', en: 'LIBRARY', keywords: '书架 原典 books', to: '/books' },
  { kind: 'jump', id: 'jump:compare', label: '概念对照', en: 'COMPARE', keywords: '对照 比较 compare', to: '/compare' },
  { kind: 'jump', id: 'jump:quiz', label: '测验与闪卡', en: 'QUIZ & SRS', keywords: '测验 闪卡 quiz', to: '/quiz' },
  { kind: 'jump', id: 'jump:quotes', label: '思想名句', en: 'QUOTES', keywords: '名句 quotes', to: '/quotes' },
  { kind: 'jump', id: 'jump:glossary', label: '术语词典', en: 'GLOSSARY', keywords: '术语 词典 glossary', to: '/glossary' },
];

function MagnitudeGlyph({ type, world }: { type: NodeType; world: WorldId }) {
  const isSea = world === 'sea';
  if (type === 'concept') {
    return (
      <span
        title="一等星 · 概念"
        className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${
          isSea ? 'bg-[var(--accent-sea)] glow-sea-star' : 'bg-[var(--star)] glow-star'
        }`}
      />
    );
  }
  if (type === 'figure') {
    return (
      <span
        title="二等星 · 人物"
        className="inline-block h-2 w-2 shrink-0 rounded-full bg-[#f3ead8]"
      />
    );
  }
  if (type === 'book') {
    return (
      <span
        title="三等星 · 著作"
        className="inline-block h-2 w-2 shrink-0 rotate-45 bg-[#cfc8b8]/70"
      />
    );
  }
  return (
    <span
      title="四等星 · 文献"
      className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#cfc8b8]/45"
    />
  );
}

export function SearchModal({ open, onClose }: SearchModalProps) {
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const visitedNodeIds = useUserStore((s) => s.visitedNodeIds);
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
      const order: ThemeMode[] = ['sky', 'sea', 'paper'];
      const next = order[(order.indexOf(theme) + 1) % order.length];
      setTheme(next);
      pushToast(
        `已切换主题：${next === 'paper' ? '图录纸白' : next === 'sea' ? '深海暗蓝' : '星空墨黑'}`,
        'info',
      );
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
        label: '切换主题皮肤（星空 / 深海 / 纸白）',
        en: 'CYCLE THEME',
        keywords: '切换主题 theme 皮肤 夜间 纸质 浅色',
        run: cycleTheme,
      },
      {
        kind: 'action',
        id: 'act:sound',
        label: ambientSoundEnabled ? '关闭氛围声' : '开启氛围声',
        en: 'TOGGLE AUDIO',
        keywords: '氛围声 声音 静音 audio sound mute',
        run: toggleSound,
      },
      {
        kind: 'action',
        id: 'act:theme-paper',
        label: '切换至图录纸白主题',
        en: 'PAPER THEME',
        keywords: '纸白 浅色 paper 白天',
        run: () => {
          setTheme('paper');
          pushToast('已切换至图录纸白主题', 'info');
        },
      },
      {
        kind: 'action',
        id: 'act:cover',
        label: '返回水平线封面',
        en: 'COVER',
        keywords: '封面 首页 home cover',
        run: () => navigate('/'),
      },
    ];
  }, [ambientSoundEnabled, navigate, pushToast, setTheme, theme, toggleAmbientSound]);

  // Recently lit 5 stars for empty state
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

    if (!raw) {
      return {
        nodeItems: recentLitEntries.map<CommandItem>((entry) => ({
          kind: 'node',
          id: `recent:${entry.id}`,
          entry,
        })),
        nodeHeading: recentLitEntries.length > 0 ? 'RECENTLY LIT · 最近点亮的 5 颗星' : 'FEATURED · 推荐观测坐标',
        fallbackNodes:
          recentLitEntries.length === 0
            ? allEntries.slice(0, 5).map<CommandItem>((entry) => ({
                kind: 'node',
                id: `feat:${entry.id}`,
                entry,
              }))
            : [],
        jumpItems: JUMP_ITEMS.slice(0, 4),
        actionItems: actions.slice(0, 2),
      };
    }

    const matchText = (label: string, en: string, keywords: string) =>
      !clean ||
      label.toLowerCase().includes(clean) ||
      en.toLowerCase().includes(clean) ||
      keywords.toLowerCase().includes(clean);

    const nodeItems: CommandItem[] =
      isJumpPrefix || isActionPrefix
        ? []
        : enhanceSearchFilter(allEntries, raw)
            .slice(0, 14)
            .map((entry) => ({ kind: 'node', id: `node:${entry.id}`, entry }));

    const jumpItems = isActionPrefix
      ? []
      : JUMP_ITEMS.filter((j) => matchText(j.label, j.en, j.keywords)).slice(0, isJumpPrefix ? 12 : 4);

    const actionItems = isJumpPrefix
      ? []
      : actions.filter((a) => matchText(a.label, a.en, a.keywords)).slice(0, isActionPrefix ? 6 : 3);

    return {
      nodeItems,
      nodeHeading: `NODES · 节点（${nodeItems.length}）`,
      fallbackNodes: [] as CommandItem[],
      jumpItems,
      actionItems,
    };
  }, [actions, allEntries, query, recentLitEntries]);

  const flatItems = useMemo<CommandItem[]>(() => {
    const primaryNodes =
      sections.nodeItems.length > 0 ? sections.nodeItems : sections.fallbackNodes;
    return [...primaryNodes, ...sections.jumpItems, ...sections.actionItems];
  }, [sections]);

  if (!open) return null;

  const executeItem = (item: CommandItem) => {
    onClose();
    if (item.kind === 'node') {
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

  const displayNodes =
    sections.nodeItems.length > 0 ? sections.nodeItems : sections.fallbackNodes;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/78 px-3 pt-14 backdrop-blur-lg sm:px-4 sm:pt-20"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="观测台命令面板"
    >
      <div
        data-testid="observatory-command-palette"
        className="w-full max-w-2xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/96 text-[var(--text-primary)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Command Input */}
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
          <Search className="h-4 w-4 text-[var(--star)]" strokeWidth={1.5} />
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
            placeholder="搜节点（中文 / 拼音首字母）、输 > 跳转页面、输 ! 执行动作…"
            className="flex-1 bg-transparent text-[15px] text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none"
          />
          <button
            type="button"
            aria-label="关闭命令面板"
            onClick={onClose}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Prefix Hint Bar */}
        <div className="label-mono flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-5 py-2 text-[10px] text-[var(--text-muted)]">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="cursor-pointer hover:text-[var(--text-primary)]"
            >
              节点 / 拼音
            </button>
            <button
              type="button"
              onClick={() => {
                setQuery('> ');
                inputRef.current?.focus();
              }}
              className="cursor-pointer hover:text-[var(--star)]"
            >
              &gt; 跳转
            </button>
            <button
              type="button"
              onClick={() => {
                setQuery('! ');
                inputRef.current?.focus();
              }}
              className="cursor-pointer hover:text-[var(--accent-sea)]"
            >
              ! 动作
            </button>
          </div>
          <span>↑↓ 选择 · ENTER 执行 · ESC 关闭</span>
        </div>

        {/* 3-Section Unified Results */}
        <div className="thin-scroll max-h-[60vh] divide-y divide-[var(--border-subtle)] overflow-y-auto">
          {flatItems.length === 0 ? (
            <div className="py-12 text-center text-[14px] text-[var(--text-muted)]">
              未找到匹配「{query}」的节点或命令，试试输入 `&gt; 深海` 或 `! 切换主题`。
            </div>
          ) : (
            <>
              {/* Section 1: Nodes */}
              {displayNodes.length > 0 && (
                <div className="py-2">
                  <div className="label-mono px-5 py-2 text-[var(--text-muted)]">
                    {sections.nodeHeading}
                  </div>
                  {displayNodes.map((item) => {
                    if (item.kind !== 'node') return null;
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
                        className={`flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-2.5 text-left transition ${
                          focused ? 'bg-[var(--bg-hover)]' : 'hover:bg-[var(--bg-hover)]/60'
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3.5">
                          <MagnitudeGlyph type={e.type} world={e.world} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline gap-2.5">
                              <span
                                className={`font-serif-display text-[15px] font-medium ${
                                  focused ? 'text-[var(--star)]' : 'text-[var(--text-primary)]'
                                }`}
                              >
                                {e.title}
                              </span>
                              {e.enTitle && (
                                <span className="truncate font-mono text-[11px] text-[var(--text-muted)]">
                                  {e.enTitle}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 line-clamp-1 text-[12.5px] text-[var(--text-muted)]">
                              {e.definition}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2 text-[12px] text-[var(--text-muted)]">
                          <span>{e.ismTitle}</span>
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{
                              backgroundColor:
                                e.world === 'sea' ? 'var(--accent-sea)' : 'var(--star)',
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Section 2: Navigation Jumps */}
              {sections.jumpItems.length > 0 && (
                <div className="py-2">
                  <div className="label-mono px-5 py-2 text-[var(--text-muted)]">
                    NAVIGATE · 跳转（&gt;）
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
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-2.5 text-left transition ${
                          focused ? 'bg-[var(--bg-hover)]' : 'hover:bg-[var(--bg-hover)]/60'
                        }`}
                      >
                        <span className="inline-flex items-center gap-3">
                          <Compass
                            className={`h-3.5 w-3.5 ${
                              item.world === 'sea'
                                ? 'text-[var(--accent-sea)]'
                                : 'text-[var(--star)]'
                            }`}
                            strokeWidth={1.5}
                          />
                          <span className="text-[14px] text-[var(--text-primary)]">
                            {item.label}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-2">
                          <span className="label-mono text-[var(--text-muted)]">{item.en}</span>
                          <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Section 3: Observatory Actions */}
              {sections.actionItems.length > 0 && (
                <div className="py-2">
                  <div className="label-mono px-5 py-2 text-[var(--text-muted)]">
                    ACTIONS · 动作（!）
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
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-2.5 text-left transition ${
                          focused ? 'bg-[var(--bg-hover)]' : 'hover:bg-[var(--bg-hover)]/60'
                        }`}
                      >
                        <span className="inline-flex items-center gap-3">
                          {item.id.includes('sound') ? (
                            ambientSoundEnabled ? (
                              <Volume2 className="h-3.5 w-3.5 text-[var(--star)]" strokeWidth={1.5} />
                            ) : (
                              <VolumeX className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
                            )
                          ) : item.id.includes('paper') ? (
                            <Sun className="h-3.5 w-3.5 text-[var(--star)]" strokeWidth={1.5} />
                          ) : item.id.includes('theme') ? (
                            <Moon className="h-3.5 w-3.5 text-[var(--star)]" strokeWidth={1.5} />
                          ) : item.id.includes('cover') ? (
                            <Sparkles className="h-3.5 w-3.5 text-[var(--star)]" strokeWidth={1.5} />
                          ) : (
                            <Terminal className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
                          )}
                          <span className="text-[14px] text-[var(--text-primary)]">
                            {item.label}
                          </span>
                        </span>
                        <span className="label-mono text-[var(--text-muted)]">{item.en}</span>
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
