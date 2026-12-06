import type { NodeType } from '@starlight/schema';

export type NodeIconKind = NodeType | 'event';

interface NodeTypeIconProps {
  type: NodeIconKind;
  className?: string;
}

/**
 * Art-Pack 风格 24×24 铜版细线节点类型图标（1.5px 描边、圆角端点 — 项目书 §7 G 组）
 */
export function ConceptIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="12" r="8.5" opacity="0.55" />
      <path d="M12 4.5 L13.8 10.2 L19.5 12 L13.8 13.8 L12 19.5 L10.2 13.8 L4.5 12 L10.2 10.2 Z" />
    </svg>
  );
}

export function FigureIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="4.5" y="3" width="15" height="18" rx="1.5" opacity="0.55" />
      <circle cx="12" cy="9.2" r="2.7" />
      <path d="M7.5 18.2 C8.1 15 9.8 13.6 12 13.6 C14.2 13.6 15.9 15 16.5 18.2" />
    </svg>
  );
}

export function BookIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 5.5 C9.8 4.2 6.8 4 4.5 4.8 V18.5 C6.8 17.7 9.8 17.9 12 19.2 C14.2 17.9 17.2 17.7 19.5 18.5 V4.8 C17.2 4 14.2 4.2 12 5.5 Z" />
      <path d="M12 5.5 V19.2" />
      <path d="M7 8.5 H9.5 M7 11.5 H9.5" opacity="0.65" />
    </svg>
  );
}

export function EventIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M4 12 H20" opacity="0.6" />
      <path d="M7 9 V15 M17 9 V15" opacity="0.65" />
      <path d="M12 6.5 L15.5 12 L12 17.5 L8.5 12 Z" />
    </svg>
  );
}

export function NodeTypeIcon({ type, className = 'h-4 w-4' }: NodeTypeIconProps) {
  if (type === 'concept') return <ConceptIcon className={className} />;
  if (type === 'figure') return <FigureIcon className={className} />;
  if (type === 'book') return <BookIcon className={className} />;
  return <EventIcon className={className} />;
}
