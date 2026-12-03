// "Try" for the bubbles typed in by hand: which handles are not a real collection of the scanned table.
import { describe, expect, it } from 'vitest';
import { tryCollectionChildren } from '@/lib/rules/try/try-collection-children';
import { REFRESHED_AT, seedCollectionsTable } from './try-fixtures';

describe('tryCollectionChildren', () => {
  it('every handle is a real collection: ok', () => {
    const r = tryCollectionChildren(seedCollectionsTable(), [{ parent: 'christmas-cards', children: ['funny-christmas', 'birthday-cards'] }]);
    expect(r).toEqual({ unknownHandles: [], unknownParents: [], checked: 2, ok: true, collectionsRefreshedAt: REFRESHED_AT });
  });

  it('a misspelled bubble handle is named with its parent', () => {
    const r = tryCollectionChildren(seedCollectionsTable(), [{ parent: 'christmas-cards', children: ['funny-christmas', 'funny-christmass'] }]);
    expect(r.unknownHandles).toEqual([{ parent: 'christmas-cards', handle: 'funny-christmass' }]);
    expect(r.ok).toBe(false);
  });

  it('a handle typed in capitals is read as the load reads it (lower case)', () => {
    expect(tryCollectionChildren(seedCollectionsTable(), [{ parent: 'christmas-cards', children: ['Funny-Christmas'] }]).unknownHandles).toEqual([]);
  });

  it('a stub row left by an earlier bubble list is not a real collection', () => {
    const r = tryCollectionChildren(seedCollectionsTable(), [{ parent: 'christmas-cards', children: ['christmas-stub'] }]);
    expect(r.unknownHandles).toEqual([{ parent: 'christmas-cards', handle: 'christmas-stub' }]);
  });

  it('a parent that is not a real collection is named once', () => {
    const r = tryCollectionChildren(seedCollectionsTable(), [{ parent: 'xmas-nope', children: ['funny-christmas', 'birthday-cards'] }]);
    expect(r.unknownParents).toEqual(['xmas-nope']);
    expect(r.ok).toBe(false);
  });

  it('an empty table says every handle is unknown and gives no date', () => {
    const h = seedCollectionsTable();
    h.sqlite.exec("DELETE FROM collections; DELETE FROM meta WHERE key='catalog_refreshed_at'");
    const r = tryCollectionChildren(h, [{ parent: 'a', children: ['b'] }]);
    expect(r).toMatchObject({ unknownParents: ['a'], unknownHandles: [{ parent: 'a', handle: 'b' }], collectionsRefreshedAt: null, ok: false });
  });
});
