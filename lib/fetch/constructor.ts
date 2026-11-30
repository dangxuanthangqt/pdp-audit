// Constructor.io browse: what a visitor sees in a collection grid. A client of its own (other host, no disk cache,
// its own 429 flag), so a block on lovepop.com does not stop it and the storefront secret header never goes there.

import { z } from 'zod';
import { CONSTRUCTOR_URL } from './fetch-config';
import { FetchError, PoliteClient } from './polite-client';
import type { PoliteClientOptions } from './polite-client';
import { pyQuote, pyUrlencode } from './py-url';

const PAGE_SIZE = 100;
const MAX_PAGES = 50;

export type ConstructorItem = { data?: { url?: string; [k: string]: unknown } | null; [k: string]: unknown };

const BrowseResponse = z.object({
  response: z.object({
    results: z.array(z.looseObject({})).nullish(),
    total_num_results: z.number().nullish(),
  }),
});

export const createConstructorClient = (opts: PoliteClientOptions = {}): PoliteClient =>
  new PoliteClient(CONSTRUCTOR_URL, { cacheDir: null, ...opts });

/** Every result of a Constructor collection, in the grid's default order. */
export async function constructorBrowse(client: PoliteClient, collectionId: string, key: string): Promise<ConstructorItem[]> {
  const out: ConstructorItem[] = [];
  for (let page = 1; ; page++) {
    const params = pyUrlencode({ key, page, num_results_per_page: PAGE_SIZE });
    const path = `/browse/collection_id/${pyQuote(collectionId)}?${params}`;
    const text = await client.getText(path);
    const parsed = BrowseResponse.safeParse(safeJson(text, path));
    if (!parsed.success) throw new FetchError(`Unexpected Constructor answer for ${collectionId}: ${parsed.error.message}`);
    const items = (parsed.data.response.results ?? []) as ConstructorItem[];
    out.push(...items);
    if (!items.length || out.length >= (parsed.data.response.total_num_results ?? 0) || page >= MAX_PAGES) return out;
  }
}

export function safeJson(text: string, what: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new FetchError(`The answer for ${what.split('?')[0]} is not JSON`);
  }
}
