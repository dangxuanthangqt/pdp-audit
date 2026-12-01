import { Circle, History } from 'lucide-react';
import { cn } from '@/lib/ui/cn';
import type { ReviewStatus } from '@/lib/checks/model';
import { NOT_REVIEWED_LABEL, REVIEW_META } from '@/lib/ui/review-meta';

// Same pill as StatusBadge size sm (rules-color.md M7): medium weight, 5% inset ring.
const BASE = 'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-foreground/5 ring-inset';

export function ReviewBadge({ status, className }: { status: ReviewStatus | '' | null | undefined; className?: string }) {
  if (!status) {
    return (
      <span className={cn(BASE, 'text-status-skipped bg-status-skipped-bg', className)}>
        <Circle aria-hidden="true" className="size-3.5 shrink-0" />
        {NOT_REVIEWED_LABEL}
      </span>
    );
  }
  const { icon: Icon, label, tone } = REVIEW_META[status];
  return (
    <span className={cn(BASE, tone, className)} data-review={status}>
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {label}
    </span>
  );
}

/** Shown when the automatic result changed after the human review ("status_at_review" differs). */
export function ResultChangedBadge({ className }: { className?: string }) {
  return (
    <span className={cn(BASE, 'max-w-full whitespace-normal text-status-manual bg-status-manual-bg', className)}>
      <History aria-hidden="true" className="size-3.5 shrink-0" />
      Kết quả đã đổi từ lúc review
    </span>
  );
}
