import { describe, expect, it } from 'vitest';
import { SequenceMatcher } from '@/lib/py-compat/difflib';
import { readGoldenJson } from '../../helpers/golden-fixtures';

interface DifflibCase {
  a: string;
  b: string;
  opcodes_no_autojunk: [string, number, number, number, number][];
  ratio_autojunk: number;
}

const cases = readGoldenJson<{ difflib: DifflibCase[] }>('pycompat-cases.json').difflib;

describe('SequenceMatcher vs CPython 3.12 difflib (pycompat-cases.json difflib)', () => {
  it('has the 11 golden cases', () => expect(cases).toHaveLength(11));

  // naming.py:506 char_diff: SequenceMatcher(None, a, b, autojunk=False).get_opcodes()
  it.each(cases.map((c) => [c.a.slice(0, 24), c] as const))('get_opcodes autojunk=False: %s', (_t, c) => {
    expect(new SequenceMatcher(c.a, c.b, { autojunk: false }).getOpcodes()).toEqual(c.opcodes_no_autojunk);
  });

  // naming.py:178: SequenceMatcher(None, a, b).ratio() with the default autojunk=True
  it.each(cases.map((c) => [c.a.slice(0, 24), c] as const))('ratio with the default autojunk: %s', (_t, c) => {
    expect(new SequenceMatcher(c.a, c.b).ratio()).toBe(c.ratio_autojunk);
  });

  it('indexes by code point like a Python str, not by UTF-16 unit', () => {
    const m = new SequenceMatcher('🎄a', '🎅a', { autojunk: false });
    expect(m.getOpcodes()).toEqual([['replace', 0, 1, 0, 1], ['equal', 1, 2, 1, 2]]);
  });

  it('autojunk only matters from 200 characters on (popular elements stop seeding matches)', () => {
    const a = 'ab'.repeat(120);
    const b = `${'ab'.repeat(119)}ba`;
    const junked = new SequenceMatcher(a, b);
    const exact = new SequenceMatcher(a, b, { autojunk: false });
    expect(junked.ratio()).toBe(0.9916666666666667);
    expect(exact.ratio()).not.toBe(junked.ratio());
  });

  it('matches CPython on the empty and identical edge cases', () => {
    expect(new SequenceMatcher('', '').ratio()).toBe(1);
    expect(new SequenceMatcher('', '').getOpcodes()).toEqual([]);
    expect(new SequenceMatcher('abc', 'abc').getMatchingBlocks()).toEqual([[0, 0, 3], [3, 3, 0]]);
  });
});
