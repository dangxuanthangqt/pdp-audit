'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { CheckNoteCell, CheckResultCell, CheckReviewCell, CheckRuleCell, CheckSiteCell, useEffectiveRow } from '@/components/features/listing/check-row-cells';
import { useListing } from '@/components/features/listing/listing-context';
import { Panel } from '@/components/features/shared/panel';
import { useErrorText } from '@/components/features/shared/use-error-text';
import { StatusLegendHelp } from '@/components/status/status-legend-help';
import { Checkbox } from '@/components/ui/checkbox';
import { richBold } from '@/components/ui/rich-bold';
import { useToast } from '@/components/ui/toast';
import { formatInteger } from '@/i18n/format-integer';
import { cn } from '@/lib/ui/cn';
import { DETAIL_PIN, DETAIL_TH, DETAIL_WRAP_TD } from './detail-table-classes';
import { ScrollableArea } from './scrollable-area';
import type { ProductDetail, ProductRow } from '@/lib/views/types';

function RuleWrongToggle({ product, row }: { product: ProductDetail; row: ProductRow }) {
  const t = useTranslations('productDetail.checks');
  const errorText = useErrorText();
  const listing = useListing();
  const { toast } = useToast();
  const shown = useEffectiveRow(product, row);
  const [pending, setPending] = useState(false);

  async function change(next: boolean) {
    setPending(true);
    try {
      await listing.toggleRuleWrong(product, row, next);
      toast({ title: next ? t('ruleWrongOn') : t('ruleWrongOff'), variant: 'success' });
    } catch (error) {
      toast({ title: t('saveFailed'), description: errorText(error), variant: 'error' });
    } finally {
      setPending(false);
    }
  }

  return <Checkbox aria-label={t('ruleWrongLabel', { check: row.label })} checked={shown.rule_wrong} disabled={pending} aria-busy={pending || undefined} onChange={(e) => void change(e.target.checked)} />;
}

/**
 * Check rows are not clickable and are full of controls (select, note, Chi tiết, links), so they get no row hover: a hover
 * fill would sit under those controls' own hover and swallow it. Same hairline and surface as DataTable rows.
 */
const CHECK_ROW = 'border-b border-border bg-surface';

/**
 * Fixed widths; "Kết quả tự động" takes the rest. Review fits ReviewStatusSelect (w-36), Ghi chú leaves ~184px for the
 * note field. At 1280px the table scrolls sideways a little with Check pinned; on phones Check narrows to 7rem.
 */
const COLUMNS: readonly { key: 'check' | 'site' | 'rule' | 'result' | 'review' | 'note' | 'ruleWrong'; width?: string }[] = [
  { key: 'check', width: 'w-28 sm:w-40' },
  { key: 'site', width: 'w-32' },
  { key: 'rule', width: 'w-44' },
  { key: 'result' },
  { key: 'review', width: 'w-44' },
  { key: 'note', width: 'w-52' },
  { key: 'ruleWrong', width: 'w-24' },
];

/** Every check of the product (all rows, nothing folded) with review, note and the "Quy tắc sai" flag. */
export function ProductChecksTable({ product }: { product: ProductDetail }) {
  const t = useTranslations('productDetail.checks');
  return (
    <Panel title={t('title')} hint={t('hint', { n: product.rows.length, shown: formatInteger(product.rows.length) })} id="product-checks">
      <p className="max-w-[72ch] text-sm text-pretty text-muted-foreground">{t.rich('ruleWrongHint', { b: richBold })}</p>
      <ScrollableArea role="region" label={t('region')} className="relative overflow-x-auto">
        <table className="w-full min-w-[72rem] table-fixed border-collapse text-sm">
          <caption className="sr-only">{t('caption', { title: product.title })}</caption>
          <colgroup>
            {COLUMNS.map((c) => (
              <col key={c.key} className={c.width} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {COLUMNS.map((c, i) => (
                <th key={c.key} scope="col" className={cn(DETAIL_TH, i === 0 && 'sticky left-0 z-[2]')}>
                  {c.key === 'result' ? (
                    <span className="inline-flex items-center gap-1">
                      {t('columns.result')}
                      <StatusLegendHelp />
                    </span>
                  ) : (
                    t(`columns.${c.key}`)
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {product.rows.map((row) => (
              <tr key={row.item} className={CHECK_ROW}>
                <th scope="row" className={cn(DETAIL_WRAP_TD, DETAIL_PIN, 'text-left font-medium text-foreground')}>
                  {row.label}
                </th>
                <td className={DETAIL_WRAP_TD}><CheckSiteCell row={row} /></td>
                <td className={DETAIL_WRAP_TD}><CheckRuleCell handle={product.handle} configuration={product.configuration} row={row} /></td>
                <td className={DETAIL_WRAP_TD}><CheckResultCell product={product} row={row} /></td>
                <td className={DETAIL_WRAP_TD}><CheckReviewCell product={product} row={row} /></td>
                <td className={DETAIL_WRAP_TD}><CheckNoteCell product={product} row={row} /></td>
                <td className={cn(DETAIL_WRAP_TD, 'py-0')}><RuleWrongToggle product={product} row={row} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollableArea>
    </Panel>
  );
}
