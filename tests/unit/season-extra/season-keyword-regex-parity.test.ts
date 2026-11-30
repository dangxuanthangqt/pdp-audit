// Parity of the regex seasons.py builds at run time (seasons.py:28 `_has`) and of `_words`, `slug` and
// `matches_collection`, against the real Python functions (fixtures/season-keyword-cases.json from
// export-season-keyword-cases.py): every keyword of seasons.yaml, ~1,000 probe texts and every collection handle that
// matched an occasion in the Python database.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadSeasonsConfig } from '@/lib/rules/rule-sets';
import { hasKeyword, keywordPatternSource, matchesCollection, slug, words } from '@/lib/season/seasons';

interface Cases {
  patterns: Record<string, string>;
  texts: string[];
  words: Record<string, string>;
  has: Record<string, string[]>;
  handles: string[];
  matches_handle_only: Record<string, string[]>;
  titled: [title: string, handle: string][];
  matches_with_title: Record<string, string[]>;
  slugs: Record<string, string>;
}
const cases = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'fixtures', 'season-keyword-cases.json'), 'utf8')) as Cases;
const CFG = loadSeasonsConfig();

describe('seasons.py:28 keyword regex', () => {
  it('builds the Python pattern text for every keyword', () => {
    expect(Object.keys(cases.patterns).length).toBeGreaterThan(40);
    for (const [kw, pattern] of Object.entries(cases.patterns)) expect(keywordPatternSource(kw), kw).toBe(pattern);
  });

  it('_words and slug give the Python text for every probe', () => {
    for (const t of cases.texts) {
      expect(words(t), t).toBe(cases.words[t]);
      expect(slug(t), t).toBe(cases.slugs[t]);
    }
  });

  it.each(Object.keys(cases.has).map((k) => [k] as const))('_has(%s) matches exactly the texts Python matched', (kw) => {
    const hits = cases.texts.filter((t) => hasKeyword(words(t), kw)).sort();
    expect(hits).toEqual([...cases.has[kw]!].sort());
  });

  it('matches_collection by handle for every occasion over the Python collection handles', () => {
    for (const [occ, expected] of Object.entries(cases.matches_handle_only)) {
      const got = cases.handles.filter((h) => matchesCollection(CFG.occasions[occ]!, h, null)).sort();
      expect(got, occ).toEqual([...expected].sort());
    }
  });

  it('matches_collection with titles (apostrophes, exclusions, whole words)', () => {
    for (const [occ, expected] of Object.entries(cases.matches_with_title)) {
      const got = cases.titled.filter(([t, h]) => matchesCollection(CFG.occasions[occ]!, h, t)).map(([t]) => t).sort();
      expect(got, occ).toEqual([...expected].sort());
    }
  });
});
