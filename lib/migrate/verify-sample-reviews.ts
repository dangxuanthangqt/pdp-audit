// Proof that migrated reviews show on the right product: a deterministic sample of source reviews (sha1 order) is
// looked up through the real read model (product rows of the product whose key matches) and compared.

import { createHash } from 'node:crypto';
import type Database from 'better-sqlite3';
import type { DbHandle } from '@/lib/db/client';
import { SEASON_ITEM } from '@/lib/domain/check-items';
import { productRow } from '@/lib/scan/product-store';
import { productRows } from '@/lib/views/product-view';

export interface SampleResult {
  checked: number;
  ok: number;
  failures: string[];
}

interface SourceReview {
  product_key: string;
  check_item: string;
  review_status: string | null;
  note: string | null;
}

const sha1 = (s: string): string => createHash('sha1').update(s, 'utf8').digest('hex');

export function verifySampleReviews(src: Database.Database, h: DbHandle, size = 20): SampleResult {
  const all = src.prepare('SELECT product_key, check_item, review_status, note FROM reviews').all() as SourceReview[];
  const sample = all.map((r) => ({ r, k: sha1(`${r.product_key}\u0000${r.check_item}`) }))
    .sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0)).slice(0, size).map((x) => x.r);
  const handlesOf = h.sqlite.prepare("SELECT handle FROM products WHERE COALESCE(NULLIF(sku, ''), handle) = ? ORDER BY handle");
  const out: SampleResult = { checked: sample.length, ok: 0, failures: [] };
  for (const r of sample) {
    const handles = (handlesOf.all(r.product_key) as { handle: string }[]).map((x) => x.handle);
    const label = `${r.product_key} / ${r.check_item}`;
    if (!handles.length) {
      out.failures.push(`${label}: no product with this key`);
      continue;
    }
    const bad = handles.filter((handle) => {
      const prod = productRow(h, handle);
      const row = prod && productRows(h, prod, null, r.check_item === SEASON_ITEM ? 'season' : null).find((x) => x.item === r.check_item);
      return !row || row.review_status !== (r.review_status ?? '') || row.note !== (r.note ?? '');
    });
    if (bad.length) out.failures.push(`${label}: not shown as in the source on ${bad.join(', ')}`);
    else out.ok++;
  }
  return out;
}
