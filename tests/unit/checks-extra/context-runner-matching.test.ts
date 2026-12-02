// lib/checks/context.ts (runner.py build_*), runner.ts and lib/matching on small hand-made catalogs. The whole
// catalog is proven against Python by tests/parity; these pin the edge paths.
import { expect, it } from 'vitest';
import { buildCheckers, buildNameIndex, buildPeerIndex, type CatalogInput, type CatalogRow } from '@/lib/checks/context';
import { MANUAL, PASS, SKIPPED } from '@/lib/checks/model';
import { checkProduct, ITEMS_BY_AREA, runChecks, statusCounts } from '@/lib/checks/runner';
import { AUTO_CHECK_ITEMS, N_DUPLICATE, PRICE } from '@/lib/domain/check-items';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import { joinSiteOdoo, odooForSku } from '@/lib/matching/join-site-odoo';
import { isAuditSkipped } from '@/lib/matching/skip-list';
import { currentSkipConfigurations } from '@/lib/rules/skip-configurations';

const REFRESHED = '2026-11-17T14:21:17';
const odoo = (sku: string, cfg: string, extra: Partial<OdooProduct> = {}): OdooProduct =>
  ({ sku, product_configuration: cfg, retail_price: 24, license_name: 'Not Applicable', shopify_status: 'Active', ...extra });
const row = (handle: string, sku: string | null, price: number | null, extra: Partial<CatalogRow> = {}): CatalogRow & { odoo: null } =>
  ({ handle, sku, title: `${handle} Centerpiece`, price, variant_count: 1, flash_sale: false, last_seen_at: REFRESHED, odoo: null, ...extra });

function catalog(rows: CatalogRow[], refreshed: string | null = REFRESHED): CatalogInput {
  const map = new Map<string, OdooProduct>([
    ['CP1', odoo('CP1', 'Centerpiece', { unit_count: 1 })], ['CP2', odoo('CP2', 'Centerpiece', { unit_count: 1 })],
    ['CP3', odoo('CP3', 'Centerpiece', { unit_count: 1 })], ['SUB', odoo('SUB', 'Subscription Pack')],
  ]);
  return { odoo: map, products: rows, catalogRefreshedAt: refreshed };
}

it('peer and name indexes need the catalog index (catalog_refreshed_at), like Python', () => {
  const input = catalog([row('a', 'CP1', 24)], null);
  const { price, name } = buildCheckers(input);
  expect(price.peers!.ready).toBe(false);
  expect(name.index!.ready).toBe(false);
  const p = { ...row('a', 'CP1', 24), odoo: input.odoo.get('CP1')! };
  const rs = Object.fromEntries(checkProduct(buildCheckers(input), p).map((r) => [r.check_item, r]));
  expect(rs[PRICE]!.status).toBe(MANUAL);
  expect(rs[PRICE]!.reason).toBe("Catalog index missing – run 'refresh-catalog' to compare with peer prices");
  expect(rs[N_DUPLICATE]!.reason).toBe("Catalog index missing – run 'refresh-catalog'");
});

it('peer index leaves out Flash Sale, multi-variant, stale, off-Odoo-price and skipped products', () => {
  const input = catalog([
    row('a', 'CP1', 24), row('b', 'CP2', 24), row('c', 'CP3', 39, { flash_sale: true }), row('d', 'CP3', 24, { variant_count: 2 }),
    row('e', 'CP3', 24, { last_seen_at: '2026-11-01T00:00:00' }), row('f', 'CP3', 30), row('g', 'SUB', 24), row('h', null, 24),
  ]);
  const { price } = buildCheckers(input);
  const peers = buildPeerIndex(price, input);
  expect(peers.group(['Centerpiece', null, 1, false]).entries()).toEqual([[24, 2]]);
  expect(peers.group(['Centerpiece', '*', 1, false]).entries()).toEqual([[24, 2]]);
  const names = buildNameIndex(input);
  expect([...names.info.keys()]).toEqual(['a', 'b', 'c', 'd', 'f', 'h']); // stale e and skipped g are out
});

it('matching: a product without SKU, or with a SKU not in Odoo, is "Not in Odoo export"', () => {
  const input = catalog([]);
  expect(odooForSku(null, input.odoo)).toBeNull();
  expect(odooForSku('', input.odoo)).toBeNull();
  const [noSku, unknown, known] = joinSiteOdoo([{ handle: 'x', sku: null }, { handle: 'y', sku: 'LP9' }, { handle: 'z', sku: 'CP1' }], input.odoo);
  expect([noSku!.odoo, unknown!.odoo, known!.odoo?.sku]).toEqual([null, null, 'CP1']);
  const rs = checkProduct(buildCheckers(input), { ...row('x', null, 13), odoo: null });
  expect(rs.map((r) => r.check_item).sort()).toEqual([...AUTO_CHECK_ITEMS].sort());
  expect(rs.find((r) => r.check_item === PRICE)).toMatchObject({ status: MANUAL, reason: 'Not in Odoo export – cannot check' });
  expect(isAuditSkipped(input.odoo.get('SUB'), currentSkipConfigurations())).toBe(true);
  expect(isAuditSkipped({}, currentSkipConfigurations())).toBe(false); // an empty record is falsy in Python
});

it('runChecks keeps product order, runs one area with `only`, statusCounts counts per item', () => {
  const input = catalog([row('a', 'CP1', 24), row('b', 'CP2', 24), row('c', 'CP3', 24)]);
  const checkers = buildCheckers(input);
  const products = ['c', 'a'].map((h) => ({ ...row(h, h === 'a' ? 'CP1' : 'CP3', 24), odoo: input.odoo.get(h === 'a' ? 'CP1' : 'CP3')! }));
  const only = runChecks(checkers, products, 'price');
  expect([only.name, only.desc]).toEqual([[], []]);
  expect(only.price.map(([p, rs]) => [p.handle, rs.map((r) => r.check_item)])).toEqual([['c', ITEMS_BY_AREA.price], ['a', ITEMS_BY_AREA.price]]);
  const all = runChecks(checkers, products);
  const counts = statusCounts(all.price);
  expect(counts.get(PRICE)!.get(PASS)).toBe(2); // peer mode $24 ×3
  expect(statusCounts(runChecks(checkers, [{ ...products[0]!, odoo: odoo('S', 'Not Applicable') }], 'desc').desc).get('desc_present')!.get(SKIPPED)).toBe(1);
});
