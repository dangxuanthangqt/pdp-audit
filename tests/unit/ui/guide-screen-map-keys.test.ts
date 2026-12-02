import { describe, expect, it } from 'vitest';
import { GUIDE_SCREENS } from '@/components/features/guide/guide-sections';
import en from '@/messages/en/index.ts';
import vi from '@/messages/vi/index.ts';

// `guide.screens.<id>` is the text of a screen-map entry: a key with no entry in GUIDE_SCREENS is dead text that nobody
// reads, so the next rename edits the wrong sentence (it happened with `screens.rules`).
describe('guide screen map texts', () => {
  it('every guide.screens key belongs to an entry of the map, in both languages', () => {
    const ids = new Set<string>(GUIDE_SCREENS.map((s) => s.id));
    for (const [locale, catalog] of [['vi', vi], ['en', en]] as const) {
      expect(Object.keys(catalog.guide.screens).filter((id) => !ids.has(id)), locale).toEqual([]);
    }
  });
});
