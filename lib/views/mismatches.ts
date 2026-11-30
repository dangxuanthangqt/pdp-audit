// /mismatches (NEW page): products whose listing or data disagree, grouped by kind — on the live grid only, in the
// Shopify collection only, on the site without an Odoo record, and duplicate titles (the N8 FAIL rows).

import { and, asc, eq, isNull, or, sql } from 'drizzle-orm';
import { FAIL } from '@/lib/checks/model';
import type { AppDb } from '@/lib/db/client';
import { checkResults, collectionProducts, odooProducts, products } from '@/lib/db/schema';
import { N_DUPLICATE } from '@/lib/domain/check-items';
import { MEMBERSHIP_NOTES } from './items';
import type { MismatchGroup } from './types';

type Item = MismatchGroup['items'][number];
type Reader = Pick<AppDb, 'select' | 'selectDistinct'>;

/** handle -> collections it is listed in (sorted). */
function collectionsByHandle(db: Reader): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const rows = db.select({ handle: collectionProducts.handle, collection: collectionProducts.collection }).from(collectionProducts)
    .orderBy(asc(collectionProducts.collection)).all();
  for (const r of rows) {
    const list = out.get(r.handle);
    if (list) list.push(r.collection);
    else out.set(r.handle, [r.collection]);
  }
  return out;
}

/** One item per handle, in handle order. */
function itemsOf(rows: { handle: string; sku: string | null; title: string | null; detail: string }[], cols: Map<string, string[]>): Item[] {
  const seen = new Map<string, Item>();
  for (const r of rows) if (!seen.has(r.handle)) seen.set(r.handle, { ...r, collections: cols.get(r.handle) ?? [] });
  return [...seen.values()];
}

function membershipItems(db: Reader, source: 'grid_only' | 'shopify_only', cols: Map<string, string[]>): Item[] {
  const rows = db.selectDistinct({ handle: products.handle, sku: products.sku, title: products.title }).from(collectionProducts)
    .innerJoin(products, eq(products.handle, collectionProducts.handle)).where(eq(collectionProducts.source, source))
    .orderBy(asc(products.handle)).all();
  return itemsOf(rows.map((r) => ({ ...r, detail: MEMBERSHIP_NOTES[source] })), cols);
}

function notInOdooItems(db: Reader, cols: Map<string, string[]>): Item[] {
  const rows = db.selectDistinct({ handle: products.handle, sku: products.sku, title: products.title }).from(collectionProducts)
    .innerJoin(products, eq(products.handle, collectionProducts.handle)).leftJoin(odooProducts, eq(odooProducts.sku, products.sku))
    .where(or(isNull(products.sku), isNull(odooProducts.sku))).orderBy(asc(products.handle)).all();
  return itemsOf(rows.map((r) => ({ ...r, detail: r.sku ? `SKU ${r.sku} is not in the Odoo export` : 'No SKU on the site' })), cols);
}

function duplicateTitleItems(db: Reader, cols: Map<string, string[]>): Item[] {
  const rows = db.select({ handle: checkResults.handle, sku: products.sku, title: products.title, reason: checkResults.reason })
    .from(checkResults).innerJoin(products, eq(products.handle, checkResults.handle))
    .where(and(eq(checkResults.checkItem, N_DUPLICATE), eq(checkResults.status, FAIL))).orderBy(asc(sql`lower(${products.title})`), asc(products.handle)).all();
  return itemsOf(rows.map((r) => ({ handle: r.handle, sku: r.sku, title: r.title, detail: r.reason ?? '' })), cols);
}

/** The four mismatch groups (empty groups included, so the page can say "none"). */
export function mismatches(db: Reader): MismatchGroup[] {
  const cols = collectionsByHandle(db);
  return [
    { kind: 'grid_only', label: 'On the live collection page only', items: membershipItems(db, 'grid_only', cols) },
    { kind: 'shopify_only', label: 'In the Shopify collection only', items: membershipItems(db, 'shopify_only', cols) },
    { kind: 'not_in_odoo', label: 'On the site but not in the Odoo export', items: notInOdooItems(db, cols) },
    { kind: 'duplicate_title', label: 'Same title as another product', items: duplicateTitleItems(db, cols) },
  ];
}
