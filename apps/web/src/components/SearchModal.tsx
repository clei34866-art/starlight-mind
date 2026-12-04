import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Search, Sparkles, Waves, X } from 'lucide-react';
import type { NodeType, SearchEntry, WorldId } from '@starlight/schema';
import { dataProvider } from '../data/provider';
import { enhanceSearchFilter } from '../utils/pinyinSearch';
import { IconButton, Kbd, Tabs, Tag } from '../ui';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
}

const GROUP_ORDER: Array<{ type: NodeType; label: string }> = [
  { type: 'concept', label: '概念' },
  { type: 'figure', label: '人物' },
  { type: 'book', label: '著作' },
  { type: 'article', label: '文献' },
];

export function SearchModal({ open, onClose }: SearchModalProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [worldFilter, setWorldFilter] = useState<WorldId | 'all'>('all');
  const [allEntries, setAllEntries] = useState<SearchEntry[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(0);
    const id = setTimeout(() => inputRef.current?.focus(), 40);
    let cancelled = false;
    void dataProvider
      .search('', { world: worldFilter === 'all' ? undefined : worldFilter, limit: 200 })
      .then((items) => {
        if (!cancelled) setAllEntries(items);
      });
    return () => {
      clearTimeout(id);
      cancelled = true;
    };
  }, [open, worldFilter]);

  const filtered = useMemo(() => {
    const res = query.trim() ? enhanceSearchFilter(allEntries, query) : allEntries;
    return res.slice(0, 32);
  }, [allEntries, query]);

  // Matched Isms quick links when typing e.g. cz / existentialism
  const matchedIsms = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const seen = new Map<string, { ismId: string; ismTitle: string; world: WorldId }>();
    for (const item of filtered) {
      if (!seen.has(item.ismId)) {
        seen.set(item.ismId, { ismId: item.ismId, ismTitle: item.ismTitle, world: item.world });
      }
    }
    return [...seen.values()].slice(0, 3);
  }, [filtered, query]);

  if (!open) return null;

  const handleSelect = (entry: SearchEntry) => {
    onClose();
    navigate(`/${entry.world}/${entry.ismId}/node/${entry.slug}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-3 pt-14 backdrop-blur-md sm:px-4 sm:pt-20"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="跨世界节点搜索"
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5">
          <Search className="h-4 w-4 text-[var(--accent-sky)]" strokeWidth={1.5} />
          <input
            ref={inputRef}
            data-testid="search-modal-input"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && filtered[activeIndex]) {
                e.preventDefault();
                handleSelect(filtered[activeIndex]);
              }
            }}
            placeholder="搜索中文、英文或拼音首字母（如 cz、xl、angst、萨特）…"
            className="flex-1 bg-transparent text-[15px] text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none"
          />
          <IconButton aria-label="关闭搜索" size="sm" onClick={onClose}>
            <X className="h-4 w-4" strokeWidth={1.5} />
          </IconButton>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-2.5">
          <Tabs
            value={worldFilter}
            onChange={setWorldFilter}
            items={[
              { id: 'all', label: '全部' },
              { id: 'sky', label: '星空·哲学' },
              { id: 'sea', label: '深海·心理学' },
            ]}
          />
          <span className="hidden items-center gap-1.5 text-[13px] text-[var(--text-secondary)] sm:inline-flex">
            <span>共 {filtered.length} 个节点</span>
            <Kbd>Enter</Kbd>
          </span>
        </div>

        <div className="thin-scroll max-h-[60vh] overflow-y-auto p-3 space-y-4">
          {matchedIsms.length > 0 && (
            <div>
              <div className="mb-1.5 px-2 text-[13px] font-medium text-[var(--text-secondary)]">
                主义入口
              </div>
              <div className="flex flex-wrap gap-2 px-2">
                {matchedIsms.map((m) => (
                  <button
                    key={m.ismId}
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate(`/${m.world}/${m.ismId}`);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-hover)] px-3 py-1.5 text-[14px] text-[var(--text-primary)] transition hover:border-[var(--accent-sky-border)]"
                  >
                    {m.world === 'sky' ? (
                      <Sparkles className="h-3.5 w-3.5 text-[var(--accent-sky)]" strokeWidth={1.5} />
                    ) : (
                      <Waves className="h-3.5 w-3.5 text-[var(--accent-sea)]" strokeWidth={1.5} />
                    )}
                    <span>进入 {m.ismTitle}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="py-12 text-center text-[15px] text-[var(--text-secondary)]">
              未找到匹配「{query}」的节点，请换个关键词或拼音首字母试试。
            </div>
          ) : (
            GROUP_ORDER.map(({ type, label }) => {
              const items = filtered.filter((e) => e.type === type);
              if (items.length === 0) return null;
              return (
                <div key={type} className="space-y-1">
                  <div className="px-2 text-[13px] font-medium text-[var(--text-secondary)]">
                    {label}（{items.length}）
                  </div>
                  {items.map((item) => {
                    const globalIdx = filtered.indexOf(item);
                    const focused = globalIdx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`search-result-${item.slug}`}
                        onMouseEnter={() => setActiveIndex(globalIdx)}
                        onClick={() => handleSelect(item)}
                        className={`flex w-full cursor-pointer items-start justify-between gap-3 rounded-[8px] border px-3 py-2.5 text-left transition ${
                          focused
                            ? 'border-[var(--accent-sky-border)] bg-[var(--accent-sky-soft)]'
                            : 'border-transparent hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{
                                backgroundColor:
                                  item.world === 'sky' ? 'var(--accent-sky)' : 'var(--accent-sea)',
                              }}
                            />
                            <span className="text-[15px] font-medium text-[var(--text-primary)]">
                              {item.title}
                            </span>
                            <span className="text-[12px] text-[var(--text-muted)]">{item.enTitle}</span>
                          </div>
                          <p className="mt-1 line-clamp-1 text-[13px] text-[var(--text-secondary)]">
                            {item.definition}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                          {item.hasVideo && (
                            <Tag tone={item.world === 'sky' ? 'sky' : 'sea'}>
                              <Play className="h-3 w-3 fill-current" strokeWidth={1.5} />
                              视频
                            </Tag>
                          )}
                          <Tag tone="neutral">{item.ismTitle}</Tag>
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
