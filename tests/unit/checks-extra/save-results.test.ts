// runner.save_results: replaces the given items of one handle, keyed by (handle, check_item), basis/detail as Python
// json.dumps(ensure_ascii=False) text.
import { afterEach, expect, it } from 'vitest';
import { checkResult, FAIL, MANUAL, PASS } from '@/lib/checks/model';
import { saveAreaResults, saveResults } from '@/lib/checks/save-results';
import { closeHandle, type DbHandle } from '@/lib/db/client';
import { all, one, openMemoryDb } from '../../helpers/memory-db';

let h: DbHandle;
afterEach(() => closeHandle(h));

const rows = (handle: string) => all(h, 'SELECT check_item, status, reason, basis, detail FROM check_results WHERE handle=? ORDER BY check_item', handle);

it('stores every field and the Python JSON text of basis and detail', () => {
  h = openMemoryDb();
  saveResults(h, 'moose', ['price', 'name_spelling'], [
    checkResult('price', FAIL, 'Expected $19', { site_value: '$30', rule_text: 'Plushpop Card · standard · non-license = $19', basis: ['License: none', 'Größe: 1'] }),
    checkResult('name_spelling', MANUAL, "Possible typo: 'Cafe'", { detail: { words: ['Café'], n: 1 } }),
  ]);
  const r = one(h, "SELECT * FROM check_results WHERE handle='moose' AND check_item='price'")!;
  expect([r.status, r.reason, r.site_value, r.rule_text]).toEqual([FAIL, 'Expected $19', '$30', 'Plushpop Card · standard · non-license = $19']);
  expect(r.basis).toBe('["License: none", "Größe: 1"]');
  expect(r.checked_at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/);
  expect(one(h, "SELECT detail FROM check_results WHERE check_item='name_spelling'")!.detail).toBe('{"words": ["Café"], "n": 1}');
});

it('replaces only the given items of that handle', () => {
  h = openMemoryDb();
  saveResults(h, 'a', ['price', 'odoo_msrp'], [checkResult('price', FAIL), checkResult('odoo_msrp', PASS)]);
  saveResults(h, 'a', ['desc_present'], [checkResult('desc_present', MANUAL)]);
  saveResults(h, 'b', ['price'], [checkResult('price', PASS)]);
  saveResults(h, 'a', ['price', 'odoo_msrp'], [checkResult('price', PASS)]); // odoo_msrp gone, desc_present kept
  expect(rows('a').map((r) => [r.check_item, r.status])).toEqual([['desc_present', MANUAL], ['price', PASS]]);
  expect(rows('b').map((r) => r.status)).toEqual([PASS]);
});

it('stores a whole area in one transaction and works inside an outer transaction', () => {
  h = openMemoryDb();
  const products = [{ handle: 'x' }, { handle: 'y' }];
  h.db.transaction(() => {
    saveAreaResults(h, ['price'], products.map((p) => [p, [checkResult('price', PASS)]] as const));
    saveResults(h, 'x', ['price'], [checkResult('price', FAIL)]);
  });
  expect(all(h, 'SELECT handle, status FROM check_results ORDER BY handle')).toEqual([{ handle: 'x', status: FAIL }, { handle: 'y', status: PASS }]);
});

it('rolls back the delete when an insert fails', () => {
  h = openMemoryDb();
  saveResults(h, 'a', ['price'], [checkResult('price', PASS)]);
  const bad = { ...checkResult('price', PASS), status: null as unknown as 'PASS' }; // status NOT NULL
  expect(() => saveResults(h, 'a', ['price'], [bad])).toThrow();
  expect(rows('a').map((r) => r.status)).toEqual([PASS]);
});
