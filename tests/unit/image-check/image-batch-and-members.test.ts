// Port of tests/test_image_desc.py (docs/business-rules/IMAGE_DESC_CHECK.md): image batch, manifest, offline members,
// sized URLs, sentiment filter.
import fs from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { noSleep } from '../../helpers/http-fakes';
import { all, exec, one } from '../../helpers/memory-db';
import { portedModule } from '../../helpers/ported-module';
import { fakeCdn, imageConn, productRow } from './image-check-test-setup';

const T = 'tests/test_image_desc.py::';
const manifest = () => portedModule('lib/image-check/manifest.ts');
type Entry = Record<string, unknown> & { handle: string; images: string[]; same_as: Record<string, string>; image_errors: string[] };

it(`[py:${T}test_batch_downloads_resized_images_and_writes_manifest]`, async () => {
  const { conn, batchRoot } = imageConn();
  const { buildBatch, batchDir } = await manifest();
  const seen: string[] = [];
  const m = await buildBatch(conn, 'xmas', { fetch: fakeCdn(seen), sleep: noSleep, batchRoot });
  const products = m.products as Entry[];
  expect(products.map((e) => e.handle)).toEqual(['penguin', 'moose', 'tree']);
  for (const u of seen) expect(u).toContain('width=600'); // Vi 2026-11-30: 600 px to save tokens
  expect(m.width).toBe(600);
  expect(products[0]!.images[0]).toContain('w600');
  // the fake CDN returns the same bytes for every image: only the first is unique, the rest point to it
  expect(m.unique_images).toBe(1);
  expect(m.images).toBe(5);
  const first = products[0]!.images[0];
  for (const e of products) for (const v of Object.values(e.same_as)) expect(v).toBe(first);
  const tree = products.find((e) => e.handle === 'tree')!;
  expect(tree.images[0]!.endsWith('01.png')).toBe(true);
  expect(tree.configuration).toBe('Lovepop Card');
  expect(tree.personalize_option).toBeNull(); // PDP page not read in this fixture
  const moose = products.find((e) => e.handle === 'moose')!;
  expect(moose.images.length).toBe(1);
  expect(moose.image_errors[0]).toContain('HTTP 404');
  const written = JSON.parse(fs.readFileSync(path.join(batchDir('xmas', batchRoot), 'manifest.json'), 'utf8')) as { products: Entry[] };
  const { contentFingerprint } = await portedModule('lib/image-check/fingerprint.ts');
  expect(written.products[0]!.fingerprint).toBe(contentFingerprint(await productRow(conn, 'penguin')));
  // second run reuses the files already downloaded
  seen.length = 0;
  await buildBatch(conn, 'xmas', { recheck: true, fetch: fakeCdn(seen), sleep: noSleep, batchRoot });
  for (const u of seen) expect(u).toContain('moose2');
});

it(`[py:${T}test_manifest_carries_personalize_option]`, async () => {
  const { conn, batchRoot } = imageConn();
  (await portedModule('lib/scan/product-store.ts')).updateProductHtml(conn, 'penguin',
    { flash_sale: false, flash_sale_metafield: null, metafields: {}, personalize: true }, '2026-11-26T10:00:00');
  const m = await (await manifest()).buildBatch(conn, 'xmas', { handles: ['penguin'], fetch: fakeCdn([]), sleep: noSleep, batchRoot });
  expect((m.products as Entry[])[0]!.personalize_option).toBe(true);
});

it(`[py:${T}test_offline_members_use_constructor_and_local_catalog]`, async () => {
  const { conn } = imageConn();
  const ids: string[] = [];
  const sf = {
    constructorBrowse: async (cid: string) => {
      ids.push(cid);
      return ['tree', 'unknown-product', 'penguin', 'tree'].map((h) => ({ data: { url: `/products/${h}` } }));
    },
  };
  const { membersOffline } = await portedModule('lib/scan/members-offline.ts');
  const s = await membersOffline(conn, sf, 'xmas');
  expect(ids).toEqual(['xmas']);
  expect(s.products).toBe(2);
  expect(s.htmlErrors[0]).toContain('unknown-product');
  const rows = all(conn, "SELECT handle, source FROM collection_products WHERE collection='xmas' ORDER BY position");
  expect(rows.map((r) => [r.handle, r.source])).toEqual([['tree', 'grid'], ['penguin', 'grid']]);
  const col = one(conn, "SELECT constructor_id, grid_error FROM collections WHERE handle='xmas'")!;
  expect(col.constructor_id).toBe('xmas');
  expect(col.grid_error).toContain('Read offline');
  await membersOffline(conn, sf, 'xmas', 'holiday-savings');
  expect(ids[ids.length - 1]).toBe('holiday-savings');
});

it(`[py:${T}test_sized_replaces_existing_width]`, async () => {
  const { sized } = await manifest();
  expect(sized('https://cdn/x.jpg?v=1&width=240')).toBe('https://cdn/x.jpg?v=1&width=600');
  expect(sized('https://cdn/x.jpg', 1024)).toBe('https://cdn/x.jpg?width=1024');
});

it(`[py:${T}test_only_sentiment_filter]`, async () => {
  const { conn } = imageConn();
  exec(conn, "UPDATE odoo_products SET data=json_set(data, '$.product_configuration', 'Lovepop & Sentiment Card') WHERE sku='LP16003'");
  const { selectProducts } = await portedModule('lib/image-check/select.ts');
  expect(selectProducts(conn, 'xmas', { onlySentiment: true })[0].map((p) => p.handle)).toEqual(['tree']);
  expect(selectProducts(conn, 'xmas', { noSentiment: true })[0].map((p) => p.handle)).toEqual(['penguin', 'moose']);
});
