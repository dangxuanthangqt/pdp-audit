// Port of tests/test_web.py "Done / re-open" and "reviews": sign-off by product key, re-open on change, review state.
import { expect, it } from 'vitest';
import { checkResult } from '@/lib/checks/model';
import type { DbHandle } from '@/lib/db/client';
import { exec, one } from '../../helpers/memory-db';
import { portedModule } from '../../helpers/ported-module';
import { productRow, seededConn } from './web-test-setup';

const T = 'tests/test_web.py::';
const done = () => portedModule('lib/signoff/done.ts');
const reviews = () => portedModule('lib/signoff/reviews.ts');
const checkCollection = async (conn: DbHandle, handle: string) =>
  (await portedModule('lib/scan/check-collection.ts')).checkCollection(conn, handle);

it(`[py:${T}test_snapshot_diff_reads_like_the_spec]`, async () => {
  const conn = seededConn();
  const { snapshot } = await portedModule('lib/signoff/snapshot.ts');
  const { diff } = await portedModule('lib/signoff/diff.ts');
  const p = await productRow(conn, 'penguin');
  const old = snapshot(p);
  p.price = 24.0;
  p.image_urls = ['https://cdn/x/new1.jpg', 'https://cdn/x/new2.jpg'];
  p.odoo!.recipient = 'Any mom';
  const changes = diff(old, snapshot(p));
  expect(changes).toContain('price $19 → $24');
  expect(changes).toContain('2 images replaced');
  expect(changes.some((c) => c.startsWith('Odoo recipient'))).toBe(true);
});

it(`[py:${T}test_done_product_is_not_rechecked_until_it_changes]`, async () => {
  const conn = seededConn();
  const D = await done();
  await checkCollection(conn, 'xmas');
  D.markDone(conn, await productRow(conn, 'moose'), 'checked with Vi');
  expect(D.isDone(conn, 'LP16002')).toBe(true);
  exec(conn, "UPDATE check_results SET reason='old' WHERE handle='moose'");
  let run = await checkCollection(conn, 'xmas');
  expect(run.doneSkipped).toBe(1);
  expect(run.checked).toBe(2);
  expect(one(conn, "SELECT reason FROM check_results WHERE handle='moose' AND check_item='price'")!.reason).toBe('old');
  // content changes on the site → re-opened with a diff, and checked again
  exec(conn, "UPDATE products SET price=24 WHERE handle='moose'");
  run = await checkCollection(conn, 'xmas');
  expect(run.reopened).toEqual([['LP16002', ['price $30 → $24']]]);
  expect(D.isDone(conn, 'LP16002')).toBe(false);
  expect(run.checked).toBe(3);
  const so = D.signoffMap(conn)['LP16002']!;
  expect(so.reopen_diff).toEqual(['price $30 → $24']);
  expect(so.done_at).toBeTruthy();
});

it(`[py:${T}test_undo_done]`, async () => {
  const conn = seededConn();
  const D = await done();
  D.markDone(conn, await productRow(conn, 'tree'));
  D.undoDone(conn, 'LP16003');
  expect(D.isDone(conn, 'LP16003')).toBe(false);
});

it(`[py:${T}test_review_follows_product_and_flags_changed_result]`, async () => {
  const conn = seededConn();
  const R = await reviews();
  await checkCollection(conn, 'xmas');
  const st = one(conn, "SELECT status FROM check_results WHERE handle='moose' AND check_item='price'")!.status as string;
  R.setReview(conn, 'LP16002', 'price', { reviewStatus: 'NEEDS_FIX', autoStatus: st });
  R.setReview(conn, 'LP16002', 'price', { note: 'ask Vi' });
  const rv = R.reviewMap(conn, 'LP16002')['price']!;
  expect(rv.review_status).toBe('NEEDS_FIX');
  expect(rv.note).toBe('ask Vi');
  expect(rv.status_at_review).toBe(st);
  (await portedModule('lib/checks/save-results.ts')).saveResults(conn, 'moose', ['price'], [checkResult('price', 'PASS')]);
  const { productRows } = await portedModule('lib/views/product-view.ts');
  const row = productRows(conn, await productRow(conn, 'moose')).find((r) => r.item === 'price')!;
  expect(row.changed_since_review).toBe(true);
  expect(row.review_status).toBe('NEEDS_FIX');
  expect(() => R.setReview(conn, 'LP16002', 'price', { reviewStatus: 'MAYBE' })).toThrow();
});
