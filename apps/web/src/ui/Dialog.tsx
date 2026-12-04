import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { IconButton } from './IconButton';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  maxWidthClass?: string;
  children: ReactNode;
}

export function Dialog({
  open,
  onClose,
  title,
  maxWidthClass = 'max-w-xl',
  children,
}: DialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title ?? '对话框'}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xl ${maxWidthClass}`}
      >
        {title && (
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
            <h2 className="font-serif-display text-[20px] font-semibold">{title}</h2>
            <IconButton aria-label="关闭窗口" size="sm" onClick={onClose}>
              <X className="h-4 w-4" strokeWidth={1.5} />
            </IconButton>
          </div>
        )}
        <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}
