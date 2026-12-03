import { useTranslations } from 'next-intl';
import { formatTimestamp } from '@/components/features/shared/format';
import { cn } from '@/lib/ui/cn';
import { parseLocalTimestamp } from '@/lib/ui/relative-time';
import { useRelativeAge } from './use-relative-age';

interface ScanAgeProps {
  /** Last scan (local naive timestamp as stored by the tool); null, '' or unparseable means never scanned. */
  timestamp: string | null | undefined;
  /** Required, like DataFreshness: a hidden `new Date()` would differ between the server render and hydration. */
  now: Date;
  /** Older than this many hours is shown as stale. */
  staleAfterHours?: number;
  /** Merged last, so a caller can change the text size (inline in a sentence) without a second component. */
  className?: string;
}

const BASE = 'inline-flex items-center gap-2 text-xs whitespace-nowrap';

/** "Lần kiểm tra cuối" in a table: a dot plus the age. Stale adds the word "cũ", so colour is never the only signal. */
export function ScanAge({ timestamp, now, staleAfterHours = 24, className }: ScanAgeProps) {
  const t = useTranslations('common.scanAge');
  const age = useRelativeAge();
  const date = timestamp ? parseLocalTimestamp(timestamp) : null;
  if (!date) {
    return (
      <span className={cn(BASE, 'text-muted-foreground', className)}>
        <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full ring-[1.5px] ring-current ring-inset" />
        {t('never')}
      </span>
    );
  }
  const stale = now.getTime() - date.getTime() > staleAfterHours * 3_600_000;
  return (
    <span className={cn(BASE, stale ? 'text-status-manual' : 'text-foreground', className)} data-stale={stale || undefined}>
      <span aria-hidden="true" className={cn('size-1.5 shrink-0 rounded-full', stale ? 'bg-current' : 'bg-status-pass')} />
      <time dateTime={date.toISOString()} title={formatTimestamp(timestamp)}>
        {stale ? t('stale', { age: age(date, now) }) : age(date, now)}
      </time>
    </span>
  );
}
