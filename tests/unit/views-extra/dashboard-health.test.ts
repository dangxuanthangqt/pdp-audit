// Dashboard health buckets and review counts (phase 04 read model): every audited product lands in exactly one
// bucket by priority FAIL > MANUAL > NO_REFERENCE, else clean. Done products are clean, matching the tiles, which
// leave Done out of fail/manual/no_reference but keep it in `audited`. Review counts share `tiles.needs_fix` semantics.
import { afterEach, describe, expect, it } from 'vitest';
import { closeHandle, type DbHandle } from '@/lib/db/client';
import { RuleProvider } from '@/lib/season/holiday-providers';
import { dashboard } from '@/lib/views/dashboard';
import { Dashboard } from '@/lib/views/types';
import { exec, openMemoryDb } from '../../helpers/memory-db';

let h: DbHandle;
afterEach(() => closeHandle(h));

const result = (handle: string, item: string, status: string) =>
  exec(h, 'INSERT INTO check_results(handle, check_item, status) VALUES(?, ?, ?)', handle, item, status);
const review = (key: string, item: string, status: string | null) =>
  exec(h, 'INSERT INTO reviews(product_key, check_item, review_status) VALUES(?, ?, ?)', key, item, status);

function seed(): void {
  h = openMemoryDb();
  // fail + manual overlap -> fail
  result('both', 'price', 'FAIL'); result('both', 'name', 'MANUAL'); result('both', 'description', 'PASS');
  // manual + no reference overlap -> manual_only
  result('man', 'price', 'MANUAL'); result('man', 'name', 'NO_REFERENCE');
  // no reference only -> noref_only
  result('noref', 'price', 'NO_REFERENCE'); result('noref', 'name', 'PASS');
  // clean
  result('ok', 'price', 'PASS'); result('ok', 'name', 'SKIPPED');
  // Done product with a FAIL -> clean (tiles leave Done out of fail)
  exec(h, "INSERT INTO products(handle, sku) VALUES('done', 'LP-DONE')");
  exec(h, "INSERT INTO signoffs(sku, done_at) VALUES('LP-DONE', '2026-11-30T10:00:00')");
  result('done', 'price', 'FAIL'); result('done', 'name', 'MANUAL');
  // reviews: 2 OK, 1 FIXED, 3 NEEDS_FIX, 1 without a status (counted nowhere)
  review('A', 'price', 'OK'); review('A', 'name', 'OK'); review('B', 'price', 'FIXED');
  review('B', 'name', 'NEEDS_FIX'); review('C', 'price', 'NEEDS_FIX'); review('C', 'name', 'NEEDS_FIX');
  review('D', 'price', null);
}

describe('dashboard health and reviews', () => {
  it('buckets audited products without overlap: fail > manual > no reference > clean, Done is clean', async () => {
    seed();
    const d = Dashboard.parse(await dashboard(h, { providers: [new RuleProvider()], today: '2026-11-30' }));
    expect(d.health).toEqual({ clean: 2, fail: 1, manual_only: 1, noref_only: 1 });
    expect(d.health.clean + d.health.fail + d.health.manual_only + d.health.noref_only).toBe(d.tiles.audited);
    expect(d.health.fail).toBe(d.tiles.fail);
    expect(d.health.fail + d.health.manual_only).toBe(2); // tiles.manual counts the fail+manual product too
    expect(d.tiles.manual).toBe(2);
  });

  it('counts review statuses; needs_fix equals the existing tile', async () => {
    seed();
    const d = await dashboard(h, { providers: [new RuleProvider()], today: '2026-11-30' });
    expect(d.reviews).toEqual({ ok: 2, fixed: 1, needs_fix: 3 });
    expect(d.reviews.needs_fix).toBe(d.tiles.needs_fix);
  });

  it('is all zero on an empty database', async () => {
    h = openMemoryDb();
    const d = await dashboard(h, { providers: [new RuleProvider()], today: '2026-11-30' });
    expect(d.health).toEqual({ clean: 0, fail: 0, manual_only: 0, noref_only: 0 });
    expect(d.reviews).toEqual({ ok: 0, fixed: 0, needs_fix: 0 });
  });
});
