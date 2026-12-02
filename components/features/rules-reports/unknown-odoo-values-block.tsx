import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { OdooValuesTable } from '@/components/features/rules-edit/odoo-values/odoo-values-table';
import type { TemplateProfile } from '@/components/features/rules-edit/odoo-values/template-suggestions';
import { Panel } from '@/components/features/shared/panel';
import { formatInteger } from '@/i18n/format-integer';
import type { UnknownOdooValues } from '@/lib/views/unknown-odoo-values-read-model';

/** The dashboard banner links here (`/rules/history#unknown-odoo-values`). */
export const UNKNOWN_ODOO_VALUES_ANCHOR = 'unknown-odoo-values';

const count = formatInteger;

/**
 * Values the last Odoo loads brought that the current rules do not name, with the configurations no product type covers
 * (unknown-odoo-values-read-model.ts). At most 50 listed; the hint says how many there are in all. Each row can be marked as
 * seen or turned into a profile (rules-edit/odoo-values); `profiles` are the profiles a new one may start from.
 */
export function UnknownOdooValuesBlock({ data, profiles }: { data: UnknownOdooValues; profiles: readonly TemplateProfile[] }) {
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
      <OdooValuesTable values={data.values} currentSource={data.currentSource} profiles={profiles} headingId={`${UNKNOWN_ODOO_VALUES_ANCHOR}-title`} />
    </Panel>
  );
}
