import { MinusCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/ui/cn';
import { isCheckStatus, STATUS_META, type CheckStatus } from '@/lib/ui/status-meta';

interface StatusBadgeProps {
  status: CheckStatus | (string & {});
  size?: 'sm' | 'md';
  className?: string;
}

// evon:ui-ux badge (rules-color.md M7): pastel pill, medium weight, a 5% inset ring so the pale fill never melts into a
// mint row or page. Icon 14px in the table size.
const SIZE = { sm: 'px-2 py-0.5 text-xs [&_svg]:size-3.5', md: 'px-2.5 py-1 text-sm [&_svg]:size-4' } as const;

/**
 * Result status: icon + label + token colour (colour is never the only signal). Unknown values from
 * external data render neutrally with their raw text instead of being coerced to a real status.
 */
export function StatusBadge({ status, size = 'md', className }: StatusBadgeProps) {
  const t = useTranslations('common.status');
  const base = cn('inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap ring-1 ring-foreground/5 ring-inset', SIZE[size], className);
  if (!isCheckStatus(status)) {
    // A raw value from external data can be long: let it wrap inside its column instead of widening the page.
    return (
      <span className={cn(base, 'max-w-full whitespace-normal [overflow-wrap:anywhere]', STATUS_META.SKIPPED.tone)} data-status="UNKNOWN">
        <MinusCircle aria-hidden="true" className="shrink-0" />
        {String(status)}
      </span>
    );
  }
  const { icon: Icon, tone } = STATUS_META[status];
  return (
    <span className={cn(base, tone)} data-status={status}>
      <Icon aria-hidden="true" className="shrink-0" />
      {t(status)}
    </span>
  );
}
