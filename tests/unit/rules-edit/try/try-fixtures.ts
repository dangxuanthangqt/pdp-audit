// A small collections table for the "try it" functions: what is real (a Shopify id or a scan), what is only a stub left by a
// bubble list, and the date of the last collection refresh.
import type { DbHandle } from '@/lib/db/client';
import { exec, openMemoryDb, setMeta } from '../../../helpers/memory-db';

export const REFRESHED_AT = '2026-12-01T08:30:00';

const COLLECTIONS: [handle: string, title: string][] = [
  ['christmas-cards', 'Christmas Cards'],
  ['valentines-day-cards', "Valentine's Day Cards"],
  ['birthday-cards', 'Birthday Cards'],
  ['thank-you-cards', 'Thank You Cards'],
  ['funny-christmas', 'Funny Christmas'],
  ['mothers-day', "Mother's Day"],
  ['wedding-gifts', 'Wedding Gifts'],
];

/** Real collections (Shopify id set), `on_site` marks, and a catalog refresh date. A stub bubble row has only a handle. */
export function seedCollectionsTable(): DbHandle {
  const h = openMemoryDb();
  COLLECTIONS.forEach(([handle, title], i) => exec(h, 'INSERT INTO collections(handle, title, shopify_id, on_site) VALUES(?,?,?,1)', handle, title, 100 + i));
  exec(h, 'INSERT INTO collections(handle, title) VALUES(?, ?)', 'christmas-stub', 'Stub left by a saved bubble list');
  setMeta(h, 'catalog_refreshed_at', REFRESHED_AT);
  return h;
}
