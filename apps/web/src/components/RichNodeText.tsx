import { useMemo, useState } from 'react';
import type { KnowledgeNode } from '@starlight/schema';

interface RichNodeTextProps {
  text: string;
  currentNodeId: string;
  siblingNodes: KnowledgeNode[];
  onNavigateNode: (node: KnowledgeNode) => void;
}

const TYPE_LABEL: Record<KnowledgeNode['type'], string> = {
  concept: '核心概念',
  figure: '代表人物',
  book: '经典著作',
  article: '学术文献',
};

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 项目书 §5.4：「正文中的术语与节点链接，悬停弹出小卡片」
 * 自动识别正文中出现的同主义节点名称（忽略自身与过短词），提供悬停/聚焦预览卡与一键跳转。
 */
export function RichNodeText({
  text,
  currentNodeId,
  siblingNodes,
  onNavigateNode,
}: RichNodeTextProps) {
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const { segments, nodeByTerm } = useMemo(() => {
    const map = new Map<string, KnowledgeNode>();
    const terms: string[] = [];

    for (const n of siblingNodes) {
      if (n.id === currentNodeId) continue;
      // Strip parenthetical English or book guillemets for natural text matching
      const rawTitle = n.title.trim();
      const shortCn = rawTitle
        .replace(/[（(][^）)]*[）)]/g, '')
        .replace(/[《》]/g, '')
        .trim();

      const candidates = [rawTitle, shortCn].filter((t) => t.length >= 2);
      for (const term of candidates) {
        if (!map.has(term)) {
          map.set(term, n);
          terms.push(term);
        }
      }
    }

    if (terms.length === 0) {
      return { segments: [{ text, node: null as KnowledgeNode | null }], nodeByTerm: map };
    }

    // Longest match first so compound terms match before shorter prefixes
    terms.sort((a, b) => b.length - a.length);
    const pattern = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'g');
    const parts = text.split(pattern);

    const out: Array<{ text: string; node: KnowledgeNode | null }> = [];
    const seenNodeIds = new Set<string>();
    for (const part of parts) {
      if (!part) continue;
      const matched = map.get(part) ?? null;
      // Link each referenced term on first mention to keep reading calm & clean
      if (matched && !seenNodeIds.has(matched.id)) {
        seenNodeIds.add(matched.id);
        out.push({ text: part, node: matched });
      } else {
        out.push({ text: part, node: null });
      }
    }

    return { segments: out, nodeByTerm: map };
  }, [text, currentNodeId, siblingNodes]);

  if (nodeByTerm.size === 0) {
    return <>{text}</>;
  }

  return (
    <>
      {segments.map((seg, idx) => {
        if (!seg.node) {
          return <span key={idx}>{seg.text}</span>;
        }
        const target = seg.node;
        const popKey = `${idx}-${target.id}`;
        const open = activeKey === popKey;

        return (
          <span
            key={popKey}
            className="relative inline-block"
            onMouseEnter={() => setActiveKey(popKey)}
            onMouseLeave={() => setActiveKey((prev) => (prev === popKey ? null : prev))}
          >
            <button
              type="button"
              data-testid={`inline-term-link-${target.slug}`}
              onFocus={() => setActiveKey(popKey)}
              onBlur={() => setActiveKey((prev) => (prev === popKey ? null : prev))}
              onClick={() => onNavigateNode(target)}
              className="cursor-pointer border-b border-dotted border-[var(--accent-gold)] text-[var(--accent-gold-light)] transition hover:border-solid hover:text-[var(--gold-bright)]"
            >
              {seg.text}
            </button>

            {open && (
              <span
                role="tooltip"
                data-testid={`inline-term-popover-${target.slug}`}
                className="folio-card pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 block w-72 -translate-x-1/2 rounded-[var(--radius-card)] p-3.5 text-left shadow-2xl"
              >
                <span className="block text-[14px] text-[var(--accent-gold-light)]">
                  {TYPE_LABEL[target.type]}
                </span>
                <span className="font-serif-display mt-0.5 block text-[17px] font-bold text-[var(--text-primary)]">
                  {target.title}
                </span>
                <span className="mt-1.5 line-clamp-3 block text-[14px] leading-[1.6] text-[var(--text-secondary)]">
                  {target.definition}
                </span>
                <span className="mt-2 block text-[14px] text-[var(--accent-gold-light)]">
                  点击前往该节点 →
                </span>
              </span>
            )}
          </span>
        );
      })}
    </>
  );
}
