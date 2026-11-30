import { AlertTriangle, CheckCircle2, Info, X, XCircle, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/ui/cn';

export type BannerVariant = 'info' | 'warning' | 'error' | 'success';

const VARIANTS: Record<BannerVariant, { icon: LucideIcon; tone: string; role: 'status' | 'alert' }> = {
  info: { icon: Info, tone: 'text-status-noref bg-status-noref-bg', role: 'status' },
  success: { icon: CheckCircle2, tone: 'text-status-pass bg-status-pass-bg', role: 'status' },
  warning: { icon: AlertTriangle, tone: 'text-status-manual bg-status-manual-bg', role: 'alert' },
  error: { icon: XCircle, tone: 'text-status-fail bg-status-fail-bg', role: 'alert' },
};

interface BannerProps {
  variant?: BannerVariant;
  /** Short headline, e.g. "lovepop.com đang chặn (429)". */
  title: string;
  children?: ReactNode;
  /** Optional next step (a link or Button). */
  action?: ReactNode;
  onDismiss?: () => void;
}

/** Page-level notice. Icon + text carry the meaning; colour only reinforces it. */
export function Banner({ variant = 'info', title, children, action, onDismiss }: BannerProps) {
  const { icon: Icon, tone, role } = VARIANTS[variant];
  return (
    <div role={role} className={cn('flex flex-wrap items-start gap-3 rounded-card border border-border-strong px-4 py-3 text-sm', tone)}>
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        {children ? <div className="wrap-anywhere">{children}</div> : null}
      </div>
      {action}
      {onDismiss ? (
        <button type="button" aria-label="Đóng thông báo" onClick={onDismiss} className="inline-flex size-11 shrink-0 items-center justify-center rounded-button hover:bg-card/50">
          <X aria-hidden="true" className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
