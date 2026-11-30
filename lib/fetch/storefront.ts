// Read-only access to the public Shopify storefront JSON endpoints and PDP HTML (Python `audit/fetch/storefront.py`).
// Methods are plain instance members so a test can replace one (`sf.collectionProducts = ...`).
//
// Guard the caller MUST apply (phase 05 catalog refresh): Python parity makes an answer that lacks its list key
// (`{"products": ...}` absent) an EMPTY list, so a storefront outage or API change that returns `{}` looks like "the
// catalog is empty". A refresh that trusts it would mark every product gone. Use `allProductsResult()` /
// `collectionProductsResult()` and treat `keyMissing === true`, or an empty `items` on the first page of a catalog
// that was never empty, as a failed refresh. The plain array methods keep the Python behaviour for the ported callers.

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

/** A Shopify handle as it may enter the system through an API (letters, digits, "_" and "-"; 255 characters at most). */
export const HANDLE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const MAX_HANDLE_LENGTH = 255;
export const isValidHandle = (handle: unknown): handle is string =>
  typeof handle === 'string' && handle.length <= MAX_HANDLE_LENGTH && HANDLE_PATTERN.test(handle);

/** The input shown in an error: one line, bounded (it may come from a request). */
const shown = (text: string): string => text.replace(/[\u0000-\u001f\u007f]/g, '?').slice(0, 120);

/**
 * Accepts a handle or a full collection URL (`https://www.lovepop.com/collections/<handle>?...`) and returns the handle.
 * Unlike Python it also refuses a result that is not a valid handle (see isValidHandle): this is the API boundary.
 */
export function collectionHandleFrom(ref: string): string {
  const trimmed = pyStrip(ref);
  const handle = trimmed.includes('/') ? handleInUrl(trimmed) : trimmed;
  if (!isValidHandle(handle)) throw new Error(`Not a collection URL or handle: ${shown(trimmed)}`);
  return handle;
}

function handleInUrl(trimmed: string): string | null {
  const url = trimmed.includes('://') ? trimmed : `https://x/${trimmed.replace(/^\/+/, '')}`;
  const path = /^[^:/?#]*:\/\/[^/?#]*([^?#]*)/.exec(url)?.[1] ?? '';
  return /\/collections\/([^/?#]+)/.exec(path)?.[1] ?? null;
}

/** One answer of a paged list: the items, whether any page lacked the list key (see the guard note above), and the page count. */
export interface ListResult {
  items: ShopifyProductJson[];
  keyMissing: boolean;
  pages: number;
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
    this.client.getText(`/collections/${pyQuote(handle, '')}`, { maxAge: 3600 });

  productJs = async (handle: string): Promise<Record<string, unknown>> => {
    const path = `/products/${pyQuote(handle, '')}.js`;
    const json = safeJson(await this.client.getText(path), path);
    if (json === null || typeof json !== 'object' || Array.isArray(json)) throw new FetchError(`Unexpected answer for ${path}`);
    return json as Record<string, unknown>;
  };

  constructorBrowse = (collectionId: string, key: string): Promise<ConstructorItem[]> =>
    constructorBrowse(this.cio, collectionId, key);

  private async pages(path: string, key: string, progress?: (page: number, n: number) => void): Promise<ListResult> {
    const out: ShopifyProductJson[] = [];
    const sep = path.includes('?') ? '&' : '?';
    let keyMissing = false;
    for (let page = 1; page <= MAX_PAGES; page++) {
      const url = `${path}${sep}limit=${PAGE_SIZE}&page=${page}`;
      const body = z.record(z.string(), z.unknown()).safeParse(safeJson(await this.client.getText(url), url));
      if (body.success && (body.data[key] ?? null) === null) keyMissing = true; // absent or null
      const list = body.success ? ItemList.safeParse(body.data[key] ?? []) : null;
      if (!list?.success) throw new FetchError(`Unexpected "${key}" list in the answer for ${path}`);
      out.push(...(list.data as ShopifyProductJson[]));
      progress?.(page, out.length);
      if (list.data.length < PAGE_SIZE) return { items: out, keyMissing, pages: page };
    }
    throw new FetchError(`More than ${MAX_PAGES} pages for ${path}: stopped`);
  }

  collections = async (): Promise<ShopifyProductJson[]> => (await this.pages('/collections.json', 'collections')).items;

  /** Products of a collection, in the same order as the live collection page. */
  collectionProducts = async (handle: string): Promise<ShopifyProductJson[]> => (await this.collectionProductsResult(handle)).items;
  collectionProductsResult = (handle: string): Promise<ListResult> => this.pages(`/collections/${pyQuote(handle, '')}/products.json`, 'products');

  /** The whole catalog index (~35 requests for ~8,300 products). */
  allProducts = async (progress?: (page: number, n: number) => void): Promise<ShopifyProductJson[]> =>
    (await this.allProductsResult(progress)).items;
  allProductsResult = (progress?: (page: number, n: number) => void): Promise<ListResult> => this.pages('/products.json', 'products', progress);

  /** `maxAge` undefined = the default (2 h); null = always fetch. */
  pdpHtml = (handle: string, maxAge?: number | null): Promise<string> =>
    this.client.getText(`/products/${pyQuote(handle, '')}`, { maxAge: maxAge === undefined ? PDP_HTML_MAX_AGE : maxAge });
}
