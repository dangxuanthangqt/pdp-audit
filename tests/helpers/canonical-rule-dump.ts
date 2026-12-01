// Order-preserving view of a rule value for the equivalence gate: `toStrictEqual` ignores object key order, but the
// checkers do not (occasion order decides season results, trademark order the reason text, Map order the pack sizes).

/** Object keys, Map entries and array items in order; `undefined` stays visible. */
export function canonicalRuleDump(v: unknown): unknown {
  if (v === undefined) return '<undefined>';
  if (v instanceof Map) return { '<Map>': [...v].map(([k, x]) => [k, canonicalRuleDump(x)]) };
  if (Array.isArray(v)) return v.map(canonicalRuleDump);
  if (v !== null && typeof v === 'object') return { '<keys>': Object.entries(v).map(([k, x]) => [k, canonicalRuleDump(x)]) };
  return v;
}
