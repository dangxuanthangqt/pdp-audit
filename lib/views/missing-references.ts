// Every NO_REFERENCE result grouped by configuration / variant / pack size / license, so Vi can send the missing
// reference prices at once (Python `views.missing_references`). Done products are left out.

import { asc, eq, sql } from 'drizzle-orm';
import { money, NO_REFERENCE } from '@/lib/checks/model';
import type { AppDb } from '@/lib/db/client';
import { checkResults, products } from '@/lib/db/schema';
import { ITEM_AREA, isCheckItem } from '@/lib/domain/check-items';
import { PyCounter } from '@/lib/py-compat/most-common';
import { pyStr, pyTruthy } from '@/lib/py-compat/py-repr';
import { pySorted } from '@/lib/py-compat/sorting';
import { parsePyJson } from '@/lib/signoff/snapshot';
import type { MissingReference } from './types';

interface Group {
  area: string; what: string; count: number; examples: MissingReference['examples']; prices: PyCounter<string>;
}

/** The "what is missing" text of one result: from `detail.missing`, else the reason. */
function whatOf(detailText: string | null, reason: string | null): string {
  const d = parsePyJson(detailText || '{}');
  const m = d !== null && typeof d === 'object' && !Array.isArray(d) ? (d as Record<string, unknown>).missing : undefined;
  if (!pyTruthy(m) || typeof m !== 'object' || m === null) return reason ?? '';
  const x = m as Record<string, unknown>;
  const parts = [x.configuration, x.variant, pyTruthy(x.size) ? `${pyStr(x.size)}-pack` : null, x.license];
  return parts.filter(pyTruthy).map(pyStr).join(' · ');
}

/** `missing_references(conn, done_keys, sku_of)`; `isDoneHandle` answers `sku_of.get(h) in done_keys`. */
export function missingReferences(db: Pick<AppDb, 'select'>, isDoneHandle: (handle: string) => boolean): MissingReference[] {
  const rows = db.select({
    handle: checkResults.handle, item: checkResults.checkItem, reason: checkResults.reason,
    detail: sql<string | null>`${checkResults.detail}`, sku: products.sku, price: products.price, title: products.title,
  }).from(checkResults).innerJoin(products, eq(products.handle, checkResults.handle))
    .where(eq(checkResults.status, NO_REFERENCE)).orderBy(asc(sql`${checkResults}.rowid`)).all();
  const groups = new Map<string, Group>();
  for (const r of rows) {
    if (isDoneHandle(r.handle)) continue;
    const what = whatOf(r.detail, r.reason);
    const id = JSON.stringify([r.item, what]);
    let g = groups.get(id);
    if (!g) {
      g = { area: isCheckItem(r.item) ? ITEM_AREA[r.item] : '', what, count: 0, examples: [], prices: new PyCounter() };
      groups.set(id, g);
    }
    g.count += 1;
    g.prices.add(money(r.price));
    if (g.examples.length < 4) g.examples.push({ sku: r.sku, handle: r.handle, title: r.title });
  }
  return pySorted(groups.values(), { key: (g) => [-g.count, g.what] }).map((g) => ({
    area: g.area, what: g.what, count: g.count, examples: g.examples,
    prices: g.prices.mostCommon().map(([p, n]) => `${p} ×${n}`).join(', '),
  }));
}
