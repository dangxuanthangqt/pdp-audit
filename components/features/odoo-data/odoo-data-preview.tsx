import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ScrollFadeRegion } from '@/components/features/image-check/scroll-fade-region';
import { TABLE_TH } from '@/components/features/image-check/image-check-table-classes';
import { buttonVariants } from '@/components/ui/button';
import { LINK_CHIP } from '@/components/ui/link-chip-classes';
import { formatInteger } from '@/i18n/format-integer';
import type { OdooPreview } from './load-odoo-data';
import { OdooSourceLine } from './odoo-source-line';

const TD = 'px-3 py-2';

/**
 * Under the upload history: what the last Odoo load holds, as the first few products and a clear way into the full list
 * (search, filters, one page per product). Server-rendered, so the data sources page never ships every product.
 */
export function OdooDataPreview({ preview }: { preview: OdooPreview }) {
  const t = useTranslations('sources.odooData');
  const tc = useTranslations('sources.odooData.table.columns');
  if (!preview.total) return <p className="text-sm text-pretty text-foreground">{t('preview.none')}</p>;
  return (
    <div className="flex flex-col gap-3">
      <OdooSourceLine source={preview.source} />
      <p className="text-sm text-muted-foreground">
        {t('preview.summary', {
          n: preview.total, shown: formatInteger(preview.total), online: formatInteger(preview.active_online), first: formatInteger(preview.rows.length),
        })}
      </p>
      <ScrollFadeRegion label={t('table.label')}>
        <table className="w-full min-w-[40rem] border-collapse text-sm">
          <caption className="sr-only">{t('table.label')}</caption>
          <thead>
            <tr>
              {(['sku', 'name', 'configuration', 'price', 'online'] as const).map((c) => (
                <th key={c} scope="col" className={`${TABLE_TH} ${c === 'price' ? 'text-right' : 'text-left'}`}>{tc(c)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {preview.rows.map((r) => (
              <tr key={r.sku} className="border-b border-border last:border-b-0">
                <td className={TD}>
                  <Link href={`/sources/odoo/${encodeURIComponent(r.sku)}`} title={r.sku} className={`num ${LINK_CHIP}`}>{r.sku}</Link>
                </td>
                <td className={`${TD} wrap-anywhere`}>{r.name ?? ''}</td>
                <td className={`${TD} wrap-anywhere`}>{r.configuration ?? ''}</td>
                <td className={`num ${TD} text-right whitespace-nowrap`}>
                  {r.retail_price == null ? '' : r.retail_price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td className={TD}>{t(r.active_online ? 'table.yes' : 'table.no')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollFadeRegion>
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/sources/odoo" className={buttonVariants({ variant: 'default', size: 'sm' })}>{t('preview.open')}</Link>
        <span className="text-xs text-muted-foreground">{t('preview.hint')}</span>
      </div>
    </div>
  );
}
