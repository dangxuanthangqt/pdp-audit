import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { pyJsonDumps } from '@/lib/py-compat/json-dumps';
import { PyFloat } from '@/lib/py-compat/py-float';
import { applyPyTypes, UntypedNumberError, type PythonTypes } from '@/lib/py-compat/py-types';
import { readGoldenJson, readGoldenJsonl, untag } from '../../helpers/golden-fixtures';

interface DumpCase {
  input: unknown;
  insertion_order: string;
  sorted_default_ascii: string;
  sorted_ensure_ascii_false: string;
}
interface FingerprintRow {
  id: string;
  snap: Record<string, unknown>;
  python_types: PythonTypes;
  json_dumps_text: string;
  sha256: string;
}

const dumps = readGoldenJson<{ json_dumps: DumpCase[] }>('pycompat-cases.json').json_dumps;
const fingerprints = readGoldenJsonl<FingerprintRow>('signoff-fingerprints.jsonl');
const sha256 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');

/** Python objects json cannot encode (date, datetime, Decimal): `default=str` writes their str(). */
class PyOpaque {
  constructor(readonly text: string) {}
  toString(): string {
    return this.text;
  }
}

/** The fixture writes non-JSON Python values as {"$py": kind, "value": ...}; a tuple dumps as a list. */
function revivePy(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(revivePy);
  if (v !== null && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
    const o = v as Record<string, unknown>;
    if (typeof o.$py === 'string') return o.$py === 'tuple' ? revivePy(o.value) : new PyOpaque(String(o.value));
    return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, revivePy(x)]));
  }
  return v;
}

describe('pyJsonDumps vs CPython json.dumps (pycompat-cases.json json_dumps)', () => {
  it.each(dumps.map((c) => [c.insertion_order, c] as const))('%s', (_t, c) => {
    const v = untag(c.input);
    // The fixture file is written with sorted keys, so `input` only carries the insertion order when it is sorted.
    if (c.insertion_order === c.sorted_ensure_ascii_false) expect(pyJsonDumps(v, { ensureAscii: false })).toBe(c.insertion_order);
    expect(pyJsonDumps(v, { sortKeys: true })).toBe(c.sorted_default_ascii);
    expect(pyJsonDumps(v, { sortKeys: true, ensureAscii: false })).toBe(c.sorted_ensure_ascii_false);
  });

  it('uses default= for values json cannot encode, and rejects them otherwise', () => {
    const d = new Date(Date.UTC(2026, 0, 2));
    expect(pyJsonDumps({ d }, { default: () => '2026-01-02' })).toBe('{"d": "2026-01-02"}');
    expect(() => pyJsonDumps({ d })).toThrow(TypeError);
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    expect(() => pyJsonDumps(loop)).toThrow(/Circular/);
  });

  it('keeps insertion order without sort_keys (Map keeps integer-like keys in place)', () => {
    expect(pyJsonDumps({ b: 1, a: 2, B: 3, é: 4 }, { ensureAscii: false })).toBe('{"b": 1, "a": 2, "B": 3, "é": 4}');
    expect(pyJsonDumps(new Map<unknown, number>([['b', 1], ['1', 7], [2, 0]]))).toBe('{"b": 1, "1": 7, "2": 0}');
    expect(pyJsonDumps(new Map([[10, 'x'], [9, 'y']]), { sortKeys: true })).toBe('{"9": "y", "10": "x"}');
  });

  it('honours custom separators', () => {
    expect(pyJsonDumps({ a: [1, new PyFloat(2)] }, { separators: [',', ':'] })).toBe('{"a":[1,2.0]}');
  });
});

describe('Done fingerprints: sha256(json.dumps(snapshot, sort_keys=True, ensure_ascii=False)) (signoff-fingerprints.jsonl)', () => {
  it('has the exported rows', () => expect(fingerprints.length).toBe(53));

  it.each(fingerprints.map((r) => [r.id, r] as const))('%s', (_id, r) => {
    const typed = revivePy(applyPyTypes(r.snap, r.python_types));
    const text = pyJsonDumps(typed, { sortKeys: true, ensureAscii: false, default: String });
    expect(text).toBe(r.json_dumps_text);
    expect(sha256(text)).toBe(r.sha256);
  });

  it('refuses a number whose Python type is unknown instead of guessing', () => {
    expect(() => applyPyTypes({ site: { price: 19 } }, {})).toThrow(UntypedNumberError);
    expect(() => applyPyTypes({ q: 1.5 }, { q: 'int' })).toThrow(TypeError);
    expect(pyJsonDumps(applyPyTypes({ a: [19, 2] }, { 'a[0]': 'float', 'a[1]': 'int' }))).toBe('{"a": [19.0, 2]}');
  });
});

// Expected strings below were produced by CPython 3.12.9 `json.dumps(value, ...)` (image_desc.py:235 uses
// ensure_ascii=False, indent=2).
describe('pyJsonDumps indent (json.dumps(indent=...))', () => {
  const value = { b: [1, 2.5, null, true, 'é'], a: {}, c: [], d: { x: [{ y: 1 }] } };

  it('indent=2, ensure_ascii=False: newline per item, "," separator, empty containers stay inline', () => {
    expect(pyJsonDumps(value, { indent: 2, ensureAscii: false })).toBe(
      '{\n  "b": [\n    1,\n    2.5,\n    null,\n    true,\n    "é"\n  ],\n  "a": {},\n  "c": [],\n  "d": {\n    "x": [\n      {\n        "y": 1\n      }\n    ]\n  }\n}',
    );
  });

  it('nested empty containers and scalars', () => {
    expect(pyJsonDumps([], { indent: 2 })).toBe('[]');
    expect(pyJsonDumps({}, { indent: 2 })).toBe('{}');
    expect(pyJsonDumps([[], [{}]], { indent: 2 })).toBe('[\n  [],\n  [\n    {}\n  ]\n]');
    expect(pyJsonDumps('x', { indent: 2 })).toBe('"x"');
  });

  it('a manifest like image_desc.py writes', () => {
    const manifest = { manifest: { files: ['a.jpg', 'b.jpg'], n: 2, note: 'Café \u2122' } };
    expect(pyJsonDumps(manifest, { indent: 2, ensureAscii: false })).toBe(
      '{\n  "manifest": {\n    "files": [\n      "a.jpg",\n      "b.jpg"\n    ],\n    "n": 2,\n    "note": "Café ™"\n  }\n}',
    );
  });

  it('explicit separators win over the indent default; sort_keys and ensure_ascii still apply', () => {
    expect(pyJsonDumps({ a: [1, 2] }, { indent: 2, separators: [',', ':'] })).toBe('{\n  "a":[\n    1,\n    2\n  ]\n}');
    expect(pyJsonDumps({ a: [1, 2], é: 1 }, { indent: 2, sortKeys: true })).toBe('{\n  "a": [\n    1,\n    2\n  ],\n  "\\u00e9": 1\n}');
  });

  it('indent=0 still breaks lines; a string indent is used verbatim', () => {
    expect(pyJsonDumps([1, [2]], { indent: 0 })).toBe('[\n1,\n[\n2\n]\n]');
    expect(pyJsonDumps({ a: 1, b: [1] }, { indent: '\t' })).toBe('{\n\t"a": 1,\n\t"b": [\n\t\t1\n\t]\n}');
  });

  it('without indent nothing changes', () => {
    expect(pyJsonDumps({ a: [1, 2] })).toBe('{"a": [1, 2]}');
  });
});

