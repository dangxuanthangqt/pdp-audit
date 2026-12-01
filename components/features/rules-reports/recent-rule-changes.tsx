import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { formatTimestamp } from '@/components/features/shared/format';
import type { RecentUnitChange } from '@/lib/views/rule-history-read-model';
import { useChangeSourceLabel } from './use-change-source-label';

/** The latest changes of one rule unit (newest first, at most 5) and the history page filtered on it. */
export function RecentRuleChanges({ changes, historyHref, linkLabel }: { changes: readonly RecentUnitChange[]; historyHref: string; linkLabel: string }) {
  const t = useTranslations('rules.recent');
  const sourceLabel = useChangeSourceLabel();
  return (
    <div className="flex flex-col gap-1 text-sm">
      <h3 className="text-sm font-medium text-heading">{t('heading')}</h3>
      {changes.length ? (
        <ul className="flex flex-col gap-0.5">
          {changes.map((c) => (
            <li key={c.id} className="text-pretty">
              <span className="num whitespace-nowrap">{formatTimestamp(c.at)}</span> · {sourceLabel(c.source)} ·{' '}
              {c.path ? <code lang="en" className="text-xs wrap-anywhere">{c.path}</code> : <span className="text-muted-foreground">{t('wholeUnit')}</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">{t('none')}</p>
      )}
      <Link href={historyHref} className="inline-flex min-h-6 w-fit items-center gap-1 font-medium underline underline-offset-4">
        {linkLabel}
        <ArrowRight aria-hidden="true" className="size-3.5" />
      </Link>
    </div>
  );
}
