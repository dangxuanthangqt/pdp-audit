import { CheckCircle2, Clock, Loader2, XCircle, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/ui/cn';
import type { JobItem } from './load-sources';

// Same tones as JobProgress: running is neutral like queued (nobody has to act yet, M7); green = done, red = failed.
// The label is `sources.jobStatus.<status>`.
const VIEW: Record<JobItem['status'], { icon: LucideIcon; tone: string }> = {
  queued: { icon: Clock, tone: 'text-status-pending bg-status-pending-bg' },
  running: { icon: Loader2, tone: 'text-status-pending bg-status-pending-bg' },
  done: { icon: CheckCircle2, tone: 'text-status-pass bg-status-pass-bg' },
  failed: { icon: XCircle, tone: 'text-status-fail bg-status-fail-bg' },
};

/** Job status pill of the history table, the approved badge look (M7): pastel fill, medium weight, faint inset ring. */
export function JobStatusBadge({ status }: { status: JobItem['status'] }) {
  const t = useTranslations('sources.jobStatus');
  const { icon: Icon, tone } = VIEW[status];
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-foreground/5 ring-inset', tone)}>
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {t(status)}
    </span>
  );
}
