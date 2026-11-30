// `meta` key/value rows (Python `db.get_meta` / `db.set_meta`): data-age markers such as catalog_refreshed_at,
// odoo_source, site_links_refreshed_at. Values are text; timestamps come from lib/db/time.ts nowIso().

import { eq, sql } from 'drizzle-orm';
import type { AppDb } from '@/lib/db/client';
import { meta } from '@/lib/db/schema/meta';

/** What a write inside or outside a transaction needs (AppDb or the transaction object). */
export type Writer = Pick<AppDb, 'insert' | 'update' | 'delete' | 'select'>;

export function getMeta(db: Pick<AppDb, 'select'>, key: string): string | null {
  return db.select({ value: meta.value }).from(meta).where(eq(meta.key, key)).get()?.value ?? null;
}

export function setMeta(db: Writer, key: string, value: string | null): void {
  db.insert(meta).values({ key, value }).onConflictDoUpdate({ target: meta.key, set: { value: sql`excluded.value` } }).run();
}

export function deleteMeta(db: Writer, key: string): void {
  db.delete(meta).where(eq(meta.key, key)).run();
}
