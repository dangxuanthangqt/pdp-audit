'use client';

import { useState } from 'react';
import { CheckNoteCell, CheckResultCell, CheckReviewCell, CheckRuleCell, CheckSiteCell, useEffectiveRow } from '@/components/features/listing/check-row-cells';
import { useListing } from '@/components/features/listing/listing-context';
import { Panel } from '@/components/features/shared/panel';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/ui/cn';
import { DETAIL_PIN, DETAIL_TH, DETAIL_WRAP_TD } from './detail-table-classes';
import { ScrollableArea } from './scrollable-area';
import type { ProductDetail, ProductRow } from '@/lib/views/types';

function RuleWrongToggle({ product, row }: { product: ProductDetail; row: ProductRow }) {
  const listing = useListing();
  const { toast } = useToast();
  const shown = useEffectiveRow(product, row);
  const [pending, setPending] = useState(false);

  async function change(next: boolean) {
    setPending(true);
    try {
      await listing.toggleRuleWrong(product, row, next);
      toast({ title: next ? 'Đã báo quy tắc sai' : 'Đã bỏ báo quy tắc sai', variant: 'success' });
    } catch (error) {
      toast({ title: 'Không lưu được', description: error instanceof Error ? error.message : undefined, variant: 'error' });
    } finally {
      setPending(false);
    }
  }

  return <Checkbox aria-label={`Quy tắc sai: ${row.label}`} checked={shown.rule_wrong} disabled={pending} aria-busy={pending || undefined} onChange={(e) => void change(e.target.checked)} />;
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
const COLUMNS: readonly { label: string; width?: string }[] = [
  { label: 'Check', width: 'w-28 sm:w-40' },
  { label: 'Trên site', width: 'w-32' },
  { label: 'Quy tắc', width: 'w-44' },
  { label: 'Kết quả tự động' },
  { label: 'Review', width: 'w-44' },
  { label: 'Ghi chú', width: 'w-52' },
  { label: 'Quy tắc sai', width: 'w-24' },
];

/** Every check of the product (all rows, nothing folded) with review, note and the "Quy tắc sai" flag. */
export function ProductChecksTable({ product }: { product: ProductDetail }) {
  return (
    <Panel title="Các check" hint={`${product.rows.length} dòng`} id="product-checks">
      <ScrollableArea role="region" label="Bảng check (cuộn ngang nếu thiếu chỗ)" className="relative overflow-x-auto">
        <table className="w-full min-w-[72rem] table-fixed border-collapse text-sm">
          <caption className="sr-only">Các check của {product.title}</caption>
          <colgroup>
            {COLUMNS.map((c) => (
              <col key={c.label} className={c.width} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {COLUMNS.map((c, i) => (
                <th key={c.label} scope="col" className={cn(DETAIL_TH, i === 0 && 'sticky left-0 z-[2]')}>
                  {c.label}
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
                <td className={DETAIL_WRAP_TD}><CheckRuleCell handle={product.handle} row={row} /></td>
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
