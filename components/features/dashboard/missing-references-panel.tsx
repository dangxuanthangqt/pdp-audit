import { useTranslations } from 'next-intl';
import { MagnitudeCount } from '@/components/features/shared/magnitude-count';
import { EnglishTerm, Panel } from '@/components/features/shared/panel';
import { ArrowUpRight } from 'lucide-react';
import { LINK_CHIP, LINK_CHIP_EXTERNAL } from '@/components/ui/link-chip-classes';
import { formatInteger } from '@/i18n/format-integer';
import { AREAS } from '@/lib/domain/check-items';
import type { MissingReference } from '@/lib/views/types';

/** The product page on the configured storefront (`storefrontUrl` = LOVEPOP_BASE_URL, with or without a trailing slash). */
export const productPageUrl = (storefrontUrl: string, handle: string): string =>
  `${storefrontUrl.replace(/\/+$/, '')}/products/${encodeURIComponent(handle)}`;

/**
 * Every NO_REFERENCE case grouped by what is missing, so Vi can send the reference prices in one message.
 * `storefrontUrl` is read on the server (baseUrl() in the page) and passed down: this file stays free of node-only imports.
 */
export function MissingReferencesPanel({ groups, storefrontUrl }: { groups: readonly MissingReference[]; storefrontUrl: string }) {
  const t = useTranslations('dashboard.missingRefs');
  const maxCount = Math.max(0, ...groups.map((g) => g.count));
  return (
    <Panel title={<>{t('title')}<EnglishTerm>Missing reference prices</EnglishTerm></>} hint={t('count', { n: groups.length, shown: formatInteger(groups.length) })} id="missing-references" className="dash-enter dash-i-7 scroll-mt-24">
      {groups.length ? (
        <div role="region" aria-label={t('tableRegion')} tabIndex={0} className="relative overflow-x-auto">
          <table className="w-full min-w-[48rem] border-collapse text-sm">
            <caption className="sr-only">{t('caption')}</caption>
            <thead>
              {/* Header row as the shared DataTable (phase 03): muted 12px/500, hairline --border; first column pinned under sm. */}
              <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
                <th scope="col" className="sticky left-0 z-[1] bg-surface px-2 py-2 whitespace-nowrap">{t('columns.area')}</th>
                <th scope="col" className="px-2 py-2">{t('columns.missing')}</th>
                <th scope="col" className="px-2 py-2 text-right">{t('columns.sku')}</th>
                <th scope="col" className="px-2 py-2">{t('columns.sitePrices')}</th>
                <th scope="col" className="px-2 py-2">{t('columns.examples')}</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={`${g.area}|${g.what}`} className="border-b border-border align-top">
                  <td className="sticky left-0 z-[1] bg-surface px-2 py-2 whitespace-nowrap">{(AREAS as Record<string, string>)[g.area] ?? g.area}</td>
                  <td lang="en" className="px-2 py-2 text-pretty">{g.what}</td>
                  <td className="px-2 py-2 text-right"><MagnitudeCount value={g.count} max={maxCount} /></td>
                  <td className="num px-2 py-2 text-pretty">{g.prices}</td>
                  <td className="px-2 py-2 text-xs">
                    <span className="flex flex-wrap gap-1">
                      {g.examples.map((e) => (
                        <a key={e.handle} href={productPageUrl(storefrontUrl, e.handle)} target="_blank" rel="noopener noreferrer" title={e.title ?? undefined} className={`num ${LINK_CHIP} ${LINK_CHIP_EXTERNAL}`}>
                          {e.sku || e.handle}
                          <ArrowUpRight aria-hidden="true" className="size-3" />
                        </a>
                      ))}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-foreground-body">{t('empty')}</p>
      )}
    </Panel>
  );
}
