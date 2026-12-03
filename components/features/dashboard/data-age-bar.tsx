import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { JobLauncher } from '@/components/features/shared/job-launcher';
import { DataFreshness } from '@/components/status/data-freshness';
import type { Dashboard } from '@/lib/views/types';

interface DataAgeBarProps {
  status: Dashboard['status'];
  linksRefreshedAt: string | null;
  holidaysFetchedAt: string | null;
  now: Date;
  jobDisabledReason?: string;
}

/** How old each data source is (catalog, Odoo export, home-page links, holiday calendar), with the catalog refresh next to it. */
export function DataAgeBar({ status, linksRefreshedAt, holidaysFetchedAt, now, jobDisabledReason }: DataAgeBarProps) {
  const t = useTranslations('dashboard.dataAge');
  const rulesModified = status.rules.map((r) => r.modified).sort().at(-1);
  const num = (chunks: ReactNode) => <span className="num">{chunks}</span>;
  return (
    <section aria-label={t('region')} className="dash-enter dash-i-0 flex flex-col gap-3 rounded-card bg-surface p-3 shadow-card sm:flex-row sm:items-start sm:px-4">
      {/* Chips wrap among themselves; the refresh button keeps its own column so it never drops to a line alone (probe R3). */}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
        <DataFreshness label={t('catalog')} timestamp={status.catalog_refreshed_at} now={now} />
        <DataFreshness label={status.odoo_source ? t('odooWithSource', { source: status.odoo_source }) : t('odoo')} timestamp={status.odoo_source_date} staleAfterHours={24 * 14} now={now} fix={{ href: '/sources#odoo-upload', label: t('fixOdoo') }} />
        <DataFreshness label={t('homeLinks')} timestamp={linksRefreshedAt} now={now} />
        <DataFreshness label={t('holidays')} timestamp={holidaysFetchedAt} staleAfterHours={24 * 7} now={now} fix={{ href: '/sources#job-actions', label: t('fixHolidays') }} />
        {status.catalog_count ? (
          // Opens the list of those products; a bordered button, because a plain underlined count read as ordinary text.
          <Link href="/sources/catalog" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            <span>{t.rich('catalogCount', { n: status.catalog_count, count: String(status.catalog_count), num })}</span>
          </Link>
        ) : null}
        {rulesModified ? <p className="py-1 text-sm">{t.rich('rulesModified', { at: rulesModified.slice(0, 16).replace('T', ' '), num })}</p> : null}
      </div>
      <div className="shrink-0 sm:max-w-64">
        <JobLauncher type="catalog" label={t('refreshCatalog')} hint={t('refreshHint')} icon="catalog" variant="emphasis" disabledReason={jobDisabledReason} />
      </div>
    </section>
  );
}
