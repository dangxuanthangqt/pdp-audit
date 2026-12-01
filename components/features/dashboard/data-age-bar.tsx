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
    <section aria-label="Tuổi dữ liệu" className="dash-enter dash-i-0 flex flex-col gap-3 rounded-card bg-surface p-3 shadow-card sm:flex-row sm:items-start sm:px-4">
      {/* Chips wrap among themselves; the refresh button keeps its own column so it never drops to a line alone (probe R3). */}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
        <DataFreshness label="Catalog" timestamp={status.catalog_refreshed_at} now={now} />
        <DataFreshness label={`Odoo${status.odoo_source ? ` (${status.odoo_source})` : ''}`} timestamp={status.odoo_source_date} staleAfterHours={24 * 14} now={now} />
        <DataFreshness label="Link trang chủ" timestamp={linksRefreshedAt} now={now} />
        <DataFreshness label="Lịch lễ" timestamp={holidaysFetchedAt} staleAfterHours={24 * 7} now={now} />
        {status.catalog_count ? <p className="py-1 text-sm">Catalog: <span className="num">{status.catalog_count}</span> sản phẩm</p> : null}
        {rulesModified ? <p className="py-1 text-sm">Quy tắc đổi lần cuối: <span className="num">{rulesModified.slice(0, 16).replace('T', ' ')}</span></p> : null}
      </div>
      <div className="shrink-0">
        <JobLauncher type="catalog" label="Làm mới catalog" icon="catalog" variant="secondary" disabledReason={jobDisabledReason} />
      </div>
    </section>
  );
}
