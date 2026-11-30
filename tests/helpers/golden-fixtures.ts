import fs from 'node:fs';
import path from 'node:path';
import { PyFloat } from '@/lib/py-compat/py-float';

/** Golden fixtures exported from the Python tool (phase 00). */
export const GOLDEN_DIR = path.resolve(import.meta.dirname, '..', 'fixtures', 'golden');

type Reviver = (key: string, value: unknown, context?: { source?: string }) => unknown;

/**
 * JSON.parse that keeps integers beyond 2^53 exact (as bigint) using the reviver source text (Node >= 21).
 * Python ints are unbounded; the fixtures contain 2**63, 10**20, 9 * 30 ...
 */
export function parseJsonExact(text: string): unknown {
  const reviver: Reviver = (_key, value, context) => {
    if (typeof value === 'number' && !Number.isSafeInteger(value) && context?.source && /^-?\d+$/.test(context.source)) {
      return BigInt(context.source);
    }
    return value;
  };
  return JSON.parse(text, reviver as Parameters<typeof JSON.parse>[1]);
}

export function readGoldenJson<T = unknown>(name: string): T {
  return parseJsonExact(fs.readFileSync(path.join(GOLDEN_DIR, name), 'utf8')) as T;
}

export function readGoldenJsonl<T = unknown>(name: string): T[] {
  return fs
    .readFileSync(path.join(GOLDEN_DIR, name), 'utf8')
    .split('\n')
    .filter((l) => l.trim() !== '')
    .map((l) => parseJsonExact(l) as T);
}

/**
 * Undo the fixture tagging of `scripts/python/export-pycompat-cases.py` (`tag()`): `{"$float": "19.0"}` becomes a
 * PyFloat, `{"$dict": [[k, v], ...]}` (a dict with non-string keys) becomes a Map.
 */
export function untag(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(untag);
  if (v !== null && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    const keys = Object.keys(o);
    if (keys.length === 1 && keys[0] === '$float' && typeof o.$float === 'string') return PyFloat.fromRepr(o.$float);
    if (keys.length === 1 && keys[0] === '$dict' && Array.isArray(o.$dict)) {
      return new Map((o.$dict as [unknown, unknown][]).map(([k, x]) => [untag(k), untag(x)]));
    }
    return Object.fromEntries(keys.map((k) => [k, untag(o[k])]));
  }
  return v;
}

/** A tagged fixture value as a plain JS number (PyFloat unwrapped, bigint converted). */
export function asNumber(v: unknown): number {
  const u = untag(v);
  if (u instanceof PyFloat) return u.value;
  if (typeof u === 'bigint') return Number(u);
  if (typeof u === 'number') return u;
  throw new TypeError(`not a number: ${JSON.stringify(v)}`);
}
