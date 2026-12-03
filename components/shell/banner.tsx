import { AlertTriangle, CheckCircle2, Info, X, XCircle, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { cn } from '@/lib/ui/cn';

export type BannerVariant = 'info' | 'warning' | 'error' | 'success';

// evon components/banner.md: a tinted frame, but only the icon and the title carry the tone; the body stays dark text.
const VARIANTS: Record<BannerVariant, { icon: LucideIcon; frame: string; tone: string; role: 'status' | 'alert' }> = {
  info: { icon: Info, frame: 'border-border bg-surface', tone: 'text-muted-foreground', role: 'status' },
  success: { icon: CheckCircle2, frame: 'border-status-pass/25 bg-status-pass-bg', tone: 'text-status-pass', role: 'status' },
  warning: { icon: AlertTriangle, frame: 'border-status-manual/25 bg-status-manual-bg', tone: 'text-status-manual', role: 'alert' },
  error: { icon: XCircle, frame: 'border-status-fail/25 bg-status-fail-bg', tone: 'text-status-fail', role: 'alert' },
};

export interface BannerProps {
  variant?: BannerVariant;
  /** Short headline, e.g. "lovepop.com đang chặn (429)". */
  title: string;
  children?: ReactNode;
  /** Optional next step (a link or Button). */
  action?: ReactNode;
  onDismiss?: () => void;
}

/** Page-level notice. Icon + text carry the meaning; colour only reinforces it. Action and ✕ share one cluster, centred. */
export function Banner({ variant = 'info', title, children, action, onDismiss }: BannerProps) {
  const t = useTranslations('common.notifications');
  const { icon: Icon, frame, tone, role } = VARIANTS[variant];
  const hasCluster = Boolean(action || onDismiss);
  return (
    <div role={role} className={cn('flex flex-wrap items-start gap-3 rounded-2xl border p-4 text-sm', frame)}>
      <Icon aria-hidden="true" className={cn('mt-0.5 size-5 shrink-0', tone)} />
      <div className="min-w-0 flex-1">
        <p className={cn('font-medium', tone)}>{title}</p>
        {children ? <div className="mt-0.5 text-pretty wrap-anywhere text-foreground/80">{children}</div> : null}
      </div>
      {hasCluster ? (
        <div className="flex shrink-0 items-center gap-1 self-center">
          {action}
          {onDismiss ? (
            <button
              type="button"
              aria-label={t('dismiss')}
              onClick={onDismiss}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground md:size-10"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
