// A database shaped like one migrated from the Python tool: product rows exactly as the Python audit.db held them
// (golden product inputs), Odoo records loaded in export order, the catalog refresh time; plus fake storefront /
// Constructor transports that count every request, so a test can prove "0 requests to lovepop.com".
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sql } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { products } from '@/lib/db/schema/catalog';
import type { OdooProduct, OdooSource } from '@/lib/domain/odoo-product';
import { PoliteClient } from '@/lib/fetch/polite-client';
import { Storefront } from '@/lib/fetch/storefront';
import { defaultJobDeps, type JobDeps } from '@/lib/jobs/job-deps';
import { pyJsonDumps } from '@/lib/py-compat/json-dumps';
import type { PythonTypes } from '@/lib/py-compat/py-types';
import type { Writer } from '@/lib/scan/meta';
import { loadOdoo } from '@/lib/scan/odoo-load';
import { jsonResponse, mockTransport, noSleep, statusResponse } from '../../helpers/http-fakes';
import { setMeta } from '../../helpers/memory-db';

type Row = Record<string, unknown> & { handle: string };

const text = (v: unknown) => (v === null || v === undefined ? null : sql`${typeof v === 'string' ? v : pyJsonDumps(v, { ensureAscii: false })}`);
const flag = (v: unknown) => (v === null || v === undefined ? null : Boolean(v));
const str = (v: unknown) => (v === null || v === undefined ? null : String(v));
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

/** INSERT one Python `products` row (JSON columns given decoded or as text). */
export function insertPythonProduct(db: Pick<Writer, 'insert'>, r: Row): void {
  db.insert(products).values({
    handle: r.handle, sku: str(r.sku), shopifyId: num(r.shopify_id), title: str(r.title), price: num(r.price),
    compareAtPrice: num(r.compare_at_price), available: flag(r.available), variantCount: num(r.variant_count),
    productType: str(r.product_type), tags: text(r.tags), descriptionHtml: str(r.description_html),
    descriptionText: str(r.description_text), coverText: str(r.cover_text), insideText: str(r.inside_text),
    imageUrls: text(r.image_urls), shopifyUpdatedAt: str(r.shopify_updated_at), jsonFetchedAt: str(r.json_fetched_at),
    lastSeenAt: str(r.last_seen_at), flashSale: flag(r.flash_sale), flashSaleMetafield: str(r.flash_sale_metafield),
    metafields: text(r.metafields), personalize: flag(r.personalize), htmlFetchedAt: str(r.html_fetched_at), htmlError: str(r.html_error),
  }).run();
}

/** An OdooSource over records already parsed (file order kept). */
export function recordsSource(records: [sku: string, rec: OdooProduct, types?: PythonTypes][], name = 'migrated.xlsx'): OdooSource {
  return {
    describe: () => [name, '2026-11-11T10:00:00'] as const,
    load: async () => ({
      products: new Map(records.map(([sku, rec]) => [sku, rec])), source: name, sourceDate: '2026-11-11T10:00:00', warnings: [],
      pythonTypes: new Map(records.filter(([, , t]) => t).map(([sku, , t]) => [sku, t!])),
    }),
  };
}

export async function buildMigratedDb(h: DbHandle, rows: Row[], odoo: [string, OdooProduct, PythonTypes?][], catalogRefreshedAt: string | null) {
  await loadOdoo(h, recordsSource(odoo));
  h.db.transaction((tx) => {
    for (const r of rows) insertPythonProduct(tx, r);
  });
  if (catalogRefreshedAt) setMeta(h, 'catalog_refreshed_at', catalogRefreshedAt);
}

/** A storefront whose lovepop.com transport counts (and refuses) every request; Constructor serves `grid`. */
export function countingStorefront(grid: readonly string[]) {
  const seen = { shop: [] as string[], constructor: [] as string[] };
  const shop = new PoliteClient('https://shop.test', {
    fetch: (req) => { seen.shop.push(req.url); return statusResponse(500); }, sleep: noSleep, cacheDir: null, rateLimitLog: null, maxRetries: 0,
  });
  const cio = new PoliteClient('https://cio.test', {
    fetch: mockTransport((req) => {
      seen.constructor.push(req.url);
      const results = grid.map((h) => ({ value: h, data: { id: '1', url: `/products/${h}` } }));
      return jsonResponse({ response: { results, total_num_results: results.length } });
    }), sleep: noSleep, cacheDir: null, rateLimitLog: null, maxRetries: 0,
  });
  return { sf: new Storefront(shop, cio), seen };
}

/** Job deps for tests: the given storefront factory, no network anywhere, an empty folder for dropped Odoo files. */
export function testJobDeps(storefront: () => Storefront, over: Partial<JobDeps> = {}): JobDeps {
  return {
    ...defaultJobDeps,
    storefront,
    holidayProviders: () => [],
    odooDropDir: fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-no-odoo-')),
    access: { fetch: () => statusResponse(599), run: async () => ({ stdout: '', stderr: '' }), platform: 'linux' },
    ...over,
  };
}
