import type { ReactNode } from 'react';
import Link from 'next/link';
import { LINK_CHIP, LINK_CHIP_NAME } from '@/components/ui/link-chip-classes';
import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Banner } from '@/components/shell/banner';
import { formatDay, percent } from '@/components/features/shared/format';
import { JobLauncher } from '@/components/features/shared/job-launcher';
import { IN_ROW_HOVER, SUMMARY_CHEVRON } from '@/components/features/listing/check-details';
import { EnglishTerm, Panel } from '@/components/features/shared/panel';
import { formatInteger } from '@/i18n/format-integer';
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

const counts = (n: number) => ({ n, shown: formatInteger(n) });

function CollectionsCell({ s }: { s: SeasonSummary }) {
  const t = useTranslations('season.panel');
  const collections = counts(s.collections.length);
  return (
    <details>
      {/* Same disclosure as "Chi tiết" / "Mô tả" of the listing: turning chevron, no browser triangle. */}
      <summary className={cn('-mx-1 min-h-6 w-fit cursor-pointer list-none rounded-button px-1 text-pretty [&::-webkit-details-marker]:hidden', IN_ROW_HOVER)}>
        <ChevronRight aria-hidden="true" className={cn(SUMMARY_CHEVRON, 'mr-1 inline-block align-[-2px] text-muted-foreground')} />
        {s.pdps
          ? t('collectionsChecked', { ...collections, pdps: formatInteger(s.pdps), fail: formatInteger(s.fail), percent: String(percent(s.done, s.pdps)) })
          : t('collections', collections)}
        {s.not_loaded ? <span className="ml-1 text-xs text-muted-foreground">{t('notLoaded', counts(s.not_loaded))}</span> : null}
      </summary>
      <ul className="mt-1.5 flex flex-col gap-1 text-xs">
        {s.collections.length ? (
          s.collections.map((c) => (
            <li key={c.handle} className="text-pretty">
              <Link href={`/collections/${encodeURIComponent(c.handle)}`} title={c.title} className={cn(LINK_CHIP_NAME, 'text-xs leading-5')}>{c.title}</Link>
              {/* nbsp keeps the "·" on the name's line (it fell to the start of a line at 375–1024). */}
              <span className="num text-muted-foreground">
                {'\u00a0· '}
                {c.scanned
                  ? t('collectionScanned', { n: c.products ?? 0, products: formatInteger(c.products ?? 0), fail: formatInteger(c.fail), done: formatInteger(c.done) })
                  : t('collectionNotScanned')}
              </span>
            </li>
          ))
        ) : (
          <li className="text-muted-foreground">{t('noCollections')}</li>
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
  const t = useTranslations('season.panel');
  const sources = [...panel.web_sources, 'calendar rules'].join(', ');
  const en = (chunks: ReactNode) => <span lang="en">{chunks}</span>;
  const lookahead = counts(panel.lookahead);
  const odooHeader = t('columns.notInCollection');
  const refresh = <JobLauncher type="holidays" label={t('refresh')} icon="calendar" variant="secondary" disabledReason={jobDisabledReason} />;
  return (
    <Panel
      id="season-panel"
      title={<>{t('title')}<EnglishTerm>Priority – upcoming seasons</EnglishTerm></>}
      hint={t('lookahead', lookahead)}
      actions={panel.calendar_stale ? undefined : refresh}
    >
      {panel.calendar_stale ? (
        <Banner variant="warning" title={t('staleTitle')} action={refresh}>
          {panel.fetched_at ? t('staleFetched', { day: formatDay(panel.fetched_at) }) : t('staleNever')}
        </Banner>
      ) : null}
      <p className="text-xs text-muted-foreground">
        {panel.fetched_at ? t.rich('sourcesFetched', { sources, day: formatDay(panel.fetched_at), en }) : t.rich('sources', { sources, en })}
      </p>
      {panel.errors.length ? (
        <Banner variant="warning" title={t('errorsTitle')}>
          <span lang="en">{panel.errors.join('; ')}</span>
        </Banner>
      ) : null}
      {panel.rows.length ? (
        <div role="region" aria-label={t('tableRegion')} tabIndex={0} className="relative @container overflow-x-auto">
          <table className="w-full border-collapse text-sm @max-4xl:block">
            <caption className="sr-only">{t('caption', lookahead)}</caption>
            <thead className="@max-4xl:sr-only">
              <tr>
                {/* Short columns hug their content (w-px + nowrap); "Collection theo mùa" takes the rest. */}
                <th scope="col" className={cn(TH, 'w-px')}>{t('columns.occasion')}</th>
                <th scope="col" className={cn(TH, 'w-px')}>{t('columns.date')}</th>
                <th scope="col" className={cn(TH, 'w-px')}>{t('columns.left')}</th>
                <th scope="col" className={TH}>{t('columns.collections')}</th>
                <th scope="col" className={cn(TH, 'w-px min-w-32 text-right')}>{odooHeader}</th>
              </tr>
            </thead>
            <tbody className="@max-4xl:block">
              {panel.rows.map(({ u, s, date_label, when, label }) => (
                <tr key={s.slug} className={cn('border-b border-border align-top', NARROW_ROW)}>
                  <td className={cn(TD, 'whitespace-nowrap @max-4xl:col-start-1 @max-4xl:row-start-1')}>
                    {/* Truncated with the full name in title: a long occasion must not push the table wider. */}
                    <Link href={`/season/${encodeURIComponent(s.slug)}`} title={label} className={cn(LINK_CHIP, 'max-w-56 truncate align-top')}>{label}</Link>
                  </td>
                  <td className={cn(TD, 'whitespace-nowrap @max-4xl:col-span-2 @max-4xl:row-start-2')} title={u.other_sources ? t('dateSources', { source: u.source, others: u.other_sources }) : t('dateSource', { source: u.source })}>
                    {date_label}
                    {u.other_sources ? <span lang="en" className="block text-xs whitespace-normal text-muted-foreground">other source: {u.other_sources}</span> : null}
                  </td>
                  <td className={cn(TD, 'whitespace-nowrap text-muted-foreground @max-4xl:col-start-2 @max-4xl:row-start-1 @max-4xl:self-center @max-4xl:text-xs')}>{when}</td>
                  <td className={cn(TD, '@max-4xl:col-span-2 @max-4xl:row-start-3')}><CollectionsCell s={s} /></td>
                  <td className={cn(TD, 'whitespace-nowrap text-right @max-4xl:col-span-2 @max-4xl:row-start-4 @max-4xl:text-left')}>
                    {/* Column name in the two-tier row only: the header row is hidden there. Not aria-hidden: WebKit drops
                        table roles once `display` is overridden, and then this is the only context for the bare number. */}
                    <span className="mr-1 text-xs text-muted-foreground @4xl:hidden">{odooHeader}:</span>
                    <Link href={`/season/${encodeURIComponent(s.slug)}`} className={cn(LINK_CHIP, 'num min-w-6 text-center')}>{formatInteger(s.part_b)}</Link>
                    {s.not_loaded || s.stale ? <span className="ml-1 text-xs text-muted-foreground" title={t('approxTitle')}>{t('approx')}</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t('noneInWindow', lookahead)}</p>
      )}
      {panel.undated.length ? (
        <p className="text-sm">
          {t.rich('undated', { occasions: panel.undated.join(', '), en, label: (chunks) => <span className="font-medium">{chunks}</span> })}
        </p>
      ) : null}
    </Panel>
  );
}
