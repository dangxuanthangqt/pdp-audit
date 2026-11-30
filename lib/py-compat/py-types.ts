// Re-attach Python's int/float distinction to JSON-parsed data, using a `python_types` map
// (scripts/python/README.md "Python types per field"; same shape as `odoo_products.data_types`):
//   path -> "int" | "float" | "str" | "bool" | "None"; dict key `a.b`, list element `a[0]`, all-str list `a[]`.
// Numbers typed "float" become PyFloat so pyJsonDumps writes `19.0`. A number without an entry is an error: the
// type cannot be guessed from the value (19 may be Python 19 or 19.0), and guessing breaks fingerprints.

import { PyFloat } from './py-float';

export type PythonTypeName = 'int' | 'float' | 'str' | 'bool' | 'None';
export type PythonTypes = Readonly<Record<string, PythonTypeName>>;

export class UntypedNumberError extends Error {
  constructor(readonly path: string) {
    super(`No Python type recorded for the number at "${path}": cannot tell int from float`);
    this.name = 'UntypedNumberError';
  }
}

const join = (prefix: string, key: string): string => (prefix ? `${prefix}.${key}` : key);

/** Deep copy of `value` where every number typed "float" is a PyFloat. `prefix` is the path of `value` itself. */
export function applyPyTypes(value: unknown, types: PythonTypes, prefix = ''): unknown {
  if (typeof value === 'number') {
    const t = types[prefix];
    if (t === 'float') return new PyFloat(value);
    if (t === 'int') {
      if (!Number.isInteger(value)) throw new TypeError(`"${prefix}" is typed int but holds ${value}`);
      return value;
    }
    throw new UntypedNumberError(prefix);
  }
  if (Array.isArray(value)) return value.map((x, i) => applyPyTypes(x, types, `${prefix}[${i}]`));
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, x]) => [k, applyPyTypes(x, types, join(prefix, k))]));
  }
  return value;
}
