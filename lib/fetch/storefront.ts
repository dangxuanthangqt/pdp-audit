// Read-only access to the public Shopify storefront JSON endpoints and PDP HTML (Python `audit/fetch/storefront.py`).
// Methods are plain instance members so a test can replace one (`sf.collectionProducts = ...`).

import { z } from 'zod';
import { pyStrip } from '@/lib/py-compat/str-methods';
import { constructorBrowse, createConstructorClient, safeJson } from './constructor';
import type { ConstructorItem } from './constructor';
import { PDP_HTML_MAX_AGE } from './fetch-config';
import { FetchError, PoliteClient } from './polite-client';
import { pyQuote } from './py-url';

export type { ConstructorItem };
export type ShopifyProductJson = Record<string, unknown> & { handle: string };

const PAGE_SIZE = 250;
/** Safety stop (100k items): a server that keeps answering full pages would otherwise loop forever. */
const MAX_PAGES = 400;

const ItemList = z.array(z.looseObject({ handle: z.string() }));

/** Accepts a handle or a full collection URL (`https://www.lovepop.com/collections/<handle>?...`). */
export function collectionHandleFrom(ref: string): string {
  const trimmed = pyStrip(ref);
  if (!trimmed.includes('/')) return trimmed;
  const url = trimmed.includes('://') ? trimmed : `https://x/${trimmed.replace(/^\/+/, '')}`;
  const path = /^[^:/?#]*:\/\/[^/?#]*([^?#]*)/.exec(url)?.[1] ?? '';
  const m = /\/collections\/([^/?#]+)/.exec(path);
  if (!m) throw new Error(`Not a collection URL or handle: ${trimmed}`);
  return m[1]!;
}

export class Storefront {
  client: PoliteClient;
  private constructorClient: PoliteClient | null;

  constructor(client?: PoliteClient, constructorClient?: PoliteClient) {
    this.client = client ?? new PoliteClient();
    this.constructorClient = constructorClient ?? null;
  }

  private get cio(): PoliteClient {
    return (this.constructorClient ??= createConstructorClient());
  }

  collectionPageHtml = (handle: string): Promise<string> =>
    this.client.getText(`/collections/${pyQuote(handle)}`, { maxAge: 3600 });

  productJs = async (handle: string): Promise<Record<string, unknown>> => {
    const path = `/products/${pyQuote(handle)}.js`;
    const json = safeJson(await this.client.getText(path), path);
    if (json === null || typeof json !== 'object' || Array.isArray(json)) throw new FetchError(`Unexpected answer for ${path}`);
    return json as Record<string, unknown>;
  };

  constructorBrowse = (collectionId: string, key: string): Promise<ConstructorItem[]> =>
    constructorBrowse(this.cio, collectionId, key);

  private async pages(path: string, key: string, progress?: (page: number, n: number) => void): Promise<ShopifyProductJson[]> {
    const out: ShopifyProductJson[] = [];
    const sep = path.includes('?') ? '&' : '?';
    for (let page = 1; page <= MAX_PAGES; page++) {
      const url = `${path}${sep}limit=${PAGE_SIZE}&page=${page}`;
      const body = z.record(z.string(), z.unknown()).safeParse(safeJson(await this.client.getText(url), url));
      const list = body.success ? ItemList.safeParse(body.data[key] ?? []) : null;
      if (!list?.success) throw new FetchError(`Unexpected "${key}" list in the answer for ${path}`);
      out.push(...(list.data as ShopifyProductJson[]));
      progress?.(page, out.length);
      if (list.data.length < PAGE_SIZE) return out;
    }
    throw new FetchError(`More than ${MAX_PAGES} pages for ${path}: stopped`);
  }

  collections = (): Promise<ShopifyProductJson[]> => this.pages('/collections.json', 'collections');

  /** Products of a collection, in the same order as the live collection page. */
  collectionProducts = (handle: string): Promise<ShopifyProductJson[]> =>
    this.pages(`/collections/${handle}/products.json`, 'products');

  /** The whole catalog index (~35 requests for ~8,300 products). */
  allProducts = (progress?: (page: number, n: number) => void): Promise<ShopifyProductJson[]> =>
    this.pages('/products.json', 'products', progress);

  /** `maxAge` undefined = the default (2 h); null = always fetch. */
  pdpHtml = (handle: string, maxAge?: number | null): Promise<string> =>
    this.client.getText(`/products/${handle}`, { maxAge: maxAge === undefined ? PDP_HTML_MAX_AGE : maxAge });
}
