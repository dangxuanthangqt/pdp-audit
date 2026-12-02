import { useTranslations } from 'next-intl';
import type { OdooField } from './load-odoo-data';

/**
 * Every field of one Odoo product as name + value. Values are shown as plain text, never as HTML (the description is
 * stored as HTML, and an export is not trusted markup). Names are the Odoo column names, so they stay as they are.
 */
export function OdooProductFields({ fields }: { fields: readonly OdooField[] }) {
  const t = useTranslations('sources.odooData.detail');
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-[minmax(10rem,14rem)_1fr]">
      {fields.map((f) => (
        <div key={f.key} className="contents">
          <dt lang="en" className="num text-xs font-medium text-muted-foreground sm:pt-0.5">{f.key}</dt>
          <dd className="min-w-0 wrap-anywhere whitespace-pre-wrap text-foreground">
            {f.value === null || f.value === '' ? <span className="text-muted-foreground">{t('empty')}</span> : String(f.value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
