// image_checks.fingerprint after the cutover copy: the fingerprint Python recorded inside the result when it has one
// (a result that was already out of date in Python stays out of date), else recomputed with lib/image-check/fingerprint
// from the product as migrated (a result older than fingerprints then goes stale on the next content change; Python
// never marks such a result stale: docs/decisions/python-deviations.md).
import path from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { closeHandle, openDatabase } from '@/lib/db/client';
import { contentFingerprint } from '@/lib/image-check/fingerprint';
import { migrateFromPython } from '@/lib/migrate/run-migration';
import { productRow } from '@/lib/scan/product-store';
import { imageNeedsCheck } from '@/lib/signoff/image-staleness';
import { exec, one } from '../../helpers/memory-db';
import { makePythonAuditDb } from '../migrate-extra/python-audit-db';

const cleanups: (() => void)[] = [];
afterEach(() => cleanups.splice(0).forEach((c) => c()));

it('keeps the fingerprint of the result, recomputes it only for a result without one', () => {
  const py = makePythonAuditDb(`INSERT INTO image_checks VALUES ('tree', '{"status": "FAIL", "summary": "x"}', '2026-11-20T10:00:00', 'claude');`);
  cleanups.push(py.cleanup);
  const to = path.join(py.dir, 'app', 'pdp-audit.db');
  migrateFromPython({ from: py.file, to, httpCache: false });
  const h = openDatabase(to);
  try {
    const tree = productRow(h, 'tree')!;
    expect(one(h, "SELECT fingerprint FROM image_checks WHERE handle='tree'")).toEqual({ fingerprint: contentFingerprint(tree) });
    expect(one(h, "SELECT fingerprint FROM image_checks WHERE handle='moose'")).toEqual({ fingerprint: '0123456789abcdef' });
    expect(imageNeedsCheck(h.db, productRow(h, 'moose')!)).toBe(true); // already stale in Python
    expect(imageNeedsCheck(h.db, tree)).toBe(false);
    exec(h, "UPDATE products SET title='Tree, renamed' WHERE handle='tree'");
    expect(imageNeedsCheck(h.db, productRow(h, 'tree')!)).toBe(true);
  } finally {
    closeHandle(h);
  }
  const again = migrateFromPython({ from: py.file, to, httpCache: false });
  expect(again.tables.find((t) => t.table === 'image_checks')).toMatchObject({ inserted: 0, updated: 0, unchanged: 2 });
});
