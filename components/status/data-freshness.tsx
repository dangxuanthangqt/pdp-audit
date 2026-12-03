import { ArrowRight, Clock, HelpCircle } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/ui/cn';
import { parseLocalTimestamp } from '@/lib/ui/relative-time';
import { useRelativeAge } from './use-relative-age';

interface DataFreshnessProps {
  /** What the timestamp describes, e.g. "Catalog", "Odoo export". */
  label: string;
  /** ISO timestamp (local, as stored by the tool) or null when the source was never loaded. */
  timestamp: string | null;
  /** Older than this many hours is shown as stale. */
  staleAfterHours?: number;
  /** Required: a default `new Date()` would differ between the server render and hydration. Pass the request time. */
  now: Date;
  /** Where to go to bring this source up to date: shown next to the pill only when the data is stale or missing. */
  fix?: { href: string; label: string };
}

// Stale / missing are status pills (rules-color.md M7); a fresh source is plain text, nothing to flag.
const PILL = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium ring-1 ring-foreground/5 ring-inset';

/** Age of a data source. Stale or missing data is flagged with an icon and words, not colour alone. */
export function DataFreshness({ label, timestamp, staleAfterHours = 24, now, fix }: DataFreshnessProps) {
  const t = useTranslations('common.freshness');
  const age = useRelativeAge();
  const date = timestamp ? parseLocalTimestamp(timestamp) : null;
  const stale = date !== null && now.getTime() - date.getTime() > staleAfterHours * 3_600_000;
  const pill = !date ? (
    <span className={cn(PILL, 'text-status-noref bg-status-noref-bg')}>
      <HelpCircle aria-hidden="true" className="size-3.5 shrink-0" />
      {t('missing', { label })}
    </span>
  ) : (
    <span className={cn(stale ? cn(PILL, 'text-status-manual bg-status-manual-bg') : 'inline-flex items-center gap-1.5 py-1 text-sm text-foreground')}>
      <Clock aria-hidden="true" className="size-3.5 shrink-0" />
      {t.rich(stale ? 'stale' : 'fresh', { label, age: age(date, now), time: (chunks) => <time dateTime={date.toISOString()}>{chunks}</time> })}
    </span>
  );
  if (!fix || (date && !stale)) return pill;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {pill}
      <Link href={fix.href} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
        {fix.label}
        <ArrowRight aria-hidden="true" />
      </Link>
    </span>
  );
}
