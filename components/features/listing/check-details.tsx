import { z } from 'zod';
import type { ProductRow } from '@/lib/views/types';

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

/** Whether `detail_block` has anything to show for this row. */
export function hasCheckDetails(row: DetailSource): boolean {
  const d = Detail.parse(row.detail);
  return Boolean(row.basis.length > 0 || d.peer_group || d.words?.length || d.distribution || d.handles?.length || d.diff?.length || d.image_checks?.length);
}

/** Python `detail_block` in a "Chi tiết" disclosure: basis, peer group, price distribution, other products, Odoo -> site diff, image checks. */
export function CheckDetails({ row }: { row: DetailSource }) {
  if (!hasCheckDetails(row)) return null;
  return (
    <details className="text-xs">
      <summary className="inline-flex min-h-6 items-center font-semibold text-link">Chi tiết</summary>
      <CheckDetailsBody row={row} />
    </details>
  );
}

/** The lines of `detail_block` (without the disclosure). */
export function CheckDetailsBody({ row }: { row: DetailSource }) {
  const d = Detail.parse(row.detail);
  return (
    <div lang="en" className="mt-1 flex flex-col gap-1 text-foreground-body">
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
              <a href={`https://www.lovepop.com/products/${encodeURIComponent(h)}`} target="_blank" rel="noopener noreferrer" className="underline">
                {h}
              </a>
            </span>
          ))}
        </p>
      ) : null}
      {d.diff?.length ? (
        <p>
          Odoo → site:{' '}
          {d.diff.map(([op, a, b], i) =>
            op === 'equal' ? (
              <span key={i}>{a}</span>
            ) : (
              <span key={i}>
                {a ? <del>{a}</del> : null}
                {b ? <ins>{b}</ins> : null}
              </span>
            ),
          )}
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
