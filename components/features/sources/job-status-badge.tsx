import { Ban, CheckCircle2, Clock, Loader2, XCircle, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { isCancelledJob } from '@/lib/jobs/cancellable';
import { cn } from '@/lib/ui/cn';
import type { JobItem } from './load-sources';

// Same tones as JobProgress: running is neutral like queued (nobody has to act yet, M7); green = done, red = failed, grey = cancelled
// (a failed job whose error is 'cancelled': the user's own choice, not a fault). The label is `sources.jobStatus.<status>`.
const VIEW: Record<JobItem['status'] | 'cancelled', { icon: LucideIcon; tone: string }> = {
  queued: { icon: Clock, tone: 'text-status-pending bg-status-pending-bg' },
  running: { icon: Loader2, tone: 'text-status-pending bg-status-pending-bg' },
  done: { icon: CheckCircle2, tone: 'text-status-pass bg-status-pass-bg' },
  failed: { icon: XCircle, tone: 'text-status-fail bg-status-fail-bg' },
  cancelled: { icon: Ban, tone: 'text-muted-foreground bg-muted' },
};

/** Job status pill of the history table, the approved badge look (M7): pastel fill, medium weight, faint inset ring. */
export function JobStatusBadge({ status, error = null }: { status: JobItem['status']; error?: string | null }) {
  const t = useTranslations('sources.jobStatus');
  const shown = isCancelledJob({ status, error }) ? 'cancelled' : status;
  const { icon: Icon, tone } = VIEW[shown];
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-foreground/5 ring-inset', tone)}>
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {t(shown)}
    </span>
  );
}
