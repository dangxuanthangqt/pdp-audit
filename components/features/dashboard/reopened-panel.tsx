import { History } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Panel } from '@/components/features/shared/panel';
import { formatDay } from '@/components/features/shared/format';
import { formatInteger } from '@/i18n/format-integer';
import type { Dashboard } from '@/lib/views/types';

/** Products marked Done whose page changed afterwards: they are open again and show what changed. */
export function ReopenedPanel({ items }: { items: Dashboard['reopened'] }) {
  const t = useTranslations('dashboard.reopened');
  if (!items.length) return null;
  return (
    <Panel title={t('title')} hint={t('count', { n: items.length, shown: formatInteger(items.length) })} id="reopened" className="dash-enter dash-i-6">
      {/* Tone in the icon tile only (Mint sương): an orange fill on every row made this list the loudest block of the page. */}
      <ul className="flex flex-col divide-y divide-border">
        {items.map((r) => (
          <li key={r.key} className="flex items-start gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-status-manual-bg text-status-manual">
              <History aria-hidden="true" className="size-4" />
            </span>
            <span className="min-w-0 self-center text-pretty">
              {r.handle ? <Link href={`/products/${encodeURIComponent(r.handle)}`} className="font-medium underline underline-offset-2">{r.title ?? r.key}</Link> : (r.title ?? r.key)}
              {' · '}
              <span>{t('reopenedOn', { day: formatDay(r.reopened_at) })}</span>
              <span lang="en" className="text-muted-foreground">{r.reopen_diff.join('; ')}</span>
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
