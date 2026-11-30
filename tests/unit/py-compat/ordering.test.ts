import { describe, expect, it } from 'vitest';
import { casefold } from '@/lib/py-compat/casefold';
import { mostCommon, PyCounter, type CounterKey } from '@/lib/py-compat/most-common';
import { PyFloat } from '@/lib/py-compat/py-float';
import { comparePyStr, pySorted, sortedCasefold } from '@/lib/py-compat/sorting';
import { readGoldenJson, untag } from '../../helpers/golden-fixtures';

interface SortCase {
  input: string[];
  sorted: string[];
  sorted_casefold: string[];
  sorted_len: string[];
  sorted_len_reverse: string[];
  sorted_lower: string[];
}
interface CounterCase {
  input: unknown[];
  most_common: unknown[];
  most_common_1: unknown[];
  by_neg_count_then_value: unknown[];
}

const O = readGoldenJson<{ ordering: { sorted: SortCase[]; counter: CounterCase[] } }>('pycompat-cases.json').ordering;
const plain = (v: unknown): unknown => (v instanceof PyFloat ? v.value : Array.isArray(v) ? v.map(plain) : v);
const len = (s: string) => [...s].length;

describe('sorted() vs CPython (pycompat-cases.json ordering.sorted)', () => {
  it.each(O.sorted.map((c, i) => [i, c] as const))('list #%i', (_i, c) => {
    expect(pySorted(c.input)).toEqual(c.sorted);
    expect([...c.input].sort(comparePyStr)).toEqual(c.sorted);
    expect(sortedCasefold(c.input)).toEqual(c.sorted_casefold);
    expect(pySorted(c.input, { key: (s) => s.toLowerCase() })).toEqual(c.sorted_lower);
    expect(pySorted(c.input, { key: len })).toEqual(c.sorted_len);
    expect(pySorted(c.input, { key: len, reverse: true })).toEqual(c.sorted_len_reverse);
    expect(pySorted(c.input, { key: casefold })).toEqual(c.sorted_casefold);
  });

  it('rejects mixed key types like Python 3', () => {
    expect(() => pySorted<unknown>(['a', 1])).toThrow(TypeError);
    expect(pySorted([[2, 'b'], [1, 'z'], [2, 'a']])).toEqual([[1, 'z'], [2, 'a'], [2, 'b']]);
  });
});

describe('Counter.most_common vs CPython (pycompat-cases.json ordering.counter)', () => {
  it.each(O.counter.map((c, i) => [i, c] as const))('list #%i', (_i, c) => {
    const items = (plain(untag(c.input)) as CounterKey[]);
    expect(mostCommon(items)).toEqual(plain(untag(c.most_common)));
    expect(mostCommon(items, 1)).toEqual(plain(untag(c.most_common_1)));
    // price.py distribution(): sorted(c.items(), key=lambda x: (-x[1], x[0]))
    const counter = new PyCounter(items);
    expect(pySorted(counter.entries(), { key: ([k, n]) => [-n, k] })).toEqual(plain(untag(c.by_neg_count_then_value)));
  });

  it('counts with add() and get() like a Counter', () => {
    const c = new PyCounter<string>();
    c.add('PASS');
    c.add('FAIL', 2);
    expect([c.get('FAIL'), c.get('PASS'), c.get('MANUAL'), c.size]).toEqual([2, 1, 0, 2]);
  });
});
