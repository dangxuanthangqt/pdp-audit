import Link from 'next/link';
import { LINK_CHIP, LINK_CHIP_NAME } from '@/components/ui/link-chip-classes';
import { ChevronRight } from 'lucide-react';
import { Banner } from '@/components/shell/banner';
import { formatDay, percent } from '@/components/features/shared/format';
import { JobLauncher } from '@/components/features/shared/job-launcher';
import { IN_ROW_HOVER, SUMMARY_CHEVRON } from '@/components/features/listing/check-details';
import { EnglishTerm, Panel } from '@/components/features/shared/panel';
import { cn } from '@/lib/ui/cn';
import type { SeasonPanel as SeasonPanelData, SeasonSummary } from '@/lib/views/types';

/** Header cells as the shared DataTable (data-table.tsx): small, medium, muted, thin --border under the row. */
const TH = 'border-b border-border bg-surface px-3 py-2 text-left text-xs font-medium text-muted-foreground';
/**
 * Below @4xl of the card (56rem) the table turns into two-tier rows (layouts/app/data-table.md, list rows instead of
 * sideways scrolling). Still a <table>: the occasion stays alone in td:first-child (dashboard.spec reads it).
 *   row 1: Dịp · Còn   row 2: Ngày   row 3: Collection   row 4: Odoo count with its column name
 */
const TD = 'px-3 py-2 @max-4xl:px-0 @max-4xl:py-0.5';
const NARROW_ROW = '@max-4xl:grid @max-4xl:grid-cols-[minmax(0,1fr)_auto] @max-4xl:gap-x-3 @max-4xl:py-2.5';
const ODOO_HEADER = 'Chưa nằm trong collection (Odoo)';

function CollectionsCell({ s }: { s: SeasonSummary }) {
  return (
    <details>
      {/* Same disclosure as "Chi tiết" / "Mô tả" of the listing: turning chevron, no browser triangle. */}
      <summary className={cn('-mx-1 min-h-6 w-fit cursor-pointer list-none rounded-button px-1 text-pretty [&::-webkit-details-marker]:hidden', IN_ROW_HOVER)}>
        <ChevronRight aria-hidden="true" className={cn(SUMMARY_CHEVRON, 'mr-1 inline-block align-[-2px] text-muted-foreground')} />
        {s.collections.length} collection
        {s.pdps ? ` (${s.pdps} PDP, ${s.fail} lỗi, ${percent(s.done, s.pdps)}% đã Done)` : ''}
        {s.not_loaded ? <span className="ml-1 text-xs text-muted-foreground">· {s.not_loaded} chưa tải danh sách</span> : null}
      </summary>
      <ul className="mt-1.5 flex flex-col gap-1 text-xs">
        {s.collections.length ? (
          s.collections.map((c) => (
            <li key={c.handle} className="text-pretty">
              <Link href={`/collections/${encodeURIComponent(c.handle)}`} title={c.title} className={cn(LINK_CHIP_NAME, 'text-xs leading-5')}>{c.title}</Link>
              {/* nbsp keeps the "·" on the name's line (it fell to the start of a line at 375–1024). */}
              <span className="num text-muted-foreground">{c.scanned ? ` · ${c.products ?? 0} sản phẩm, ${c.fail} lỗi, ${c.done} Done` : ' · chưa quét'}</span>
            </li>
          ))
        ) : (
          <li className="text-muted-foreground">Không có collection nào khớp</li>
        )}
      </ul>
    </details>
  );
}

interface SeasonPanelProps {
  panel: SeasonPanelData;
  jobDisabledReason?: string;
}

/**
 * "Priority – upcoming seasons": each dated occasion in the look-ahead window with Part A (collections) and Part B (Odoo
 * SKUs not in one). The page only reads the holiday cache (decision 2); a stale cache shows "Lịch lễ cũ" with the job.
 * Also the full-width season row of the dashboard `/`.
 */
