'use client';

import { useState } from 'react';
import { CheckNoteCell, CheckResultCell, CheckReviewCell, CheckRuleCell, CheckSiteCell, useEffectiveRow } from '@/components/features/listing/check-row-cells';
import { useListing } from '@/components/features/listing/listing-context';
import { Panel } from '@/components/features/shared/panel';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/components/ui/toast';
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

/** Every check of the product (all rows, nothing folded) with review, note and the "Quy tắc sai" flag. */
export function ProductChecksTable({ product }: { product: ProductDetail }) {
  return (
    <Panel title="Các check" hint={`${product.rows.length} dòng`} id="product-checks">
      <div role="region" aria-label="Bảng check (cuộn ngang nếu thiếu chỗ)" tabIndex={0} className="relative overflow-x-auto">
        <table className="w-full min-w-[64rem] border-collapse text-sm">
          <caption className="sr-only">Các check của {product.title}</caption>
          <thead>
            <tr className="border-b border-border-strong text-left font-heading text-xs text-foreground">
              {['Check', 'Trên site', 'Quy tắc', 'Kết quả tự động', 'Review', 'Ghi chú', 'Quy tắc sai'].map((h) => (
                <th key={h} scope="col" className="px-2 py-2">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {product.rows.map((row) => (
              <tr key={row.item} className="border-b border-border align-top">
                <th scope="row" className="px-2 py-2 text-left font-semibold text-foreground">
                  {row.label}
                </th>
                <td className="px-2 py-2"><CheckSiteCell row={row} /></td>
                <td className="px-2 py-2"><CheckRuleCell handle={product.handle} row={row} /></td>
                <td className="px-2 py-2"><CheckResultCell product={product} row={row} /></td>
                <td className="px-2 py-2"><CheckReviewCell product={product} row={row} /></td>
                <td className="min-w-48 px-2 py-2"><CheckNoteCell product={product} row={row} /></td>
                <td className="px-2 py-2"><RuleWrongToggle product={product} row={row} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
