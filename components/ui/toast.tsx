'use client';

import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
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
  /** Set EXIT_MS before an auto-dismiss so the toast slides back out (overlay.md); a click on ✕ removes it at once. */
  leaving?: boolean;
}

/** Success / info toasts go away by themselves; errors stay until dismissed (WCAG 2.2.1 Timing Adjustable: errors need reading time). */
const AUTO_DISMISS_MS = 5000;
/** Slide-out time, taken inside AUTO_DISMISS_MS so the toast is still gone at 5 s. */
const EXIT_MS = 200;
/** Never stack more than this many toasts. */
const MAX_TOASTS = 5;
/** Marks the live region so a modal can tell a click on a toast from a click outside the modal. */
const REGION_ATTRIBUTE = 'data-toast-region';

/**
 * Pass as `onInteractOutside` of a modal Content. The toast region lives outside the modal, so Radix would read a click or
 * focus on a toast (its close button) as "outside" and dismiss the modal; this keeps the modal open for those events only.
 */
export function keepModalOpenForToasts(event: { target: EventTarget | null; preventDefault: () => void }): void {
  if (event.target instanceof Element && event.target.closest(`[${REGION_ATTRIBUTE}]`)) event.preventDefault();
}

/** Over the cap, the oldest non-error toast goes first so an unread error survives; errors are dropped (oldest first) only when all are errors. */
function capToasts(items: ToastItem[]): ToastItem[] {
  const next = [...items];
  while (next.length > MAX_TOASTS) {
    const victim = next.findIndex((t) => t.variant !== 'error');
    next.splice(victim === -1 ? 0 : victim, 1);
  }
  return next;
}

// evon overlay.md "Toast": white popover frame, only the icon carries the meaning colour.
const VARIANTS: Record<ToastVariant, { icon: typeof Info; tone: string }> = {
  success: { icon: CheckCircle2, tone: 'text-status-pass' },
  error: { icon: XCircle, tone: 'text-status-fail' },
  info: { icon: Info, tone: 'text-muted-foreground' },
};

// Enter from the nearest screen edge by the toast's own height (top under sm, bottom from sm); keyframes in app/globals.css.
const ENTER = 'animate-[toast-in-top_300ms_ease-out] sm:animate-[toast-in-bottom_300ms_ease-out]';
const LEAVE = 'animate-[toast-out-top_200ms_ease-in_forwards] sm:animate-[toast-out-bottom_200ms_ease-in_forwards]';

const ToastContext = createContext<((input: ToastInput) => void) | null>(null);

/** Show feedback for an action. Toasts never take focus; they are announced politely. Errors persist until dismissed. */
export function useToast(): { toast: (input: ToastInput) => void } {
  const push = useContext(ToastContext);
  if (!push) throw new Error('useToast must be used inside <ToastProvider>');
  return useMemo(() => ({ toast: push }), [push]);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const tn = useTranslations('common.notifications');
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>[]>());

  const dismiss = useCallback((id: number) => {
    timers.current.get(id)?.forEach(clearTimeout);
    timers.current.delete(id);
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (input: ToastInput) => {
      const id = nextId.current++;
      const variant = input.variant ?? 'info';
      setItems((prev) => capToasts([...prev, { ...input, id, variant }]));
      if (variant !== 'error') {
        const markLeaving = () => setItems((prev) => prev.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
        timers.current.set(id, [setTimeout(markLeaving, AUTO_DISMISS_MS - EXIT_MS), setTimeout(() => dismiss(id), AUTO_DISMISS_MS)]);
      }
    },
    [dismiss],
  );

  useEffect(() => {
    const active = timers.current;
    return () => active.forEach((list) => list.forEach(clearTimeout));
  }, []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      {/* z-[60]: above Drawer / ImageLightbox / their scrim (z-40..50), so an error raised from inside an overlay is visible. aria-live regions are not aria-hidden by Radix modals. */}
      {/* Under sm the stack sits top-centre (the bottom belongs to a form's main button), newest nearest the edge, below the
          3.5 rem top bar so a persistent error toast never covers the menu toggle or a Drawer's close button. */}
      <div
        role="region"
        aria-label={tn('region')}
        {...{ [REGION_ATTRIBUTE]: '' }}
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 top-[4.5rem] z-[60] flex flex-col-reverse items-center gap-2 sm:inset-x-auto sm:top-auto sm:right-4 sm:bottom-4 sm:flex-col sm:items-end"
      >
        {items.map((t) => {
          const { icon: Icon, tone } = VARIANTS[t.variant];
          return (
            <div
              key={t.id}
              className={cn(
                // Under sm: every toast is the full width of the stack (equal widths) and only the two newest show, so the stack
                // never covers the page it reports on; older ones stay mounted and come back as the newer ones leave.
                'pointer-events-auto flex w-full items-center gap-3 rounded-2xl border border-border bg-surface-overlay py-3 pr-3 pl-4 shadow-popover',
                'max-sm:not-[:nth-last-child(-n+2)]:hidden sm:w-auto sm:max-w-md sm:min-w-72',
                t.leaving ? LEAVE : ENTER,
              )}
            >
              <Icon aria-hidden="true" className={cn('size-5 shrink-0', tone)} />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-medium text-pretty text-foreground">{t.title}</p>
                {t.description ? <p className="text-pretty wrap-anywhere text-muted-foreground">{t.description}</p> : null}
              </div>
              <button
                type="button"
                aria-label={tn('dismiss')}
                onClick={() => dismiss(t.id)}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-item-hover hover:text-foreground md:size-8"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
