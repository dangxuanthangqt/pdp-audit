import { FileQuestion } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { TABLE_TH } from '@/components/features/image-check/image-check-table-classes';
import { ScrollFadeRegion } from '@/components/features/image-check/scroll-fade-region';
import { Panel } from '@/components/features/shared/panel';
import { EmptyState } from '@/components/ui/empty-state';
import { formatInteger } from '@/i18n/format-integer';
import { cn } from '@/lib/ui/cn';
import type { UnknownOdooValues } from '@/lib/views/unknown-odoo-values-read-model';

/** The dashboard banner links here (`/rules/history#unknown-odoo-values`). */
export const UNKNOWN_ODOO_VALUES_ANCHOR = 'unknown-odoo-values';

const TD = 'border-b border-border px-3 py-2 align-top';
const PILL = 'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-foreground/5 ring-inset';
const count = formatInteger;

/**
 * Values the last Odoo loads brought that the current rules do not name, with the configurations no product type covers
 * (unknown-odoo-values-read-model.ts). At most 50 listed; the hint says how many there are in all.
 */
export function UnknownOdooValuesBlock({ data }: { data: UnknownOdooValues }) {
  const t = useTranslations('odooValues');
  const total = { n: data.total, shown: count(data.total) };
  const hint = data.values.length < data.total ? t('block.hintPartial', { ...total, listed: count(data.values.length) }) : t('block.hint', total);
  return (
    <Panel id={UNKNOWN_ODOO_VALUES_ANCHOR} className="scroll-mt-24" title={t('block.title')} hint={hint}>
      {data.currentSource ? (
        <p className="text-xs text-muted-foreground">
          {t.rich('block.source', { source: data.currentSource, code: (chunks: ReactNode) => <code lang="en" className="wrap-anywhere">{chunks}</code> })}
        </p>
      ) : null}
      {data.values.length ? (
        <ScrollFadeRegion label={t('block.title')}>
          <table className="w-full min-w-[36rem] border-collapse text-sm">
            <thead>
              <tr>
                <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('block.columns.field')}</th>
                <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('block.columns.value')}</th>
                <th scope="col" className={cn(TABLE_TH, 'text-right')}>{t('block.columns.products')}</th>
                <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('block.columns.note')}</th>
              </tr>
            </thead>
            <tbody>
              {data.values.map((v) => (
                <tr key={`${v.field}|${v.value}`}>
                  <td className={cn(TD, 'whitespace-nowrap')}>
                    {t(`fields.${v.field}`)}
                    <span lang="en" className="block font-mono text-xs text-muted-foreground">{v.field}</span>
                  </td>
                  <th scope="row" lang="en" className={cn(TD, 'min-w-44 text-left font-medium wrap-anywhere')}>{v.value}</th>
                  <td className={cn(TD, 'num text-right')}>{count(v.products)}</td>
                  <td className={TD}>
                    <span className="flex flex-wrap gap-1">
                      {v.withoutProfile ? (
                        <span className={cn(PILL, 'bg-status-manual-bg text-status-manual')}>
                          <FileQuestion aria-hidden="true" className="size-3.5" />
                          {t('block.noProfile')}
                        </span>
                      ) : null}
                      {v.isNew ? <span className={cn(PILL, 'bg-item-hover text-foreground/80')}>{t('block.isNew')}</span> : null}
                      {!v.current ? <span className={cn(PILL, 'bg-item-hover text-foreground/80')}>{t('block.oldOnly')}</span> : null}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollFadeRegion>
      ) : (
        <EmptyState title={t('block.empty')} />
      )}
    </Panel>
  );
}
