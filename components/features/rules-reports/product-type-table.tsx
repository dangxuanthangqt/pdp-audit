import { ChevronRight, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { TABLE_TH } from '@/components/features/image-check/image-check-table-classes';
import { IN_ROW_HOVER, SUMMARY, SUMMARY_CHEVRON } from '@/components/features/listing/check-details';
import { cn } from '@/lib/ui/cn';
import { OpenTargetRow } from './open-target-row';
import { ProductTypeRowDetail } from './product-type-row-detail';
import type { ProductTypeRowView } from './rule-standard-view-model';

const TD = 'border-b border-border px-3 py-2 align-top';
const NONE = <span className="text-muted-foreground">–</span>;

/** Name rule in one cell: the shared pattern set, else the first own pattern and how many more. */
function NameCell({ row }: { row: ProductTypeRowView }) {
  if (row.patternSet) return <span lang="en" className="font-mono text-xs">{row.patternSet}</span>;
  if (!row.namePatterns.length) return NONE;
  return (
    <span lang="en" className="text-xs">
      <code className="wrap-anywhere">{row.namePatterns[0]}</code>
      {row.namePatterns.length > 1 ? <span className="num ml-1 text-muted-foreground">+{row.namePatterns.length - 1}</span> : null}
    </span>
  );
}

function WarningCell({ row }: { row: ProductTypeRowView }) {
  const n = row.issueCounts.errors + row.issueCounts.warnings;
  if (!n) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-status-manual-bg px-2 py-0.5 text-xs font-medium text-status-manual ring-1 ring-foreground/5 ring-inset">
      <TriangleAlert aria-hidden="true" className="size-3.5" />
      <span className="num">{n}</span>
    </span>
  );
}

/**
 * One `<tbody id=<slug>>` per product type: the row, then its expanded detail. The <details> in the first cell is the
 * toggle (keyboard and screen readers get its state); CSS shows the detail row while it is open. A link from another
 * Rules page (`#<slug>`) opens it through OpenTargetRow, the table's only client code.
 */
function ProductTypeBody({ row, withGroup, columns }: { row: ProductTypeRowView; withGroup: boolean; columns: number }) {
  const t = useTranslations('rules.labels');
  return (
    <tbody id={row.anchorId} className="scroll-mt-24 [&:has(details[open])>tr:first-child]:bg-item-hover [&:has(details[open])>tr[data-detail]]:table-row">
      <tr className="transition-colors hover:bg-item-hover">
        <th scope="row" className={cn(TD, 'text-left font-normal')}>
          <details>
            <summary className={cn(SUMMARY, IN_ROW_HOVER, 'font-medium whitespace-nowrap text-foreground')}>
              <ChevronRight aria-hidden="true" className={SUMMARY_CHEVRON} />
              <span lang="en">{row.configuration}</span>
            </summary>
          </details>
          <span className="ml-[1.125rem] block font-mono text-xs whitespace-nowrap text-muted-foreground">#{row.slug}</span>
        </th>
        {withGroup ? <td className={cn(TD, 'whitespace-nowrap')}>{t(`productTypeGroup.${row.group}`)}</td> : null}
        <td className={cn(TD, 'min-w-36')}>{row.priceMethod ? t(`priceMethod.${row.priceMethod}`) : NONE}</td>
        <td className={cn(TD, 'min-w-52')}><NameCell row={row} /></td>
        <td className={cn(TD, 'whitespace-nowrap')}>{t(`coverInside.${row.coverInside}`)}</td>
        <td className={TD}><WarningCell row={row} /></td>
      </tr>
      <tr data-detail="" className="hidden">
        <td colSpan={columns} className="border-b border-border bg-surface px-4 py-4">
          <ProductTypeRowDetail detail={row.detail} slug={row.slug} name={row.configuration} />
        </td>
      </tr>
    </tbody>
  );
}

/** The product types the filter keeps. The group column is left out while one group is chosen. */
export function ProductTypeTable({ rows, withGroup, labelledBy }: { rows: readonly ProductTypeRowView[]; withGroup: boolean; labelledBy: string }) {
  const t = useTranslations('rules.productTypes.columns');
  const columns = withGroup ? 6 : 5;
  return (
    <>
      <OpenTargetRow />
      <table aria-labelledby={labelledBy} className="w-full min-w-[58rem] border-collapse text-sm">
        <thead>
          <tr>
            <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('configuration')}</th>
            {withGroup ? <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('group')}</th> : null}
            <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('priceMethod')}</th>
            <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('namePattern')}</th>
            <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('coverInside')}</th>
            <th scope="col" className={cn(TABLE_TH, 'text-left')}>{t('warnings')}</th>
          </tr>
        </thead>
        {rows.map((row) => <ProductTypeBody key={row.slug} row={row} withGroup={withGroup} columns={columns} />)}
      </table>
    </>
  );
}
