'use client';

import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/ui/cn';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastInput {
  title: string;
  description?: string;
  variant?: ToastVariant;
}

interface ToastItem extends ToastInput {
  id: number;
  variant: ToastVariant;
}

/** Success / info toasts go away by themselves; errors stay until dismissed (WCAG 2.2.1 Timing Adjustable: errors need reading time). */
const AUTO_DISMISS_MS = 5000;
/** Never stack more than this many toasts: the oldest goes first. */
const MAX_TOASTS = 5;

const VARIANTS: Record<ToastVariant, { icon: typeof Info; tone: string }> = {
  success: { icon: CheckCircle2, tone: 'text-status-pass bg-status-pass-bg' },
  error: { icon: XCircle, tone: 'text-status-fail bg-status-fail-bg' },
  info: { icon: Info, tone: 'text-status-noref bg-status-noref-bg' },
};

const ToastContext = createContext<((input: ToastInput) => void) | null>(null);

/** Show feedback for an action. Toasts never take focus; they are announced politely. Errors persist until dismissed. */
export function useToast(): { toast: (input: ToastInput) => void } {
  const push = useContext(ToastContext);
  if (!push) throw new Error('useToast must be used inside <ToastProvider>');
  return useMemo(() => ({ toast: push }), [push]);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (input: ToastInput) => {
      const id = nextId.current++;
      const variant = input.variant ?? 'info';
      setItems((prev) => [...prev, { ...input, id, variant }].slice(-MAX_TOASTS));
      if (variant !== 'error') timers.current.set(id, setTimeout(() => dismiss(id), AUTO_DISMISS_MS));
    },
    [dismiss],
  );

  useEffect(() => {
    const active = timers.current;
    return () => active.forEach((t) => clearTimeout(t));
  }, []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      {/* z-[60]: above Drawer / ImageLightbox / their scrim (z-40..50), so an error raised from inside an overlay is visible. aria-live regions are not aria-hidden by Radix modals. */}
      <div role="region" aria-label="Thông báo" aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
        {items.map((t) => {
          const { icon: Icon, tone } = VARIANTS[t.variant];
          return (
            <div key={t.id} className={cn('pointer-events-auto flex items-start gap-3 rounded-card border border-border-strong p-3 shadow-sm', tone)}>
              <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold">{t.title}</p>
                {t.description ? <p className="wrap-anywhere">{t.description}</p> : null}
              </div>
              <button type="button" aria-label="Đóng thông báo" onClick={() => dismiss(t.id)} className="inline-flex size-9 shrink-0 items-center justify-center rounded-button hover:bg-card/50">
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
