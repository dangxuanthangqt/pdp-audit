// test_data.storefront() and test_live_grid.make_sf(): a Storefront over fake shop / Constructor transports.
import { PDP_PLAIN, titleCase } from '../../helpers/builders';
import { jsonResponse, mockTransport, noSleep, statusResponse, textResponse } from '../../helpers/http-fakes';
import { portedModule } from '../../helpers/ported-module';
import type { ShopifyProductJson } from '../../helpers/contracts/fetch-contract';

async function client(base: string, handler: ReturnType<typeof mockTransport>, maxRetries?: number) {
  const { PoliteClient } = await portedModule('lib/fetch/polite-client.ts');
  return new PoliteClient(base, { fetch: handler, sleep: noSleep, cacheDir: null, rateLimitLog: null, ...(maxRetries === undefined ? {} : { maxRetries }) });
}

/** test_data.storefront(collection_products, pdp_by_handle): page 1 lists the products, PDPs by handle, else 404. */
export async function storefront(collectionProducts: ShopifyProductJson[], pdpByHandle: Record<string, string>) {
  const shop = mockTransport((_req, url) => {
    const p = url.pathname;
    if (p.endsWith('/products.json')) return jsonResponse({ products: url.searchParams.get('page') === '1' ? collectionProducts : [] });
    if (p.startsWith('/products/')) {
      const h = p.split('/').pop()!;
      return h in pdpByHandle ? textResponse(pdpByHandle[h]!) : statusResponse(404);
    }
    return statusResponse(404);
  });
  const { Storefront } = await portedModule('lib/fetch/storefront.ts');
  return new Storefront(await client('https://shop.test', shop));
}

export const PAGE = '<html><script>window.x = {constructorCollectionId: "x", constructorKey: "key_TEST123"};</script>' +
  '<collection-controller data-collection-handle="holiday-card-packs" ' +
  'data-constructor-collection-id="holiday-savings" data-constructor-collection-enable="true">' +
  '</collection-controller></html>';
export const PAGE_NO_GRID = '<html><collection-controller data-collection-handle="c"></collection-controller></html>';

export const JS_EXTRA = {
  id: 7, title: 'Extra Ornament Set', handle: 'extra', description: '<p>Nice</p><p>Cover: Joy</p>',
  type: 'Pop up centerpiece', tags: ['Christmas'],
  images: ['//cdn.shopify.com/a.jpg?v=1', '//cdn.shopify.com/b.jpg?v=2'],
  variants: [{ sku: 'LP1', price: 6900, compare_at_price: 0, available: true }],
};

const cioItem = (handle: string) => ({ value: titleCase(handle), data: { id: '1', url: `/products/${handle}` } });

export interface MakeSfOpts { page?: string; grid?: string[]; gridStatus?: number; js?: Record<string, Record<string, unknown>> }

/** make_sf(shop_products, page=PAGE, grid=None, grid_status=200, js=None) → (Storefront, seen). */
export async function makeSf(shopProducts: ShopifyProductJson[], o: MakeSfOpts = {}) {
  const page = o.page ?? PAGE;
  const seen: { key: string | null; badPaths: string[] } = { key: null, badPaths: [] };
  const shop = mockTransport((_req, url) => {
    const p = url.pathname;
    if (p.endsWith('/products.json')) return jsonResponse({ products: url.searchParams.get('page') === '1' ? shopProducts : [] });
    if (p.startsWith('/collections/')) return textResponse(page);
    if (p.endsWith('.js')) {
      const h = p.split('/').pop()!.slice(0, -3);
      return o.js && h in o.js ? jsonResponse(o.js[h]) : statusResponse(404);
    }
    if (p.startsWith('/products/')) return textResponse(PDP_PLAIN);
    return statusResponse(404);
  });
  const cio = mockTransport((_req, url) => {
    seen.key = url.searchParams.get('key');
    // Python asserts this inside the handler; recorded here and asserted by the test (an exception in a fake
    // transport would surface as a network error and be swallowed by the fallback).
    if (url.pathname !== '/browse/collection_id/holiday-savings') seen.badPaths.push(url.pathname);
    if ((o.gridStatus ?? 200) !== 200) return statusResponse(o.gridStatus!);
    const items = (o.grid ?? []).map(cioItem);
    return jsonResponse({ response: { results: items, total_num_results: items.length } });
  });
  const { Storefront } = await portedModule('lib/fetch/storefront.ts');
  const sf = new Storefront(await client('https://shop.test', shop, 0), await client('https://cio.test', cio, 0));
  return [sf, seen] as const;
}
