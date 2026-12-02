// A small collection for the structured-progress tests: 4 products, one flash sale, one 404 PDP that is also not in Odoo.
import { PoliteClient } from '@/lib/fetch/polite-client';
import { Storefront } from '@/lib/fetch/storefront';
import { loadOdoo } from '@/lib/scan/odoo-load';
import { FakeOdoo, ODOO, PDP_FLASH, PDP_PLAIN, shopProduct as product } from '../../helpers/builders';
import { jsonResponse, mockTransport, noSleep, statusResponse, textResponse } from '../../helpers/http-fakes';
import { openMemoryDb } from '../../helpers/memory-db';
import { PAGE_NO_GRID } from './scan-storefront-fakes';

export const PRODUCTS = [product('b-card', 'LP1'), product('woodland-pack', 'VB2', '129.00', '201.00'), product('sub', 'SUB'), product('ghost', 'LP999', '13.00', '0.00', 2)];
const PDPS: Record<string, string> = { 'b-card': PDP_PLAIN, 'woodland-pack': PDP_FLASH, sub: PDP_PLAIN }; // ghost: 404

/** `onPdp` runs when a PDP is requested (a test can stop the job from inside the fetch). */
/** `titles` replaces the Shopify title of a handle. */
export function storefront(cacheDir: string | null = null, onPdp?: (handle: string) => void, titles: Record<string, string> = {}): Storefront {
  const products = PRODUCTS.map((p) => (p.handle in titles ? { ...p, title: titles[p.handle] } : p));
  const shop = mockTransport((_req, url) => {
    const p = url.pathname;
    if (p.startsWith('/collections/') && p.endsWith('/products.json')) return jsonResponse({ products: url.searchParams.get('page') === '1' ? products : [] });
    if (p.startsWith('/collections/')) return textResponse(PAGE_NO_GRID);
    if (p.endsWith('.js')) return statusResponse(404);
    if (p.startsWith('/products/')) { const h = p.split('/').pop()!; onPdp?.(h); return h in PDPS ? textResponse(PDPS[h]!) : statusResponse(404); }
    return statusResponse(404);
  });
  const opts = { sleep: noSleep, rateLimitLog: null, maxRetries: 0 };
  return new Storefront(
    new PoliteClient('https://shop.test', { ...opts, fetch: shop, cacheDir }),
    new PoliteClient('https://cio.test', { ...opts, fetch: () => statusResponse(500), cacheDir: null }),
  );
}

export async function db() {
  const h = openMemoryDb();
  await loadOdoo(h, new FakeOdoo(ODOO));
  return h;
}
