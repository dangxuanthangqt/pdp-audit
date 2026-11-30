// Shared seeds and fakes of the Python test modules that other test modules import (`from test_web import seed`,
// `from test_data import ODOO, PDP_PLAIN, FakeOdoo, product`). Values are copied literally from the Python tests.

import type { DbHandle } from '@/lib/db/client';
import type { OdooProduct, OdooSnapshot, OdooSource } from '@/lib/domain/odoo-product';
import type { PythonTypeName } from '@/lib/py-compat/py-types';
import { exec, setMeta } from './memory-db';

/** Python type names of an Odoo record's scalar fields (`odoo_products.data_types`); `floats` = Python floats. */
export function pyTypesOf(rec: Record<string, unknown>, floats: readonly string[] = []): Record<string, PythonTypeName> {
  const out: Record<string, PythonTypeName> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (v === null) out[k] = 'None';
    else if (typeof v === 'boolean') out[k] = 'bool';
    else if (typeof v === 'string') out[k] = 'str';
    else if (typeof v === 'number') out[k] = floats.includes(k) ? 'float' : 'int';
  }
  return out;
}

/** INSERT INTO odoo_products(sku, configuration, product_type, active_online, data[, data_types]). */
export function insertOdoo(h: DbHandle, sku: string, configuration: string | null, productType: string | null,
  activeOnline: number, data: OdooProduct, floats: readonly string[] = []): void {
  exec(h, 'INSERT INTO odoo_products(sku, configuration, product_type, active_online, data, data_types) VALUES(?,?,?,?,?,?)',
    sku, configuration, productType, activeOnline, JSON.stringify(data), JSON.stringify(pyTypesOf(data, floats)));
}

// ---------------------------------------------------------------- test_web.py seed (also used by test_image_desc)
const WEB_PRODUCTS: [handle: string, sku: string, title: string, price: number, cfg: string][] = [
  ['penguin', 'LP16001', 'Holiday Penguin Plushpop Card', 19.0, 'Plushpop Card'],
  ['moose', 'LP16002', 'Christmas Moose Plushpop Card', 30.0, 'Plushpop Card'],
  ['tree', 'LP16003', 'Tree Pop-Up Card', 13.0, 'Lovepop Card'],
];

/** test_web.seed(conn): collection "xmas" with 3 products, catalog index fresh at 09:00. */
export function seedWeb(h: DbHandle): void {
  exec(h, "INSERT INTO collections(handle, title, last_scanned_at) VALUES('xmas','Christmas','2026-11-12T10:00:00')");
  setMeta(h, 'catalog_refreshed_at', '2026-11-12T09:00:00');
  WEB_PRODUCTS.forEach(([handle, sku, title, price, cfg], i) => {
    exec(h, 'INSERT INTO products(handle, sku, title, price, available, variant_count, image_urls, flash_sale, ' +
      "description_text, cover_text, inside_text, last_seen_at) VALUES(?,?,?,?,1,1,?,0,?,'Merry Christmas','Blank','2026-11-12T09:00:00')",
      handle, sku, title, price, JSON.stringify([`https://cdn/x/${handle}1.jpg?v=1`, `https://cdn/x/${handle}2.jpg?v=1`]),
      'Cover: Merry Christmas\nInside: Blank\nDescription: A festive pop-up card that opens to reveal ' +
        'a cheerful holiday scene for friends and family.');
    exec(h, "INSERT INTO collection_products(collection, handle, position) VALUES('xmas',?,?)", handle, i);
    const msrp = ({ 'Plushpop Card': 19, 'Lovepop Card': 13 } as Record<string, number>)[cfg]!;
    const odoo: OdooProduct = { sku, product_configuration: cfg, license_name: 'Not Applicable', retail_price: price,
      original_msrp: msrp, front_end_name: title, shopify_status: 'Active', sales_channels: 'Online Store', components: [] };
    insertOdoo(h, sku, cfg, null, 1, odoo, ['retail_price']);
  });
}

// ---------------------------------------------------------------- test_data.py (also used by live_grid, seasons)
/** test_data.product(): a Shopify products.json item. `hash(handle) % 10**9` → a stable stand-in id. */
export function shopProduct(handle: string, sku: string, price = '13.00', cmp = '0.00', nvariants = 1): Record<string, unknown> & { handle: string } {
  const id = [...handle].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 1_000_000_000, 7);
  return { id, handle, title: titleCase(handle), body_html: '<p>x</p>', product_type: 't', tags: [], updated_at: 'u',
    images: [], variants: Array.from({ length: nvariants }, () => ({ sku, price, compare_at_price: cmp, available: true })) };
}

/** Python `str.title()` for the ASCII handles of the tests ("b-card" → "B-Card"). */
export const titleCase = (s: string): string => s.toLowerCase().replace(/(^|[^a-z])([a-z])/g, (_m, p: string, c: string) => p + c.toUpperCase());

export const PDP_FLASH = '<section id="shopify-section-t__main"><a class="flash-sale-badge">Flash Sale</a>' +
  '<script type="application/json" id="ProductMetafields">{"metafields": {"flash_sale_badge": "Flash Sale"}}</script>' +
  '</section>';
export const PDP_PLAIN = '<section id="shopify-section-t__main"><script type="application/json" id="ProductMetafields">{"metafields": {}}</script></section>';

export const ODOO: Record<string, OdooProduct> = {
  LP1: { sku: 'LP1', product_configuration: 'Lovepop Card', shopify_status: 'Active', sales_channels: 'Online Store' },
  VB2: { sku: 'VB2', product_configuration: 'Assorted Pack', shopify_status: 'Active', sales_channels: 'Online Store' },
  SUB: { sku: 'SUB', product_configuration: 'Subscription Pack', shopify_status: 'Active', sales_channels: 'Online Store' },
};

/** test_data.FakeOdoo: an OdooSource that counts loads. */
export class FakeOdoo implements OdooSource {
  loads = 0;
  constructor(public products: Record<string, OdooProduct>, public name = 'export.xlsx', public date = '2026-11-11T10:00:00') {}
  describe(): readonly [string, string] {
    return [this.name, this.date];
  }
  async load(): Promise<OdooSnapshot> {
    this.loads += 1;
    return { products: new Map(Object.entries(this.products)), source: this.name, sourceDate: this.date, warnings: [] };
  }
}
