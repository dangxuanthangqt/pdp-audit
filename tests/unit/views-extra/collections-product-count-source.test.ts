// The "Products" column of the collection list mixes two numbers: the list this app has read, and (before any read)
// the count lovepop.com reports for the collection. The row says which one it is, so the table can label the reported one.
import { afterEach, describe, expect, it } from 'vitest';
import { closeHandle, type DbHandle } from '@/lib/db/client';
import { collectionsOverview } from '@/lib/views/dashboard';
import { exec, openMemoryDb } from '../../helpers/memory-db';

let h: DbHandle;
afterEach(() => closeHandle(h));

describe('collectionsOverview: where a product count comes from', () => {
  it('marks the count of a collection whose list was not read as the one lovepop.com reports', () => {
    h = openMemoryDb();
    exec(h, "INSERT INTO collections(handle, title, reported_count) VALUES('all', 'All', 14117)");
    exec(h, "INSERT INTO collections(handle, title, reported_count) VALUES('read', 'Read', 99)");
    exec(h, "INSERT INTO collections(handle, title) VALUES('unknown', 'Unknown')");
    exec(h, "UPDATE collections SET members_refreshed_at = '2026-11-17T14:21:17' WHERE handle = 'read'");
    exec(h, "INSERT INTO collection_products(collection, handle, position) VALUES('read', 'tree', 0)");

    const byHandle = new Map(collectionsOverview(h).rows.map((c) => [c.handle, c]));
    expect(byHandle.get('all')).toMatchObject({ products: 14117, products_reported: true });
    expect(byHandle.get('read')).toMatchObject({ products: 1, products_reported: false });
    expect(byHandle.get('unknown')).toMatchObject({ products: null, products_reported: false });
  });
});
