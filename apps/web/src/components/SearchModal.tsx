import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Sparkles, Waves, Play, X } from 'lucide-react';
import type { SearchEntry, WorldId } from '@starlight/schema';
import { dataProvider } from '../data/provider';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
}

const TYPE_LABEL: Record<SearchEntry['type'], string> = {
  concept: '○ 概念',
  figure: '□ 人物',
  book: '◇ 著作',
  article: '▤ 文献',
};

export function SearchModal({ open, onClose }: SearchModalProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [worldFilter, setWorldFilter] = useState<WorldId | 'all'>('all');
  const [results, setResults] = useState<SearchEntry[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(0);
    const id = setTimeout(() => inputRef.current?.focus(), 30);
    return () => clearTimeout(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void dataProvider
      .search(query, {
        world: worldFilter === 'all' ? undefined : worldFilter,
        limit: 20,
      })
      .then((items) => {
        if (!cancelled) {
          setResults(items);
          setActiveIndex(0);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, query, worldFilter]);

  if (!open) return null;

  const handleSelect = (entry: SearchEntry) => {
    onClose();
    navigate(`/${entry.world}/${entry.ismId}/node/${entry.slug}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/72 px-4 pt-20 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="跨世界节点搜索"
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/14 bg-[#0a0f1d]/95 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3.5">
          <Search className="h-4.5 w-4.5 text-[#e4b363]" />
          <input
            ref={inputRef}
            data-testid="search-modal-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => Math.min(results.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && results[activeIndex]) {
                e.preventDefault();
                handleSelect(results[activeIndex]);
              }
            }}
            placeholder="跨主义搜索概念、人物、著作或关键字（如：自由、焦虑、萨特）…"
            className="flex-1 bg-transparent text-[14px] text-[#f5f2eb] placeholder-[#7c89a0] outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 bg-white/5 p-1 text-[#b9c3d4] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-white/8 px-4 py-2 text-[12px]">
          <div className="flex items-center gap-1.5">
            {(['all', 'sky', 'sea'] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWorldFilter(w)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 transition ${
                  worldFilter === w
                    ? 'border border-[#e4b363]/40 bg-[#e4b363]/15 text-[#f6dfb2]'
                    : 'text-[#7c89a0] hover:text-[#b9c3d4]'
                }`}
              >
                {w === 'sky' && <Sparkles className="h-3 w-3" />}
                {w === 'sea' && <Waves className="h-3 w-3" />}
                <span>{w === 'all' ? '全部世界' : w === 'sky' ? '星空·哲学' : '深海·心理学'}</span>
              </button>
            ))}
          </div>
          <span className="text-[#7c89a0]">共 {results.length} 条结果 · Enter 跳转</span>
        </div>

        <div className="thin-scroll max-h-[380px] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="py-12 text-center text-[13px] text-[#7c89a0]">
              未找到匹配「{query}」的已开放节点；深海心理学等主义将在后续批次接入。
            </div>
          ) : (
            results.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                data-testid={`search-result-${item.slug}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => handleSelect(item)}
                className={`flex w-full cursor-pointer items-start justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition ${
                  idx === activeIndex
                    ? 'border border-[#e4b363]/35 bg-[#e4b363]/12'
                    : 'border border-transparent hover:bg-white/5'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[#f5f2eb]">{item.title}</span>
                    <span className="text-[11px] text-[#7c89a0]">{item.enTitle}</span>
                  </div>
                  <p className="mt-1 line-clamp-1 text-[12px] text-[#b9c3d4]">{item.definition}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5 pt-0.5 text-[11px]">
                  {item.hasVideo && (
                    <span className="inline-flex items-center gap-0.5 rounded-full border border-[#e4b363]/35 bg-[#e4b363]/10 px-1.5 py-0.5 text-[#e4b363]">
                      <Play className="h-2.5 w-2.5 fill-current" />
                      视频
                    </span>
                  )}
                  <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[#b9c3d4]">
                    {item.ismTitle}
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[#7c89a0]">
                    {TYPE_LABEL[item.type]}
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
