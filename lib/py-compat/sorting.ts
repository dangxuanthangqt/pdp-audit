// Python ordering. `sorted()` of str compares CODE POINTS (JS `<` compares UTF-16 units, so "😀" < "～" in JS but
// not in Python). Python's sort is stable, and `reverse=True` keeps equal items in their original order (it is not
// "sort then reverse"). Facts: pycompat-cases.json `ordering.sorted`.

import { casefold } from './casefold';
import { PyFloat } from './py-float';

/** Compare two str by code point, like Python `<`. Returns -1, 0 or 1. */
export function comparePyStr(a: string, b: string): number {
  if (a === b) return 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    let x = a.charCodeAt(i);
    let y = b.charCodeAt(i);
    if (x !== y) {
      // A surrogate unit starts a code point >= U+10000, above every BMP character.
      if (x >= 0xd800 && x <= 0xdfff) x += 0x10000;
      if (y >= 0xd800 && y <= 0xdfff) y += 0x10000;
      return x < y ? -1 : 1;
    }
  }
  return a.length < b.length ? -1 : a.length > b.length ? 1 : 0;
}

function numeric(v: unknown): number | bigint | undefined {
  if (typeof v === 'number' || typeof v === 'bigint') return v;
  if (typeof v === 'boolean') return v ? 1 : 0; // bool is an int subclass in Python
  if (v instanceof PyFloat) return v.value;
  return undefined;
}

/**
 * Python `<` between sort keys: numbers (number, bigint, bool, PyFloat), str, and tuples (arrays, compared item
 * by item). Mixed types throw TypeError like Python 3.
 */
export function comparePyValues(a: unknown, b: unknown): number {
  const na = numeric(a);
  const nb = numeric(b);
  if (na !== undefined && nb !== undefined) return na < nb ? -1 : na > nb ? 1 : 0;
  if (typeof a === 'string' && typeof b === 'string') return comparePyStr(a, b);
  if (Array.isArray(a) && Array.isArray(b)) {
    const n = Math.min(a.length, b.length);
    for (let i = 0; i < n; i++) {
      const c = comparePyValues(a[i], b[i]);
      if (c !== 0) return c;
    }
    return a.length - b.length < 0 ? -1 : a.length > b.length ? 1 : 0;
  }
  throw new TypeError(`'<' not supported between ${describe(a)} and ${describe(b)}`);
}

const describe = (v: unknown): string => (v === null ? 'None' : Array.isArray(v) ? 'tuple' : typeof v);

/** `sorted(items, key=key, reverse=reverse)`: stable, Python ordering of the keys. */
export function pySorted<T>(items: Iterable<T>, opts: { key?: (item: T) => unknown; reverse?: boolean } = {}): T[] {
  const key = opts.key ?? ((x: T) => x);
  const keyed = [...items].map((item) => ({ item, k: key(item) }));
  const dir = opts.reverse ? -1 : 1;
  keyed.sort((a, b) => dir * comparePyValues(a.k, b.k));
  return keyed.map((e) => e.item);
}

/** `sorted(items, key=str.casefold)`. */
export const sortedCasefold = (items: Iterable<string>): string[] => pySorted(items, { key: casefold });
