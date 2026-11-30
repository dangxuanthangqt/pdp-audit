// Port of tests/test_data.py: Odoo loaded once per file, scan joins Odoo and detects Flash Sale, catalog refresh.
import { expect, it } from 'vitest';
import { FakeOdoo, ODOO, PDP_FLASH, PDP_PLAIN, shopProduct as product } from '../../helpers/builders';
import { exec, one, openMemoryDb } from '../../helpers/memory-db';
import { portedModule } from '../../helpers/ported-module';
import { storefront } from './scan-storefront-fakes';

const T = 'tests/test_data.py::';
const odooLoad = () => portedModule('lib/scan/odoo-load.ts');
const scan = () => portedModule('lib/scan/scan-collection.ts');
const rows = async (conn: ReturnType<typeof openMemoryDb>, h: string) => (await portedModule('lib/scan/product-store.ts')).collectionRows(conn, h);

it(`[py:${T}test_odoo_loaded_once_per_file]`, async () => {
  const conn = openMemoryDb();
  const { loadOdoo, odooSummary } = await odooLoad();
  const src = new FakeOdoo(ODOO);
  expect((await loadOdoo(conn, src)).reloaded).toBe(true);
  expect((await loadOdoo(conn, src)).reloaded).toBe(false);
  src.date = '2026-11-12T09:00:00'; // Vi dropped a newer export
  expect((await loadOdoo(conn, src)).reloaded).toBe(true);
  expect(src.loads).toBe(2);
  expect(odooSummary(conn).active_online).toBe(3);
});

it(`[py:${T}test_scan_collection_joins_and_detects_flash_sale]`, async () => {
  const conn = openMemoryDb();
  await (await odooLoad()).loadOdoo(conn, new FakeOdoo(ODOO));
  const prods = [product('b-card', 'LP1'), product('woodland-pack', 'VB2', '129.00', '201.00'), product('sub', 'SUB'),
    product('ghost', 'LP999', '13.00', '0.00', 2)];
  const sf = await storefront(prods, { 'b-card': PDP_PLAIN, 'woodland-pack': PDP_FLASH, sub: PDP_PLAIN });
  const s = await (await scan()).scanCollection(conn, sf, 'holiday');
  expect(s.products).toBe(4);
  expect(s.inOdoo).toBe(3);
  expect(s.flashSale).toEqual(['woodland-pack']);
  expect(s.notInOdoo).toEqual(['ghost (LP999)']);
  expect(s.multiVariant).toEqual(['ghost']);
  expect(s.skippedConfig).toBe(1);
  expect(s.htmlErrors.length).toBe(1); // ghost PDP 404
  const r = await rows(conn, 'holiday');
  expect(r.map((x) => x.handle)).toEqual(['b-card', 'woodland-pack', 'sub', 'ghost']); // page order kept
  expect(r[1]!.flash_sale).toBe(true); // Python: rows[1]["flash_sale"] == 1
  expect(r[1]!.compare_at_price).toBe(201.0);
  expect(r[0]!.odoo!.product_configuration).toBe('Lovepop Card');
});

it(`[py:${T}test_catalog_refresh_keeps_pdp_fields_and_reviews]`, async () => {
  const conn = openMemoryDb();
  await (await odooLoad()).loadOdoo(conn, new FakeOdoo(ODOO));
  const prods = [product('woodland-pack', 'VB2', '129.00', '201.00')];
  const sf = await storefront(prods, { 'woodland-pack': PDP_FLASH });
  const { scanCollection } = await scan();
  await scanCollection(conn, sf, 'holiday');
  exec(conn, "INSERT INTO reviews(product_key, check_item, review_status, note) VALUES('VB2','price','OK','fine')");
  await (await portedModule('lib/scan/catalog.ts')).refreshCatalog(conn, sf); // JSON-only refresh must not wipe the Flash Sale flag
  expect(one(conn, "SELECT flash_sale FROM products WHERE handle='woodland-pack'")!.flash_sale).toBe(1);
  await scanCollection(conn, await storefront(prods, { 'woodland-pack': PDP_PLAIN }), 'holiday'); // rescan, badge gone
  expect(one(conn, "SELECT flash_sale FROM products WHERE handle='woodland-pack'")!.flash_sale).toBe(0);
  expect(one(conn, "SELECT note FROM reviews WHERE product_key='VB2'")!.note).toBe('fine');
});

it(`[py:${T}test_collection_rescan_replaces_membership]`, async () => {
  const conn = openMemoryDb();
  await (await odooLoad()).loadOdoo(conn, new FakeOdoo(ODOO));
  const { scanCollection } = await scan();
  await scanCollection(conn, await storefront([product('a', 'LP1'), product('b', 'VB2')], {}), 'c', { fetchPdp: false });
  await scanCollection(conn, await storefront([product('b', 'VB2')], {}), 'c', { fetchPdp: false });
  expect((await rows(conn, 'c')).map((r) => r.handle)).toEqual(['b']);
});
