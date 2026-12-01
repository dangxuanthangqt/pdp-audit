// Find what an annotation path points at inside a raw unit value (before the unit schema parses it). Paths use the
// history grammar (rule-path.ts): `price.prices.license`, `price.packs[size=3]` (every given key field must match and
// exactly one element may: add a key field when two match), `keywords[=stocking]`, `range[1]`, and for `not_sold` only a
// `*` segment for every key or element at that level. A path that points at nothing is an error that says what was
// missing, so a renamed configuration or a removed item in Python stops the import instead of losing the annotation.

import { parseRulePath, RulePathError, type RulePathSegment } from '../history/rule-path';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);

/** One place a path reached: `container[key]` holds `value` (no container: the unit itself). */
export interface AnnotationTarget {
  readonly container: Obj | unknown[] | null;
  readonly key: string | number;
  readonly value: unknown;
}

const keyText = (v: unknown): string => (typeof v === 'string' ? v : JSON.stringify(v));
const wordOf = (v: unknown): unknown => (isObj(v) ? v.value : v);

function step(t: AnnotationTarget, seg: RulePathSegment, wildcard: boolean): AnnotationTarget[] | string {
  const v = t.value;
  if ('key' in seg) {
    if (seg.key === '*' && wildcard) {
      if (Array.isArray(v)) return v.map((value, key) => ({ container: v, key, value }));
      if (isObj(v)) return Object.entries(v).map(([key, value]) => ({ container: v, key, value }));
      return `"*" needs a map or a list, found ${keyText(v)}`;
    }
    if (!isObj(v) || !Object.hasOwn(v, seg.key)) return `no field "${seg.key}"`;
    return [{ container: v, key: seg.key, value: v[seg.key] }];
  }
  if (!Array.isArray(v)) return `a list selector needs a list, found ${keyText(v)}`;
  let hits: number[];
  if ('index' in seg) hits = seg.index < v.length ? [seg.index] : [];
  else if ('value' in seg) hits = v.flatMap((el, i) => (wordOf(el) === seg.value ? [i] : []));
  else hits = v.flatMap((el, i) => (isObj(el) && seg.match.every(([k, want]) => el[k] !== undefined && String(el[k]) === want) ? [i] : []));
  if (hits.length === 0) return 'no such element';
  if (hits.length > 1) return `${hits.length} elements match: add a key field`;
  return [{ container: v, key: hits[0]!, value: v[hits[0]!] }];
}

/** Every place `path` reaches in `unit` (several only through `*`), or why it reaches none. */
export function annotationTargets(unit: Obj, path: string, opts: { wildcard: boolean }): AnnotationTarget[] | string {
  let segments: RulePathSegment[];
  try {
    segments = parseRulePath(path);
  } catch (err) {
    if (err instanceof RulePathError) return err.message;
    throw err;
  }
  let targets: AnnotationTarget[] = [{ container: null, key: '', value: unit }];
  for (const seg of segments) {
    const next: AnnotationTarget[] = [];
    for (const t of targets) {
      const res = step(t, seg, opts.wildcard);
      if (typeof res === 'string') return res;
      next.push(...res);
    }
    targets = next;
  }
  return targets.length ? targets : 'no such element';
}

/**
 * Put `decision` on the target: an object gets a `decision` field, a word of a list becomes `{value, decision}`.
 * Returns why not when the target cannot carry one (a number, a field that already has a decision).
 */
export function setDecision(t: AnnotationTarget, decision: unknown): string | null {
  if (isObj(t.value)) {
    if (t.value.decision !== undefined) return 'already has a decision';
    t.value.decision = decision;
    return null;
  }
  if (typeof t.value === 'string' && Array.isArray(t.container)) {
    t.container[t.key as number] = { value: t.value, decision };
    return null;
  }
  return `${keyText(t.value)} cannot carry a decision (point at the object or list word that holds it)`;
}
