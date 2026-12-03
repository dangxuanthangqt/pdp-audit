import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { LINK_CHIP_NAME } from '@/components/ui/link-chip-classes';
import { ProgressBar } from '@/components/features/shared/progress-bar';
import { EnglishTerm, Panel } from '@/components/features/shared/panel';
import { CountChip } from '@/components/status/count-chip';
import { ScanAge } from '@/components/status/scan-age';
import { formatInteger } from '@/i18n/format-integer';
import { cn } from '@/lib/ui/cn';
import type { SeasonView } from '@/lib/views/types';

/** Header cells as the shared DataTable (data-table.tsx). Short columns hug their content; "Collection" takes the rest. */
const TH = 'border-b border-border bg-surface px-3 py-2 text-left text-xs font-medium whitespace-nowrap text-muted-foreground';
const TD = 'px-3 py-2 whitespace-nowrap';
/** Thousands separator like /collections (collections-table.tsx). */
const count = (n: number | null | undefined) => (n == null ? '' : formatInteger(n));

/** Part A: seasonal collections (home-page collections whose title or handle matches an occasion keyword). */
/** `now`: request time from the server page, for the scan age (no hidden `new Date()`). */
export function SeasonPartA({ view, now }: { view: SeasonView; now: Date }) {
  const t = useTranslations('season.partA');
  const collections = view.season.collections;
  return (
    <Panel id="season-part-a" title={<>{t('title')}<EnglishTerm>Seasonal collections</EnglishTerm></>}>
      {/* The keywords sat in the panel title and broke it over four lines at 375px: their own muted line now. */}
      <p className="-mt-1 text-sm text-pretty text-foreground">{t('intro')}</p>
      <p lang="en" className="-mt-2 text-xs text-pretty text-muted-foreground">title or handle matches: {view.keywords.join(', ')}</p>
      {collections.length ? (
        <div role="region" aria-label={t('tableRegion')} tabIndex={0} className="relative @container overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">{t('caption', { title: view.title })}</caption>
            <thead>
              <tr>
                {/* Pinned while the table scrolls sideways (R9), at most ~40% of a narrow frame. */}
                <th scope="col" className={cn(TH, 'sticky left-0 z-[1] min-w-40')}>{t('columns.collection')}</th>
                <th scope="col" className={cn(TH, 'w-px text-right')}>{t('columns.products')}</th>
                <th scope="col" className={cn(TH, 'w-px text-right')}>{t('columns.fail')}</th>
                <th scope="col" className={cn(TH, 'w-px text-right')}>{t('columns.manual')}</th>
                <th scope="col" className={cn(TH, 'w-px')}>{t('columns.done')}</th>
                <th scope="col" className={cn(TH, 'w-px')}>{t('columns.lastScan')}</th>
                <th scope="col" className={cn(TH, 'w-px')}>{t('columns.list')}</th>
              </tr>
            </thead>
            <tbody>
              {collections.map((c) => (
                <tr key={c.handle} className="border-b border-border align-top">
                  {/* Two tiers: name over handle. A thin edge marks the pinned column while it scrolls (below @4xl). */}
                  <td className="sticky left-0 z-[1] max-w-64 bg-surface px-3 py-2 @max-2xl:max-w-40 @max-4xl:shadow-[inset_-1px_0_0_var(--color-border)]">
                    <Link href={`/collections/${encodeURIComponent(c.handle)}`} title={c.title} className={LINK_CHIP_NAME}>{c.title}</Link>
                    <span className="num block truncate text-xs text-muted-foreground" title={c.handle}>{c.handle}</span>
                  </td>
                  <td className={cn(TD, 'num text-right')}>{count(c.products)}</td>
                  <td className={cn(TD, 'text-right')}><CountChip value={c.scanned ? c.fail : null} tone="fail" label={t('failChip')} /></td>
                  <td className={cn(TD, 'text-right')}><CountChip value={c.scanned ? c.manual : null} tone="manual" label={t('manualChip')} /></td>
                  <td className={TD}>{c.loaded && c.products ? <ProgressBar done={c.done} total={c.products} label={t('doneProgress', { title: c.title })} /> : null}</td>
                  <td className={TD}><ScanAge timestamp={c.last_scanned_at} now={now} /></td>
                  <td className={cn(TD, 'text-xs')}>{t(!c.loaded ? 'list.notLoaded' : c.stale ? 'list.stale' : 'list.fresh')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-foreground">{t('empty')}</p>
      )}
    </Panel>
  );
}
