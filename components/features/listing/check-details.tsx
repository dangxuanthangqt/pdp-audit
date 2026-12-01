import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { z } from 'zod';
import { cn } from '@/lib/ui/cn';
import type { ProductRow } from '@/lib/views/types';
import type { TitleDiffOp } from './title-diff-text';

// `detail` is free-form JSON written by the checks. Only the keys the Python UI showed are read, and each is validated:
// a wrong shape hides that line instead of breaking the page.
const Detail = z.object({
  peer_group: z.string().optional().catch(undefined),
  words: z.array(z.string()).optional().catch(undefined),
  distribution: z.record(z.string(), z.number()).optional().catch(undefined),
  handles: z.array(z.string()).optional().catch(undefined),
  diff: z.array(z.tuple([z.string(), z.string(), z.string()])).optional().catch(undefined),
  image_checks: z.array(z.object({ status: z.string(), label: z.string(), reason: z.string().optional() })).optional().catch(undefined),
  checked_at: z.string().optional().catch(undefined),
});

type DetailSource = Pick<ProductRow, 'basis' | 'detail'>;

/** Disclosure toggle in a table row ("Chi tiết", "Mô tả"): weight 500, muted, hover a step over the row hover (I10). */
export const SUMMARY = 'list-none [&::-webkit-details-marker]:hidden -mx-1 inline-flex min-h-6 w-fit cursor-pointer items-center gap-1 rounded-button px-1 font-medium text-muted-foreground hover:text-foreground';
/** Chevron of SUMMARY, turned down while its <details> is open. */
export const SUMMARY_CHEVRON = 'size-3.5 shrink-0 transition-transform motion-reduce:transition-none [details[open]>summary>&]:rotate-90';
/** In-row controls hover a step darker than the row's own hover (I10: --item-hover would vanish into it). */
export const IN_ROW_HOVER = 'transition-colors hover:bg-foreground/8';

/** Whether `detail_block` has anything to show for this row. The Odoo -> site diff is not here: the cells show it inline (`checkTitleDiff`). */
export function hasCheckDetails(row: DetailSource): boolean {
  const d = Detail.parse(row.detail);
  return Boolean(row.basis.length > 0 || d.peer_group || d.words?.length || d.distribution || d.handles?.length || d.image_checks?.length);
}

/** The Odoo -> site title diff of a failing `name_odoo` row (`detail.diff`), or null when the row has none. */
export function checkTitleDiff(row: Pick<ProductRow, 'detail'>): readonly TitleDiffOp[] | null {
  const diff = Detail.parse(row.detail).diff;
  return diff?.some(([op]) => op !== 'equal') ? diff : null;
}

/** Python `detail_block` in a "Chi tiết" disclosure: basis, peer group, price distribution, other products, image checks (the Odoo -> site diff sits in the cells). */
export function CheckDetails({ row }: { row: DetailSource }) {
  const t = useTranslations('listing.check');
  if (!hasCheckDetails(row)) return null;
  return (
    <details className="text-xs">
      <summary className={cn(SUMMARY, IN_ROW_HOVER)}>
        <ChevronRight aria-hidden="true" className={SUMMARY_CHEVRON} />
        {t('details')}
      </summary>
      <CheckDetailsBody row={row} />
    </details>
  );
}

/** The lines of `detail_block` (without the disclosure). */
export function CheckDetailsBody({ row }: { row: DetailSource }) {
  const d = Detail.parse(row.detail);
  return (
    <div lang="en" className="mt-1.5 space-y-1 text-muted-foreground">
      {row.basis.length ? <p>Basis: {row.basis.join(' · ')}</p> : null}
      {d.peer_group ? <p>Peer group: {d.peer_group}</p> : null}
      {d.words?.length ? <p>Words to check: {d.words.join(', ')}</p> : null}
      {d.distribution ? (
        <p>
          Prices in the group:{' '}
          {Object.entries(d.distribution)
            .sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
            .map(([price, n]) => `${price} ×${n}`)
            .join(', ')}
        </p>
      ) : null}
      {d.handles?.length ? (
        <p>
          Other product:{' '}
          {d.handles.map((h, i) => (
            <span key={h}>
              {i > 0 ? ', ' : ''}
              <a href={`https://www.lovepop.com/products/${encodeURIComponent(h)}`} target="_blank" rel="noopener noreferrer" className="underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground">
                {h}
              </a>
            </span>
          ))}
        </p>
      ) : null}
      {d.image_checks?.map((c) => (
        <p key={c.label}>
          [{c.status}] {c.label}
          {c.reason ? `: ${c.reason}` : ''}
        </p>
      ))}
      {d.image_checks?.length ? <p className="text-foreground-muted">Checked by Claude Code from the images, a suggestion: please confirm.</p> : null}
    </div>
  );
}
