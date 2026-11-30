import { MinusCircle } from 'lucide-react';
import { cn } from '@/lib/ui/cn';
import { isCheckStatus, STATUS_META, type CheckStatus } from '@/lib/ui/status-meta';

interface StatusBadgeProps {
  status: CheckStatus | (string & {});
  size?: 'sm' | 'md';
  className?: string;
}

const SIZE = { sm: 'px-2 py-0.5 text-xs', md: 'px-2.5 py-1 text-sm' } as const;

/**
 * Result status: icon + label + token colour (colour is never the only signal). Unknown values from
 * external data render neutrally with their raw text instead of being coerced to a real status.
 */
export function StatusBadge({ status, size = 'md', className }: StatusBadgeProps) {
  const base = cn('inline-flex items-center gap-1.5 rounded-button font-semibold whitespace-nowrap', SIZE[size], className);
  if (!isCheckStatus(status)) {
    return (
      <span className={cn(base, STATUS_META.SKIPPED.tone)} data-status="UNKNOWN">
        <MinusCircle aria-hidden="true" className="size-4 shrink-0" />
        {String(status)}
      </span>
    );
  }
  const { icon: Icon, label, tone } = STATUS_META[status];
  return (
    <span className={cn(base, tone)} data-status={status}>
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      {label}
    </span>
  );
}
