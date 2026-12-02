import { useTranslations } from 'next-intl';
import { StatusBadge } from '@/components/status/status-badge';
import { TABLE_TH } from '@/components/features/image-check/image-check-table-classes';
import { DecisionLabel } from './decision-label';
import { NullPriceLabel } from './null-price-label';
import type { PriceCell, PriceRowView, PriceTableView, PriceView } from './product-type-price-view-model';
import { RuleIssueLines } from './rule-issue-lines';

const money = (n: number) => `$${n}`;

/** One license price: an amount, old/new by SKU age (rule words, English), several amounts, a null label, or absent. */
export function PriceCellView({ cell }: { cell: PriceCell | null }) {
  if (!cell) return <span className="text-muted-foreground">–</span>;
  switch (cell.kind) {
    case 'amount':
      return <span className="num">{money(cell.value)}</span>;
    case 'old-new':
      return <span lang="en" className="num whitespace-nowrap">old {money(cell.old)} · new {money(cell.new)}</span>;
    case 'amounts':
      return <span className="num">{cell.values.map(money).join(' / ')}</span>;
    case 'null':
      return <NullPriceLabel labelKey={cell.labelKey} />;
  }
}

/** Key fields of a row besides its label (size, subtype, keyword, card, bouquet), as written. */
function attributesText(row: PriceRowView): string {
  return Object.entries(row.attributes)
    .filter(([, v]) => String(v) !== row.label)
    .map(([k, v]) => `${k}: ${v}`)
    .join(' · ');
}

const TD = 'border-b border-border px-3 py-2 align-top';

function PriceTable({ table }: { table: PriceTableView }) {
  const t = useTranslations('rules.labels.priceTable');
  return (
    <div className="flex flex-col gap-1">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            <th scope="col" className={`${TABLE_TH} text-left`}>{t(table.kind)}</th>
            <th scope="col" className={`${TABLE_TH} text-right`}>{t('colNonLicense')}</th>
            <th scope="col" className={`${TABLE_TH} text-right`}>{t('colLicense')}</th>
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => {
            const attrs = attributesText(row);
            return (
              <tr key={row.path}>
                <th scope="row" className={`${TD} text-left font-normal`}>
                  {row.label !== null ? <span lang="en" className="font-medium">{row.label}</span> : null}
                  {attrs ? <span lang="en" className="ml-2 font-mono text-xs text-muted-foreground">{attrs}</span> : null}
                  <DecisionLabel decision={row.decision} className="mt-1" />
                  <RuleIssueLines issues={row.issues} className="mt-1" />
                </th>
                <td className={`${TD} text-right`}><PriceCellView cell={row.nonLicense} /></td>
                <td className={`${TD} text-right`}><PriceCellView cell={row.license} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <RuleIssueLines issues={table.issues} />
    </div>
  );
}

/** The price part of an expanded product type: its tables, MANUAL prices, decision and the issues no row took. */
export function ProductTypePriceTables({ price }: { price: PriceView }) {
  const t = useTranslations('rules.labels.priceTable');
  return (
    <div className="flex flex-col gap-4">
      {price.singleItem ? <span className="w-fit rounded-lg bg-item-hover px-2 py-0.5 text-xs">{t('singleItem')}</span> : null}
      {price.tables.map((table) => <PriceTable key={table.path} table={table} />)}
      {price.manualPrices.length ? (
        <ul className="flex flex-col gap-2 text-sm">
          {price.manualPrices.map((m) => (
            <li key={m.path} className="flex flex-col gap-1">
              <span className="flex flex-wrap items-center gap-2">
                <StatusBadge status="MANUAL" size="sm" />
                <span>{m.license === 'license' ? t('colLicense') : t('colNonLicense')}</span>
                <span className="num font-medium">{money(m.price)}</span>
                <span lang="en" className="text-muted-foreground">{m.note}</span>
              </span>
              <DecisionLabel decision={m.decision} />
              <RuleIssueLines issues={m.issues} />
            </li>
          ))}
        </ul>
      ) : null}
      <DecisionLabel decision={price.decision} />
      <RuleIssueLines issues={price.issues} />
    </div>
  );
}
