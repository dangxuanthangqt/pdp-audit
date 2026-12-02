// What a live preview needs besides the typed value, kept between two keystrokes: the catalog data the checkers index
// (readCatalogInput: the whole Odoo export and every `products` row, for peer groups and the name index) and the three
// checkers of the rules as they are (the "before" of every row). Building them is most of the cost of a preview
// (measured on the dev data copy: reading the catalog ~90 ms, the checkers ~100 ms), and they change only when what they
// are built from changes. So they are kept with a key made of exactly that, read fresh at every call (~15 ms):
//   - the rules version (a change set was applied),
//   - the catalog rows the indexes read (a scan or a catalog refresh moved a price, a title, a Flash Sale flag, ...),
//   - the Odoo load (count + the meta the loader writes in the same transaction as the rows) and catalog_refreshed_at.
// Any difference rebuilds, so "before" is never older than the database. One entry per connection (a WeakMap: another
// database, or a reopened one, never reuses it). The checkers of the typed value are NOT kept: they are built for every
// preview with the same `buildCheckers` as the full check run (a partial rebuild would mean re-implementing its insides,
// and could drift from what a real check gives); that costs ~95 ms on the dev data copy.

import { asc, inArray, sql } from 'drizzle-orm';
import { buildCheckers, type CatalogInput, type Checkers } from '@/lib/checks/context';
import { makeSpellChecker, type SpellChecker } from '@/lib/checks/spelling/py-spellchecker';
import type { DbHandle } from '@/lib/db/client';
import { meta, odooProducts, products } from '@/lib/db/schema';
import { readCatalogInput } from '@/lib/scan/catalog-input';
import { checkRulesOf } from '../edit/draft-impact';
import type { RulesBase } from '../edit/read-rules-base';

export interface PreviewBase {
  readonly input: CatalogInput;
  /** The checkers of the rules as they are. */
  readonly current: Checkers;
  /** Shared with the checkers of the typed value (stateless, like the full run's). */
  readonly spell: SpellChecker;
}

interface Entry {
  readonly key: string;
  readonly base: PreviewBase;
}

const kept = new WeakMap<object, Entry>();
const META_KEYS = ['catalog_refreshed_at', 'odoo_loaded_at', 'odoo_source', 'odoo_source_date'];

/** Everything the kept part is built from, as one string (the catalog rows in the order readCatalogInput reads them). */
function keyOf(h: DbHandle, version: number): string {
  const rows = h.db.select({
    handle: products.handle, sku: products.sku, title: products.title, price: products.price,
    variantCount: products.variantCount, flashSale: products.flashSale, lastSeenAt: products.lastSeenAt,
  }).from(products).orderBy(asc(sql`rowid`)).all();
  const odoo = h.db.select({ n: sql<number>`count(*)` }).from(odooProducts).get()?.n ?? 0;
  const metas = h.db.select({ key: meta.key, value: meta.value }).from(meta).where(inArray(meta.key, META_KEYS)).orderBy(asc(meta.key)).all();
  return JSON.stringify([version, odoo, metas, rows]);
}

/** The kept part for the rules as they are (`base`), built again when anything it was built from changed. */
export function previewBase(h: DbHandle, base: RulesBase): PreviewBase {
  const key = keyOf(h, base.version);
  const entry = kept.get(h.sqlite);
  if (entry?.key === key) return entry.base;
  const spell = makeSpellChecker();
  const input = readCatalogInput(h);
  const built: PreviewBase = { input, current: buildCheckers(input, checkRulesOf(base.set.data), spell), spell };
  kept.set(h.sqlite, { key, base: built });
  return built;
}
