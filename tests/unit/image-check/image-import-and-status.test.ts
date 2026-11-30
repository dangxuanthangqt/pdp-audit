// Port of tests/test_image_desc.py: selection skips, import of results.json, stale results, skipped configurations.
import { expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { IMAGE_ITEM } from '@/lib/domain/check-items';
import { exec, scalar } from '../../helpers/memory-db';
import { portedModule } from '../../helpers/ported-module';
import { imageConn, productRow, result, writeResults } from './image-check-test-setup';

const T = 'tests/test_image_desc.py::';
const imports = () => portedModule('lib/image-check/import.ts');
const importResults = async (conn: DbHandle, file: string) => (await imports()).importResults(conn, file);
const imageRow = async (conn: DbHandle, handle: string) =>
  (await portedModule('lib/views/product-view.ts')).productRows(conn, await productRow(conn, handle)).find((r) => r.item === IMAGE_ITEM)!;

it(`[py:${T}test_batch_skips_done_checked_and_unaudited_configurations]`, async () => {
  const { conn, batchRoot } = imageConn();
  (await portedModule('lib/signoff/done.ts')).markDone(conn, await productRow(conn, 'tree'));
  await importResults(conn, await writeResults(batchRoot, [await result('penguin', 'LP16001')]));
  exec(conn, "UPDATE odoo_products SET data=json_set(data, '$.product_configuration', 'Subscription Pack') WHERE sku='LP16002'");
  const { selectProducts } = await portedModule('lib/image-check/select.ts');
  const [products, skipped] = selectProducts(conn, 'xmas');
  expect(products).toEqual([]);
  expect(skipped).toEqual({ done: 1, configuration: 1, already_checked: 1, no_images: 0 });
  expect(selectProducts(conn, 'xmas', { recheck: true })[0].map((p) => p.handle)).toEqual(['penguin']);
});

it(`[py:${T}test_import_shows_result_and_goes_pending_when_content_changes]`, async () => {
  const { conn, batchRoot } = imageConn();
  const bad = await result('moose', 'LP16002', 'FAIL', { subject_match: { status: 'FAIL', reason: 'Title says moose, images show a bear' } });
  const res = await importResults(conn, await writeResults(batchRoot, [await result('penguin', 'LP16001'), bad]));
  expect(res.counts).toEqual({ PASS: 1, FAIL: 1, MANUAL: 0 });
  let row = await imageRow(conn, 'moose');
  expect(row.status).toBe('FAIL');
  expect(row.reason).toBe('see checks');
  expect(row.detail.image_checks).toContainEqual({ label: 'Subject', status: 'FAIL', reason: 'Title says moose, images show a bear' });
  // a new image on the site makes the stored result out of date
  exec(conn, "UPDATE products SET image_urls=? WHERE handle='moose'", JSON.stringify(['https://cdn/x/other.jpg']));
  row = await imageRow(conn, 'moose');
  expect(row.status).toBe('PENDING');
  expect(row.reason).toContain('changed since the image check');
  expect(row.reason).toContain('(was FAIL)');
  expect((await portedModule('lib/image-check/status.ts')).needsCheck(conn, await productRow(conn, 'moose'))).toBe(true);
  const { imagePendingHandles } = await portedModule('lib/views/image-row.ts');
  expect(imagePendingHandles(conn, ['penguin', 'moose', 'tree'])).toEqual(new Set(['moose', 'tree']));
});

it(`[py:${T}test_import_rejects_bad_files_and_stores_nothing]`, async () => {
  const { conn, batchRoot } = imageConn();
  const bad = [
    await result('no-such-product', 'X'),
    await result('penguin', 'LP16001', 'PASS', { cover_text_match: { status: 'MANUAL', reason: 'too small' } }),
    await result('moose', 'LP16002', 'FAIL', { subject_match: { status: 'FAIL', reason: '' } }),
    { ...(await result('tree', 'LP16003')), checks: { product_type_match: { status: 'OK' } } },
  ];
  const { ImportProblem } = await imports();
  const err = await importResults(conn, await writeResults(batchRoot, bad)).then(() => null, (e: unknown) => e);
  expect(err).toBeInstanceOf(ImportProblem);
  const msg = String((err as Error).message);
  expect(msg).toContain('unknown handle');
  expect(msg).toContain('overall is PASS but the checks give MANUAL');
  expect(msg).toContain('without a reason');
  expect(msg).toContain('missing check(s)');
  expect(msg).toContain('status must be one of');
  expect(scalar(conn, 'SELECT COUNT(*) FROM image_checks')).toBe(0);
});

it(`[py:${T}test_skipped_configuration_row_and_dashboard]`, async () => {
  const { conn, batchRoot } = imageConn();
  exec(conn, "UPDATE odoo_products SET data=json_set(data, '$.product_configuration', 'Service-SAS') WHERE sku='LP16003'");
  expect((await imageRow(conn, 'tree')).status).toBe('SKIPPED');
  await importResults(conn, await writeResults(batchRoot, [await result('penguin', 'LP16001')]));
  const { RuleProvider } = await portedModule('lib/season/holiday-providers.ts');
  const d = await (await portedModule('lib/views/dashboard.ts')).dashboard(conn, { providers: [new RuleProvider()] });
  const col = d.collections.find((c) => c.handle === 'xmas')!;
  expect(col.pending).toBe(1); // moose only: penguin checked, tree not audited
});
