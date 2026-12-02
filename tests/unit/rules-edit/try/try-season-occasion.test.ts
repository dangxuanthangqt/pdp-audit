// "Try" for an occasion of shared/seasons: which collections the keywords claim (the real seasonalCollections), how many, and
// which other occasions claim the same ones. Nothing is written.
import { describe, expect, it } from 'vitest';
import { exec } from '../../../helpers/memory-db';
import { seasonalCollections } from '@/lib/season/seasons';
import { MAX_SHOWN_COLLECTIONS, trySeasonOccasion } from '@/lib/rules/try/try-season-occasion';
import { REFRESHED_AT, seedCollectionsTable } from './try-fixtures';

const occasion = (keywords: string[], exclude_keywords: string[] = []) => ({ keywords, exclude_keywords });

describe('trySeasonOccasion', () => {
  it('"valentine" claims only the valentine collection and nothing else claims it', () => {
    const h = seedCollectionsTable();
    const r = trySeasonOccasion(h, occasion(['valentine']), [{ name: 'Christmas', ...occasion(['christmas']) }]);
    expect(r.matched).toEqual([{ handle: 'valentines-day-cards', title: "Valentine's Day Cards" }]);
    expect(r.total).toBe(1);
    expect(r.alsoClaimedBy).toEqual({});
    expect(r.collectionsRefreshedAt).toBe(REFRESHED_AT);
  });

  it('the answer is the list of the real seasonalCollections, same order, with the whole count', () => {
    const h = seedCollectionsTable();
    const occ = occasion(['card'], ['birthday']);
    const real = seasonalCollections(h, occ);
    const r = trySeasonOccasion(h, occ, []);
    expect(real.length).toBeGreaterThan(2);
    expect(r.matched).toEqual(real.map((c) => ({ handle: c.handle, title: c.title ?? c.handle })));
    expect(r.total).toBe(real.length);
  });

  it('a broad keyword ("card") claims every card collection and the other occasions that claim them are named', () => {
    const h = seedCollectionsTable();
    const r = trySeasonOccasion(h, occasion(['card']), [
      { name: 'Christmas', ...occasion(['christmas']) },
      { name: "Valentine's Day", ...occasion(['valentine']) },
      { name: 'Unnamed one', ...occasion(['wedding']) },
    ]);
    expect(r.total).toBe(4);
    expect(r.matched.map((c) => c.handle)).toEqual(['birthday-cards', 'christmas-cards', 'thank-you-cards', 'valentines-day-cards']);
    expect(r.alsoClaimedBy).toEqual({ 'christmas-cards': ['Christmas'], 'valentines-day-cards': ["Valentine's Day"] });
  });

  it('a collection a bubble list puts under a claimed page counts as claimed by the other occasion too', () => {
    const h = seedCollectionsTable();
    exec(h, "INSERT INTO collection_children(parent, child, position, source) VALUES('christmas-cards', 'thank-you-cards', 0, 'page')");
    const r = trySeasonOccasion(h, occasion(['thank']), [{ name: 'Christmas', ...occasion(['christmas']) }]);
    expect(r.alsoClaimedBy).toEqual({ 'thank-you-cards': ['Christmas'] });
  });

  it('shows at most MAX_SHOWN_COLLECTIONS but counts all of them', () => {
    const h = seedCollectionsTable();
    for (let i = 0; i < MAX_SHOWN_COLLECTIONS + 5; i++) exec(h, 'INSERT INTO collections(handle, title, shopify_id, on_site) VALUES(?,?,?,1)', `bulk-card-${i}`, `Bulk Card ${i}`, 500 + i);
    const r = trySeasonOccasion(h, occasion(['card']), []);
    expect(r.matched).toHaveLength(MAX_SHOWN_COLLECTIONS);
    expect(r.total).toBe(4 + MAX_SHOWN_COLLECTIONS + 5);
  });

  it('keywords that match nothing give an empty list, and no refresh date is null', () => {
    const h = seedCollectionsTable();
    exec(h, "DELETE FROM meta WHERE key='catalog_refreshed_at'");
    expect(trySeasonOccasion(h, occasion(['zzz']), [])).toEqual({ matched: [], total: 0, alsoClaimedBy: {}, collectionsRefreshedAt: null });
  });

  it('writes nothing', () => {
    const h = seedCollectionsTable();
    const count = () => (h.sqlite.prepare('select (select count(*) from collections) + (select count(*) from meta) + (select count(*) from collection_children) as n').get() as { n: number }).n;
    const before = count();
    trySeasonOccasion(h, occasion(['card']), [{ name: 'X', ...occasion(['christmas']) }]);
    expect(count()).toBe(before);
  });
});
