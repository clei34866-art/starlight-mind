import { create } from 'zustand';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export interface ToastItem {
  id: number;
  tone: 'success' | 'warning' | 'info';
  message: string;
}

interface ToastState {
  items: ToastItem[];
  push: (message: string, tone?: ToastItem['tone']) => void;
  dismiss: (id: number) => void;
}

let nextToastId = 1;

export const useToastStore = create<ToastState>((set) => ({
  items: [],
  push: (message, tone = 'info') => {
    const id = nextToastId++;
    set((s) => ({ items: [...s.items.slice(-2), { id, tone, message }] }));
    window.setTimeout(() => {
      set((s) => ({ items: s.items.filter((i) => i.id !== id) }));
    }, 3200);
  },
  dismiss: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
}));

export function ToastHost() {
  const items = useToastStore((s) => s.items);
  const dismiss = useToastStore((s) => s.dismiss);

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-6 right-6 z-50 flex flex-col gap-2"
    >
      {items.map((item) => (
        <div
          key={item.id}
          className="pointer-events-auto flex items-center gap-2.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-2.5 text-[14px] text-[var(--text-primary)] shadow-xl"
        >
          {item.tone === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-[var(--status-success)]" strokeWidth={1.5} />
          ) : item.tone === 'warning' ? (
            <AlertTriangle className="h-4 w-4 text-[var(--status-warning)]" strokeWidth={1.5} />
          ) : (
            <Info className="h-4 w-4 text-[var(--accent-sea)]" strokeWidth={1.5} />
          )}
          <span>{item.message}</span>
          <button
            type="button"
            aria-label="关闭提示"
            onClick={() => dismiss(item.id)}
            className="ml-1 cursor-pointer rounded-[4px] p-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>
      ))}
    </div>
  );
}
