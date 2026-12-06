import { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';
import { CornerFrame } from './art';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS: Array<{
  heading: string;
  items: Array<{ keys: string[]; label: string }>;
}> = [
  {
    heading: '全局导航',
    items: [
      { keys: ['⌘K', 'Ctrl+K'], label: '打开命令面板与全站搜索' },
      { keys: ['?'], label: '打开 / 关闭本快捷键一览' },
      { keys: ['Shift + ↑'], label: '升空进入哲学星空' },
      { keys: ['Shift + ↓'], label: '下潜进入心理学深海' },
      { keys: ['Esc'], label: '关闭当前弹窗、菜单或抽屉' },
    ],
  },
  {
    heading: '2D 知识网络图',
    items: [
      { keys: ['Tab', 'Shift+Tab'], label: '在可见星点节点之间依次切换焦点' },
      { keys: ['Enter'], label: '打开当前聚焦节点的详情卡片' },
      { keys: ['+', '-'], label: '放大 / 缩小星图视距' },
      { keys: ['0'], label: '重置星图视角至默认比例' },
    ],
  },
  {
    heading: '节点卡片与阅读',
    items: [
      { keys: ['L'], label: '在侧边抽屉与整页长文模式间切换' },
      { keys: ['F'], label: '收藏 / 取消收藏当前节点' },
      { keys: ['R'], label: '开始 / 停止语音朗读当前节点' },
      { keys: ['C'], label: '将当前节点送入概念对照' },
    ],
  },
];

/**
 * 桌面快捷键一览弹窗（项目书 §5.5：按 ? 弹出快捷键表）
 */
export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="快捷键一览"
      data-testid="shortcuts-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-sky-obsidian)]/80 px-4 py-8 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[680px]"
      >
        <CornerFrame className="p-7">
          <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
            <div className="flex items-center gap-3">
              <Keyboard className="h-5 w-5 text-[var(--accent-gold)]" strokeWidth={1.5} />
              <div>
                <h2 className="font-serif-display text-[24px] font-bold text-[var(--text-primary)]">
                  键盘快捷键
                </h2>
                <p className="mt-0.5 text-[14px] text-[var(--text-muted)]">
                  桌面端全站支持纯键盘浏览、检索与星图漫游
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭快捷键表"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-subtle)] text-[var(--text-secondary)] transition hover:border-[var(--accent-gold-border)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
            {SHORTCUT_GROUPS.map((group) => (
              <section
                key={group.heading}
                className={group.heading === '全局导航' ? 'md:col-span-2' : ''}
              >
                <h3 className="text-[14px] font-medium text-[var(--accent-gold-light)]">
                  {group.heading}
                </h3>
                <ul className="mt-2.5 divide-y divide-[var(--border-subtle)]">
                  {group.items.map((item) => (
                    <li
                      key={item.label}
                      className="flex items-center justify-between gap-4 py-2.5 text-[14px]"
                    >
                      <span className="text-[var(--text-secondary)]">{item.label}</span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        {item.keys.map((k) => (
                          <kbd
                            key={k}
                            className="num rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-2 py-0.5 text-[14px] text-[var(--accent-gold-light)]"
                          >
                            {k}
                          </kbd>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </CornerFrame>
      </div>
    </div>
  );
}
