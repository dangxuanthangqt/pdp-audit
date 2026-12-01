// With the golden Python audit.db (env PARITY_PYTHON_DB, as the parity suite): the production path DB row → snapshot
// → Python types reproduces the stored fingerprints. 742/742 image-check fingerprints and the 20 real Done snapshots
// of signoff-fingerprints.jsonl. Skipped where the snapshot is not available (CI, fresh clones).
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { openPythonDb, pythonTypesOfJson, readOdooRecords, toProductRecord, type PythonProductRow } from '@/lib/migrate/python-db-reader';
import { fingerprint, storedSnapshotText } from '@/lib/signoff/fingerprint';
import { contentFingerprint } from '@/lib/image-check/fingerprint';
import { snapshot, typeSnapshot } from '@/lib/signoff/snapshot';

const GOLDEN = path.join(process.cwd(), 'tests', 'fixtures', 'golden');
const dbFile = process.env.PARITY_PYTHON_DB?.trim();

describe.skipIf(!dbFile)('fingerprints from the golden Python audit.db', () => {
  const db = dbFile ? openPythonDb(dbFile) : null;
  afterAll(() => db?.close()); // also deletes the private copy of the snapshot
  const odoo = db ? readOdooRecords(db).records : new Map();
  const row = (handle: string) => db!.prepare('SELECT * FROM products WHERE handle=?').get(handle) as PythonProductRow | undefined;

  it('742/742 image-check fingerprints recompute from the product rows', () => {
    const expected = JSON.parse(fs.readFileSync(path.join(GOLDEN, 'image-fingerprint-expected.json'), 'utf8')) as {
      fingerprints: Record<string, string>; total: number;
    };
    const stored = db!.prepare('SELECT handle, result FROM image_checks ORDER BY handle').all() as { handle: string; result: string }[];
    let match = 0;
    const mismatches: string[] = [];
    for (const r of stored) {
      const fp = (JSON.parse(r.result || '{}') as { fingerprint?: string }).fingerprint;
      const p = row(r.handle);
      const computed = p ? contentFingerprint(toProductRecord(p, odoo)) : null;
      if (computed === fp && fp === expected.fingerprints[r.handle]) match++;
      else mismatches.push(r.handle);
    }
    expect(mismatches).toEqual([]);
    expect([stored.length, match]).toEqual([742, expected.total]);
  });

  it('the 20 real Done snapshots: DB row + odoo data_types → same json.dumps text and sha256', () => {
    const cases = fs.readFileSync(path.join(GOLDEN, 'signoff-fingerprints.jsonl'), 'utf8').split('\n').filter(Boolean)
      .map((l) => JSON.parse(l) as { id: string; sha256: string; stored_snapshot_text: string }).filter((c) => c.id.startsWith('real-'));
    expect(cases.length).toBe(20);
    const dataOf = db!.prepare('SELECT data FROM odoo_products WHERE sku=?');
    for (const c of cases) {
      const prod = toProductRecord(row(c.id.slice('real-'.length))!, odoo);
      const text = prod.sku ? (dataOf.get(prod.sku) as { data: string } | undefined)?.data : undefined;
      const typed = typeSnapshot(snapshot(prod), text ? pythonTypesOfJson(text) : {}, prod.sku);
      expect(fingerprint(typed), c.id).toBe(c.sha256);
      expect(storedSnapshotText(typed), c.id).toBe(c.stored_snapshot_text);
    }
  });
});
