// Spelling parity: the port's `unknown()` (assets/spelling word list) equals pyspellchecker 0.9.1 on every token of
// the spelling fixtures, and the name / description checkers look up exactly the words Python looked up.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildCheckers } from '@/lib/checks/context';
import { makeSpellChecker, type SpellChecker } from '@/lib/checks/spelling/py-spellchecker';
import { comparePyStr } from '@/lib/py-compat/sorting';
import { pyStrLower } from '@/lib/py-compat/str-methods';
import { readGoldenJson } from '../helpers/golden-fixtures';
import { hasLargeFixtures, largeFile, largeFixtureInput, readJsonl } from './run-parity';

const spell = makeSpellChecker();
const sorted = (s: Iterable<string>): string[] => [...s].sort(comparePyStr);

describe('committed spelling fixtures', () => {
  const edge = readGoldenJson<{ word: string; unknown: string[] }[]>('spelling-edge-cases.json');
  it.each(edge.map((e) => [JSON.stringify(e.word), e] as const))('unknown([%s])', (_w, e) => {
    expect(sorted(spell.unknown([e.word]))).toEqual(e.unknown);
  });

  const summary = readGoldenJson<{ distinct_unknown: number; unknown_tokens: string[] }>('spelling-unknown-tokens.json');
  it(`every one of the ${summary.distinct_unknown} words Python found unknown is unknown`, () => {
    expect(summary.unknown_tokens).toHaveLength(summary.distinct_unknown);
    const wrong = summary.unknown_tokens.filter((t) => sorted(spell.unknown([t])).join() !== pyStrLower(t));
    expect(wrong).toEqual([]);
  });
});

/** Records every unknown() call per field, like scripts/python/_checks.py RecordingSpell. */
class RecordingSpell implements SpellChecker {
  field: 'name' | 'desc' = 'name';
  calls: [field: string, word: string, unknown: boolean][] = [];
  unknown(words: Iterable<string>): Set<string> {
    const list = [...words];
    const res = spell.unknown(list);
    for (const w of list) this.calls.push([this.field, w, res.has(pyStrLower(w)) || res.has(w)]);
    return res;
  }
}

describe.skipIf(!hasLargeFixtures() || !fs.existsSync(largeFile('spelling-token-results.jsonl')))('full catalog (local)', () => {
  it('unknown() equals Python on all distinct looked-up words', () => {
    const rows = readJsonl<{ token: string; unknown: boolean }>(largeFile('spelling-token-results.jsonl'));
    expect(rows.length).toBe(readGoldenJson<{ distinct_tokens_looked_up: number }>('spelling-unknown-tokens.json').distinct_tokens_looked_up);
    expect(rows.filter((r) => spell.unknown([r.token]).size > 0 !== r.unknown).map((r) => r.token)).toEqual([]);
  });

  it('the checkers look up the same words per product and field, and find the same unknown hits', () => {
    const rec = new RecordingSpell();
    const source = largeFixtureInput();
    const { name, desc } = buildCheckers(source.input, undefined, rec);
    const tokens = new Map<string, boolean>();
    const hits: string[] = [];
    let lookups = 0;
    for (const p of source.products) {
      for (const field of ['name', 'desc'] as const) {
        rec.field = field;
        rec.calls = [];
        (field === 'name' ? name : desc).check(p);
        const seen = new Set<string>();
        for (const [, word, unknown] of rec.calls) {
          tokens.set(word, unknown);
          if (seen.has(word)) continue;
          seen.add(word);
          lookups++;
          if (unknown) hits.push(`${p.handle}\t${field}\t${word}`);
        }
      }
    }
    const summary = readGoldenJson<{ lookups_per_product_field_deduplicated: number }>('spelling-unknown-tokens.json');
    const want = readJsonl<{ handle: string; field: string; token: string }>(largeFile('spelling-hits.jsonl')).map((h) => `${h.handle}\t${h.field}\t${h.token}`);
    expect(hits).toEqual(want);
    expect(lookups).toBe(summary.lookups_per_product_field_deduplicated);
    const tokenRows = readJsonl<{ token: string; unknown: boolean }>(largeFile('spelling-token-results.jsonl'));
    expect(sorted(tokens.keys())).toEqual(tokenRows.map((r) => r.token));
  }, 600_000);
});
