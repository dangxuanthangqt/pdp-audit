import { CheckCircle2, Clock, Loader2, XCircle, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/ui/cn';
import type { JobItem } from './load-sources';

const VIEW: Record<JobItem['status'], { label: string; icon: LucideIcon; tone: string }> = {
  queued: { label: 'Đang chờ', icon: Clock, tone: 'text-status-pending bg-status-pending-bg' },
  running: { label: 'Đang chạy', icon: Loader2, tone: 'text-status-noref bg-status-noref-bg' },
  done: { label: 'Hoàn tất', icon: CheckCircle2, tone: 'text-status-pass bg-status-pass-bg' },
  failed: { label: 'Thất bại', icon: XCircle, tone: 'text-status-fail bg-status-fail-bg' },
};

export function JobStatusBadge({ status }: { status: JobItem['status'] }) {
  const { label, icon: Icon, tone } = VIEW[status];
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-button px-2 py-0.5 text-xs font-semibold whitespace-nowrap', tone)}>
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {label}
    </span>
  );
}
