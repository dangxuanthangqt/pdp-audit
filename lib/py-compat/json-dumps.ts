// Python `json.dumps` byte-for-byte: Done fingerprints and image fingerprints hash this text (sha256), so one
// character of difference re-opens every signed-off product. Facts: pycompat-cases.json `json_dumps`,
// signoff-fingerprints.jsonl.
//
// Value mapping: null → null; boolean; string; bigint and integral JS numbers → Python int; PyFloat and
// non-integral numbers → Python float (repr, `NaN` / `Infinity`); arrays → lists; plain objects → dicts with str
// keys; Map → dicts whose keys may be str / number / bigint / boolean / null / PyFloat (Python int/float/bool/None
// keys). Anything else goes through `default` (Python `default=str` → pass `String`), or throws TypeError.

import { pyFloatRepr, PyFloat } from './py-float';
import { comparePyValues } from './sorting';

export interface PyJsonDumpsOptions {
  /** `sort_keys` (default false). Keys are sorted by their Python value before they are turned into strings. */
  sortKeys?: boolean;
  /** `ensure_ascii` (default true, like Python). */
  ensureAscii?: boolean;
  /**
   * `indent`: a number of spaces or a string, one item per line (`json.dumps(indent=2)`). Python's default item
   * separator becomes `,` when `indent` is given; an explicit `separators` still wins. Empty containers stay `[]` / `{}`.
   */
  indent?: number | string;
  /** `separators` (default `[', ', ': ']`, or `[',', ': ']` with `indent`). */
  separators?: readonly [item: string, key: string];
  /** `default`: called for values json cannot encode; its result is encoded instead. */
  default?: (value: unknown) => unknown;
}

const SHORT: Record<string, string> = { '"': '\\"', '\\': '\\\\', '\n': '\\n', '\r': '\\r', '\t': '\\t', '\b': '\\b', '\f': '\\f' };
const hex4 = (n: number): string => `\\u${n.toString(16).padStart(4, '0')}`;

/** `json.encoder.py_encode_basestring(_ascii)`. */
export function pyJsonString(s: string, ensureAscii = true): string {
  let out = '"';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]!;
    const c = s.charCodeAt(i);
    const short = SHORT[ch];
    if (short) out += short;
    else if (c < 0x20 || (ensureAscii && c > 0x7e)) out += hex4(c); // UTF-16 units = Python's surrogate pairs
    else out += ch;
  }
  return out + '"';
}

function floatText(x: number): string {
  if (Number.isNaN(x)) return 'NaN';
  if (!Number.isFinite(x)) return x > 0 ? 'Infinity' : '-Infinity';
  return pyFloatRepr(x);
}

function numberText(x: number): string {
  return Number.isInteger(x) ? BigInt(x).toString() : floatText(x);
}

function keyText(k: unknown): string {
  if (typeof k === 'string') return k;
  if (k instanceof PyFloat) return floatText(k.value);
  if (k === true) return 'true';
  if (k === false) return 'false';
  if (k === null) return 'null';
  if (typeof k === 'bigint') return k.toString();
  if (typeof k === 'number') return numberText(k);
  throw new TypeError(`keys must be str, int, float, bool or None, not ${typeof k}`);
}

const isPlainObject = (v: object): boolean => {
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
};

/** `json.dumps(value, sort_keys=..., ensure_ascii=..., separators=..., default=...)`. */
export function pyJsonDumps(value: unknown, opts: PyJsonDumpsOptions = {}): string {
  const ensureAscii = opts.ensureAscii ?? true;
  const unit = opts.indent === undefined ? null : typeof opts.indent === 'number' ? ' '.repeat(Math.max(0, opts.indent)) : opts.indent;
  const [itemSep, keySep] = opts.separators ?? [unit === null ? ', ' : ',', ': '];
  const active = new Set<object>();

  /** Wraps the encoded members: one per line at `level` when indenting, else joined by the item separator. */
  const wrap = (open: string, close: string, parts: string[], level: number): string => {
    if (!parts.length) return open + close;
    if (unit === null) return open + parts.join(itemSep) + close;
    const inner = `\n${unit.repeat(level + 1)}`;
    return `${open}${inner}${parts.join(itemSep + inner)}\n${unit.repeat(level)}${close}`;
  };

  const encode = (v: unknown, level = 0): string => {
    if (v === null) return 'null';
    if (v === true) return 'true';
    if (v === false) return 'false';
    if (typeof v === 'string') return pyJsonString(v, ensureAscii);
    if (typeof v === 'number') return numberText(v);
    if (typeof v === 'bigint') return v.toString();
    if (v instanceof PyFloat) return floatText(v.value);
    if (typeof v === 'object' && (Array.isArray(v) || v instanceof Map || isPlainObject(v))) {
      if (active.has(v)) throw new Error('ValueError: Circular reference detected');
      active.add(v);
      try {
        return Array.isArray(v) ? encodeList(v, level) : encodeDict(v instanceof Map ? [...v] : Object.entries(v), level);
      } finally {
        active.delete(v);
      }
    }
    if (opts.default) return encode(opts.default(v), level);
    throw new TypeError(`Object of type ${typeof v} is not JSON serializable`);
  };

  const encodeList = (items: unknown[], level: number): string => wrap('[', ']', items.map((x) => encode(x, level + 1)), level);

  const encodeDict = (entries: [unknown, unknown][], level: number): string => {
    const items = opts.sortKeys ? [...entries].sort((a, b) => comparePyValues(a[0], b[0])) : entries;
    return wrap('{', '}', items.map(([k, x]) => `${pyJsonString(keyText(k), ensureAscii)}${keySep}${encode(x, level + 1)}`), level);
  };

  return encode(value);
}
