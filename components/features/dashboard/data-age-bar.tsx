import { Database } from 'lucide-react';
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
  const rulesModified = status.rules.map((r) => r.modified).sort().at(-1);
  return (
    <section aria-label="Tuổi dữ liệu" className="flex flex-wrap items-start gap-x-4 gap-y-2 rounded-card border border-border bg-card p-3">
      <DataFreshness label="Catalog" timestamp={status.catalog_refreshed_at} now={now} />
      <DataFreshness label={`Odoo${status.odoo_source ? ` (${status.odoo_source})` : ''}`} timestamp={status.odoo_source_date} staleAfterHours={24 * 14} now={now} />
      <DataFreshness label="Link trang chủ" timestamp={linksRefreshedAt} now={now} />
      <DataFreshness label="Lịch lễ" timestamp={holidaysFetchedAt} staleAfterHours={24 * 7} now={now} />
      {status.catalog_count ? <p className="py-1 text-sm">Catalog: <span className="num">{status.catalog_count}</span> sản phẩm</p> : null}
      {rulesModified ? <p className="py-1 text-sm">File luật sửa lần cuối: <span className="num">{rulesModified.slice(0, 16).replace('T', ' ')}</span></p> : null}
      <div className="ml-auto">
        <JobLauncher type="catalog" label="Làm mới catalog" icon={Database} variant="secondary" disabledReason={jobDisabledReason} />
      </div>
    </section>
  );
}
