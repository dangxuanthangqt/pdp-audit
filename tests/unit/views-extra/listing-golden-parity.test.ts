// The batched collection listing (W2) against the Python tool on the golden snapshot (env PARITY_PYTHON_DB; skipped
// without it): the snapshot is migrated, then for holiday-card-packs (63 products) and holiday-cards (1,240) the product
// order, every row's status and review, the FAIL / MANUAL / NO_REFERENCE counts and the listing under six filters must
// equal what Python's views.collection_view produced (tests/fixtures/golden/listing-golden.json, written by
// scripts/python/export-listing-golden.py from the same snapshot).
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeHandle, openDatabase, type DbHandle } from '@/lib/db/client';
import { migrateFromPython } from '@/lib/migrate/run-migration';
import { collectionView } from '@/lib/views/collection-view';
import { DEFAULT_FILTERS } from '@/lib/views/filters';
import { collectionProducts } from '@/lib/views/product-view';
import type { Filters } from '@/lib/views/types';

type Row = [item: string, status: string, review: string];
interface Variant {
  total: number; done: number; with_issues: number; shown_count: number; page: number; pages: number; configs: string[];
  grid_only: number; shopify_only: number; page_handles: string[]; page_shown_items: string[][];
}
interface Golden {
  source_snapshot_sha256: string;
  collections: Record<string, {
    order_sha256: string; order: string[]; row_status_counts: Record<string, number>; item_status_counts: [string, string, number][];
    rows_sha256: string; rows: [string, Row[]][] | null; all_pass_keys_sha256: string; all_pass_count: number;
    variants: Record<string, Variant>;
  }>;
}

const src = process.env.PARITY_PYTHON_DB?.trim();
const golden = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../fixtures/golden/listing-golden.json'), 'utf8')) as Golden;
const sha = (text: string | Buffer) => createHash('sha256').update(text).digest('hex');
const VARIANT_FILTERS: Record<string, Partial<Filters>> = {
  default: {}, issues: { issues: true }, price_fail: { area: 'price', status: 'FAIL' }, review_blank: { review: 'blank' },
  name_spelling_manual: { item: 'name_spelling', status: 'MANUAL' }, show_done_page_2: { show_done: true, page: 2 },
};

describe.skipIf(!src)('collection listing vs Python on the golden snapshot', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-listing-golden-'));
  let h: DbHandle;
  beforeAll(() => {
    expect(sha(fs.readFileSync(src!)), 'PARITY_PYTHON_DB must be the snapshot listing-golden.json was exported from').toBe(golden.source_snapshot_sha256);
    migrateFromPython({ from: src!, to: path.join(dir, 'pdp-audit.db'), httpCache: false });
    h = openDatabase(path.join(dir, 'pdp-audit.db'));
  }, 120_000);
  afterAll(() => {
    closeHandle(h);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  for (const handle of Object.keys(golden.collections)) {
    const want = golden.collections[handle]!;

    it(`${handle}: product order, every row status and review, FAIL / MANUAL / NO_REFERENCE counts`, () => {
      const products = collectionProducts(h, handle);
      const order = products.map((p) => p.handle);
      const rows = products.map((p): [string, Row[]] => [p.handle, p.rows.map((r): Row => [r.item, r.status, r.review_status])]);
      if (want.rows) expect(rows).toEqual(want.rows);
      expect(order.slice(0, want.order.length)).toEqual(want.order);
      expect(sha(JSON.stringify(order))).toBe(want.order_sha256);
      const counts: Record<string, number> = {};
      const byItem = new Map<string, number>();
      for (const [, rs] of rows) for (const [item, status] of rs) {
        counts[status] = (counts[status] ?? 0) + 1;
        byItem.set(`${item}|${status}`, (byItem.get(`${item}|${status}`) ?? 0) + 1);
      }
      expect(counts).toEqual(want.row_status_counts);
      expect([...byItem].map(([k, n]) => [...k.split('|'), n]).sort((a, b) => String(a).localeCompare(String(b))))
        .toEqual([...want.item_status_counts].sort((a, b) => String(a).localeCompare(String(b))));
      expect(sha(JSON.stringify(rows))).toBe(want.rows_sha256);
    }, 60_000);

    it(`${handle}: the listing under six filters (counts, page, products of the page, scoped rows, all-PASS keys)`, () => {
      for (const [name, over] of Object.entries(VARIANT_FILTERS)) {
        const v = collectionView(h, handle, { ...DEFAULT_FILTERS, ...over });
        const w = want.variants[name]!;
        expect([name, { total: v.total, done: v.done, with_issues: v.with_issues, shown_count: v.shown_count, page: v.page, pages: v.pages,
          configs: v.configs, grid_only: v.grid_only, shopify_only: v.shopify_only }])
          .toEqual([name, { total: w.total, done: w.done, with_issues: w.with_issues, shown_count: w.shown_count, page: w.page, pages: w.pages,
            configs: w.configs, grid_only: w.grid_only, shopify_only: w.shopify_only }]);
        expect([name, v.products.map((p) => p.handle)]).toEqual([name, w.page_handles]);
        expect([name, v.products.slice(0, 5).map((p) => (p.shown_rows ?? p.rows).map((r) => r.item))]).toEqual([name, w.page_shown_items]);
        if (name === 'default') {
          expect(v.all_pass_keys).toHaveLength(want.all_pass_count);
          expect(sha(JSON.stringify(v.all_pass_keys))).toBe(want.all_pass_keys_sha256);
        }
      }
    }, 60_000);
  }
});
