// The values of the tracked Odoo fields (tracked-odoo-fields.ts) in a set of products, with how many products hold
// each one: what an Odoo load records into `odoo_known_values`. Read from `odoo_products` (the products the load just
// stored, or the ones already there for a baseline or a catch-up), never from the file, so every path counts alike.

import { sql } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import type { OdooValueSighting } from '@/lib/db/schema/odoo-known-values';
import { fieldValues, TRACKED_ODOO_FIELDS, trackedFieldOrder, type TrackedOdooField } from './tracked-odoo-fields';

export type TrackedValues = Partial<Record<TrackedOdooField, unknown>>;

/** One sighting per (field, value): the number of products holding it. Field order, then most products, then value. */
export function collectOdooValues(products: Iterable<TrackedValues>): OdooValueSighting[] {
  const counts = new Map<TrackedOdooField, Map<string, number>>(TRACKED_ODOO_FIELDS.map((f) => [f, new Map()]));
  for (const p of products) {
    for (const field of TRACKED_ODOO_FIELDS) {
      const byValue = counts.get(field)!;
      for (const v of fieldValues(field, p[field])) byValue.set(v, (byValue.get(v) ?? 0) + 1);
    }
  }
  const out: OdooValueSighting[] = [];
  for (const [field, byValue] of counts) for (const [value, productCount] of byValue) out.push({ field, value, productCount });
  return sortByFieldThenProducts(out, (s) => s.productCount);
}

const codePointCompare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Field order (TRACKED_ODOO_FIELDS), then most products first, then the value (code points): one order everywhere. */
export function sortByFieldThenProducts<T extends { field: string; value: string }>(list: T[], products: (item: T) => number): T[] {
  return list.sort((a, b) => trackedFieldOrder(a.field) - trackedFieldOrder(b.field) || products(b) - products(a) || codePointCompare(a.value, b.value));
}

/** The tracked fields of every row of `odoo_products` (JSON values as SQLite reads them). */
export function readStoredOdooValues(h: Pick<DbHandle, 'db'>): TrackedValues[] {
  const columns = sql.join(
    TRACKED_ODOO_FIELDS.map((f) => sql`json_extract(data, ${`$.${f}`}) AS ${sql.identifier(f)}`),
    sql`, `,
  );
  return h.db.all<TrackedValues>(sql`SELECT ${columns} FROM odoo_products ORDER BY rowid`);
}
