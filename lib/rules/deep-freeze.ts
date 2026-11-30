// Python's `load_yaml()` hands every caller a fresh dict (runner.py:143 does `setdefault` on the result), so mutating
// it is harmless there. Here the loaded value is cached and shared, so it is frozen: a stray write throws a
// TypeError at the writer instead of silently changing the rules for every later check.

const readOnly = (name: string) => () => {
  throw new TypeError(`Cannot ${name} a rule Map: loaded rules are read-only (copy before changing)`);
};

/** Freezes plain objects, arrays and Maps (their mutators throw) in place, recursively, and returns the value. */
export function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== 'object' || Object.isFrozen(value)) return value;
  if (value instanceof Map) {
    for (const [k, v] of value) {
      deepFreeze(k);
      deepFreeze(v);
    }
    for (const method of ['set', 'delete', 'clear'] as const) {
      Object.defineProperty(value, method, { value: readOnly(method), enumerable: false });
    }
  } else {
    for (const v of Object.values(value)) deepFreeze(v);
  }
  return Object.freeze(value);
}