export function SeasonPanel({ panel, jobDisabledReason }: SeasonPanelProps) {
  const sources = [...panel.web_sources, 'calendar rules'].join(', ');
  const refresh = <JobLauncher type="holidays" label="Làm mới lịch lễ" icon="calendar" variant="secondary" disabledReason={jobDisabledReason} />;
  return (
    <Panel
      id="season-panel"
      title={<>Ưu tiên mùa sắp tới<EnglishTerm>Priority – upcoming seasons</EnglishTerm></>}
      hint={`${panel.lookahead} ngày tới`}
      actions={panel.calendar_stale ? undefined : refresh}
    >
      {panel.calendar_stale ? (
        <Banner variant="warning" title="Lịch lễ cũ" action={refresh}>
          {panel.fetched_at ? `Lấy lần cuối ngày ${formatDay(panel.fetched_at)}; ngày của các dịp có thể đã đổi hoặc thiếu năm tới.` : 'Chưa lấy lịch lễ lần nào.'}{' '}
          Làm mới lịch lễ để cập nhật ngày các dịp.
        </Banner>
      ) : null}
      <p className="text-xs text-muted-foreground">
        Nguồn: <span lang="en">{sources}</span>
        {panel.fetched_at ? `, lấy ngày ${formatDay(panel.fetched_at)}` : ''}
      </p>
      {panel.errors.length ? (
        <Banner variant="warning" title="Một số ngày lễ chưa lấy được">
          <span lang="en">{panel.errors.join('; ')}</span>
        </Banner>
      ) : null}
      {panel.rows.length ? (
        <div role="region" aria-label="Bảng mùa sắp tới (cuộn ngang nếu thiếu chỗ)" tabIndex={0} className="relative @container overflow-x-auto">
          <table className="w-full border-collapse text-sm @max-4xl:block">
            <caption className="sr-only">Các dịp sắp tới trong {panel.lookahead} ngày</caption>
            <thead className="@max-4xl:sr-only">
              <tr>
                {/* Short columns hug their content (w-px + nowrap); "Collection theo mùa" takes the rest. */}
                <th scope="col" className={cn(TH, 'w-px')}>Dịp</th>
                <th scope="col" className={cn(TH, 'w-px')}>Ngày</th>
                <th scope="col" className={cn(TH, 'w-px')}>Còn</th>
                <th scope="col" className={TH}>Collection theo mùa</th>
                <th scope="col" className={cn(TH, 'w-px min-w-32 text-right')}>{ODOO_HEADER}</th>
              </tr>
            </thead>
            <tbody className="@max-4xl:block">
              {panel.rows.map(({ u, s, date_label, when, label }) => (
                <tr key={s.slug} className={cn('border-b border-border align-top', NARROW_ROW)}>
                  <td className={cn(TD, 'whitespace-nowrap @max-4xl:col-start-1 @max-4xl:row-start-1')}>
                    {/* Truncated with the full name in title: a long occasion must not push the table wider. */}
                    <Link href={`/season/${encodeURIComponent(s.slug)}`} title={label} className={cn(LINK_CHIP, 'max-w-56 truncate align-top')}>{label}</Link>
                  </td>
                  <td className={cn(TD, 'whitespace-nowrap @max-4xl:col-span-2 @max-4xl:row-start-2')} title={`Nguồn: ${u.source}${u.other_sources ? `. Nguồn khác: ${u.other_sources}` : ''}`}>
                    {date_label}
                    {u.other_sources ? <span lang="en" className="block text-xs whitespace-normal text-muted-foreground">other source: {u.other_sources}</span> : null}
                  </td>
                  <td className={cn(TD, 'whitespace-nowrap text-muted-foreground @max-4xl:col-start-2 @max-4xl:row-start-1 @max-4xl:self-center @max-4xl:text-xs')}>{when}</td>
                  <td className={cn(TD, '@max-4xl:col-span-2 @max-4xl:row-start-3')}><CollectionsCell s={s} /></td>
                  <td className={cn(TD, 'whitespace-nowrap text-right @max-4xl:col-span-2 @max-4xl:row-start-4 @max-4xl:text-left')}>
                    {/* Column name in the two-tier row only: the header row is hidden there. Not aria-hidden: WebKit drops
                        table roles once `display` is overridden, and then this is the only context for the bare number. */}
                    <span className="mr-1 text-xs text-muted-foreground @4xl:hidden">{ODOO_HEADER}:</span>
                    <Link href={`/season/${encodeURIComponent(s.slug)}`} className={cn(LINK_CHIP, 'num min-w-6 text-center')}>{s.part_b.toLocaleString('en-US')}</Link>
                    {s.not_loaded || s.stale ? <span className="ml-1 text-xs text-muted-foreground" title="Có danh sách collection chưa tải hoặc cũ hơn 24 giờ: mở trang mùa và bấm Làm mới">(xấp xỉ)</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Không có dịp nào có ngày trong {panel.lookahead} ngày tới.</p>
      )}
      {panel.undated.length ? (
        <p className="text-sm">
          <span className="font-medium">Dịp chưa có ngày, cần kiểm tra:</span> <span lang="en">{panel.undated.join(', ')}</span> (không nguồn nào trả ngày cho năm nay hoặc năm sau).
        </p>
      ) : null}
    </Panel>
  );
}
