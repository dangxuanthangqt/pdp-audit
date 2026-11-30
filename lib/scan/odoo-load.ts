// Load the Odoo export into `odoo_products` (Python `data.load_odoo`, `data.odoo_summary`). WORKER ONLY: a real
// source unpacks the whole workbook (see lib/sources/odoo-rows.ts). Rows are inserted in file order (the snapshot Map
// keeps it), so `SELECT ... FROM odoo_products` walks them like Python's `_odoo_all` does.
//
// Crash guard: before `source.load()` a marker (`meta.odoo_loading`) names the file; it is cleared when the load ends,
// even on an error. A marker still present at the next load means the worker died while loading it (out of memory):
// the caller (odoo-sources.ts) then refuses that file instead of crashing the worker again in a loop.

import { count, desc, eq, sql } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { odooProducts } from '@/lib/db/schema/odoo';
import { nowIso } from '@/lib/db/time';
import type { NotifyFn } from '@/lib/domain/injectables';
import type { OdooProduct, OdooSource } from '@/lib/domain/odoo-product';
import { pyJsonDumps } from '@/lib/py-compat/json-dumps';
import { isActiveOnline, isLicensed } from '@/lib/sources/odoo-fields';
import { pythonTypesOf } from '@/lib/sources/odoo-clean';
import { deleteMeta, getMeta, setMeta } from './meta';

export const ODOO_LOADING_KEY = 'odoo_loading';

export interface OdooLoadResult {
  reloaded: boolean;
  source: string;
  source_date: string;
  products: number;
  warnings?: string[];
}

const odooCount = (h: DbHandle): number => h.db.select({ n: count() }).from(odooProducts).get()?.n ?? 0;

/** The file a load was started for and never finished (worker died), or null. */
export function unfinishedOdooLoad(h: DbHandle): { source: string; date: string } | null {
  const raw = getMeta(h.db, ODOO_LOADING_KEY);
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as { source?: unknown; date?: unknown };
    return typeof v.source === 'string' && typeof v.date === 'string' ? { source: v.source, date: v.date } : null;
  } catch {
    return null;
  }
}

export const clearUnfinishedOdooLoad = (h: DbHandle): void => deleteMeta(h.db, ODOO_LOADING_KEY);

/** `load_odoo`: reload only when the source name or date changed, or with `force`. */
export async function loadOdoo(h: DbHandle, source: OdooSource, opts: { force?: boolean; progress?: NotifyFn } = {}): Promise<OdooLoadResult> {
  const [name, date] = source.describe();
  if (!opts.force && getMeta(h.db, 'odoo_source') === name && getMeta(h.db, 'odoo_source_date') === date) {
    return { reloaded: false, source: name, source_date: date, products: odooCount(h) };
  }
  opts.progress?.(`Reading Odoo export ${name} ...`);
  setMeta(h.db, ODOO_LOADING_KEY, JSON.stringify({ source: name, date }));
  let snap;
  try {
    snap = await source.load();
  } finally {
    clearUnfinishedOdooLoad(h); // an error is not a crash: only a dead process leaves the marker behind
  }
  const rows = [...snap.products].map(([sku, p]) => ({
    sku,
    configuration: p.product_configuration ?? null,
    productType: p.product_type ?? null,
    activeOnline: isActiveOnline(p),
    data: sql`${pyJsonDumps(p, { ensureAscii: false, default: String })}`,
    dataTypes: snap.pythonTypes?.get(sku) ?? pythonTypesOf(p), // cleaned values: integral = int, else float (odoo-clean.ts)
  }));
  h.db.transaction((tx) => {
    tx.delete(odooProducts).run();
    for (const row of rows) tx.insert(odooProducts).values(row).run(); // one by one: file order = rowid order
    setMeta(tx, 'odoo_source', snap.source);
    setMeta(tx, 'odoo_source_date', snap.sourceDate);
    setMeta(tx, 'odoo_loaded_at', nowIso());
    setMeta(tx, 'odoo_warnings', pyJsonDumps(snap.warnings, { ensureAscii: false }));
  });
  return { reloaded: true, source: snap.source, source_date: snap.sourceDate, products: snap.products.size, warnings: snap.warnings };
}

/** `odoo_summary`. `by_configuration` is ordered by count, ties in table order (SQLite GROUP BY then a stable sort). */
export function odooSummary(h: DbHandle): {
  total: number; active_online: number; licensed: number; by_configuration: [string | null, number][];
} {
  const active = eq(odooProducts.activeOnline, true);
  const activeCount = h.db.select({ n: count() }).from(odooProducts).where(active).get()?.n ?? 0;
  const byConfig = h.db.select({ cfg: odooProducts.configuration, n: count() }).from(odooProducts).where(active)
    .groupBy(odooProducts.configuration).orderBy(desc(count())).all();
  const licensed = h.db.select({ data: odooProducts.data }).from(odooProducts).where(active).all()
    .filter((r) => isLicensed(r.data as OdooProduct)).length;
  return { total: odooCount(h), active_online: activeCount, licensed, by_configuration: byConfig.map((r) => [r.cfg, r.n]) };
}
