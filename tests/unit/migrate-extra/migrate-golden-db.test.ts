// The real migration on the golden Python audit.db snapshot (env PARITY_PYTHON_DB; skipped without it): the counts of
// the phase-06 success criteria, 0 unmapped rows, 20/20 sample reviews on the right product, an idempotent second run,
// the source untouched, and the migrated read models consistent with the Python data.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { closeHandle, openDatabase } from '@/lib/db/client';
import { migrateFromPython, type MigrationReport } from '@/lib/migrate/run-migration';
import { productRow } from '@/lib/scan/product-store';
import { imageNeedsCheck } from '@/lib/signoff/image-staleness';
import { imagePendingHandles } from '@/lib/views/image-row';

const src = process.env.PARITY_PYTHON_DB?.trim();
const sha = (f: string) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');

describe.skipIf(!src)('migration of the golden audit.db', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-migrate-golden-'));
  const to = path.join(dir, 'pdp-audit.db');
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
  let first: MigrationReport;

  it('copies reviews 271, image checks 742, bubbles 24 and every product, collection and Odoo row', () => {
    const before = sha(src!);
    first = migrateFromPython({ from: src!, to, httpCache: false });
    const t = Object.fromEntries(first.tables.map((x) => [x.table, x]));
    expect([t.reviews!.source, t.reviews!.after]).toEqual([271, 271]);
    expect([t.image_checks!.source, t.image_checks!.after]).toEqual([742, 742]);
    expect([t.collection_children!.source, t.collection_children!.after]).toEqual([24, 24]);
    for (const name of ['products', 'collections', 'odoo_products', 'collection_products', 'check_results', 'holidays']) {
      expect([name, t[name]!.after]).toEqual([name, t[name]!.source]);
    }
    expect(first.unmapped).toEqual([]);
    expect(first.sample).toEqual({ checked: 20, ok: 20, failures: [] });
    expect(sha(src!)).toBe(before);
  }, 60_000);

  it('a second run changes nothing', () => {
    const again = migrateFromPython({ from: src!, to, httpCache: false });
    for (const x of again.tables) expect([x.table, x.inserted, x.updated]).toEqual([x.table, 0, 0]);
  }, 60_000);

  it('image staleness of the migrated rows: the batched pending set equals the per-product rule', () => {
    const h = openDatabase(to);
    try {
      const handles = (h.sqlite.prepare('SELECT DISTINCT handle FROM collection_products ORDER BY handle LIMIT 1500').all() as { handle: string }[]).map((r) => r.handle);
      const slow = new Set(handles.filter((x) => {
        const p = productRow(h, x);
        return p !== null && !['Subscription Pack', 'Service-Other', 'Service-SAS', 'Unassigned', 'Other (Do Not Use)', 'Not Applicable']
          .includes(p.odoo?.product_configuration ?? '') && imageNeedsCheck(h.db, p);
      }));
      expect(imagePendingHandles(h, handles)).toEqual(slow);
      const checked = (h.sqlite.prepare('SELECT handle FROM image_checks').all() as { handle: string }[]).map((r) => r.handle);
      expect(checked.filter((x) => { const p = productRow(h, x); return p && imageNeedsCheck(h.db, p); })).toEqual([]); // 742 fresh
    } finally {
      closeHandle(h);
    }
  }, 60_000);
});
