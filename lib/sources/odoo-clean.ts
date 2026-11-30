// Odoo cell cleaning (Python `_clean`) and the Python type of every value (`python_types`, README of scripts/python).
//
// Python reads numbers with openpyxl as int or float, then `_clean` turns an integral float into an int. So after
// cleaning, an integral number is an `int` and any other number a `float`: the type follows from the value, and
// `odoo_products.data_types` records it for fingerprints (19.0 vs 19, see lib/py-compat/py-types.ts).

import type { PythonTypeName, PythonTypes } from '@/lib/py-compat/py-types';
import { pyStrip } from '@/lib/py-compat/str-methods';

/** A worksheet cell as the reader hands it over: text, number, boolean, date or empty. */
export type OdooCell = string | number | boolean | Date | null;

const pad = (n: number, w = 2): string => String(n).padStart(w, '0');

/** `datetime.isoformat()` of a naive datetime: seconds, plus microseconds only when non-zero. */
function isoNaive(d: Date): string {
  const base =
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
  const ms = d.getUTCMilliseconds();
  return ms ? `${base}.${pad(ms, 3)}000` : base;
}

/** Python `_clean`: stripped text or null for blank, dates as ISO text, everything else unchanged. */
export function cleanCell(v: OdooCell | undefined): string | number | boolean | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string') return pyStrip(v) || null;
  if (v instanceof Date) return isoNaive(v); // exceljs hands a serial date over as the same wall clock in UTC
  return v;
}

function typeName(v: unknown): PythonTypeName {
  if (v === null || v === undefined) return 'None';
  if (typeof v === 'boolean') return 'bool';
  if (typeof v === 'number') return Number.isInteger(v) ? 'int' : 'float';
  return 'str';
}

/** Python type of every scalar leaf, keyed by path: `a.b`, `a[0]`, and `a[]` for a non-empty list of only strings. */
export function pythonTypesOf(value: unknown, prefix = '', out: Record<string, PythonTypeName> = {}): PythonTypes {
  if (Array.isArray(value)) {
    if (value.length && value.every((x) => typeof x === 'string')) out[`${prefix}[]`] = 'str';
    else value.forEach((x, i) => pythonTypesOf(x, `${prefix}[${i}]`, out));
  } else if (value !== null && typeof value === 'object') {
    for (const [k, x] of Object.entries(value)) pythonTypesOf(x, prefix ? `${prefix}.${k}` : k, out);
  } else {
    out[prefix] = typeName(value);
  }
  return out;
}
