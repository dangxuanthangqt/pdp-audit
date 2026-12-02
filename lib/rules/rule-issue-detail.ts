// What Zod knew about one schema problem, kept on the RuleIssue (`detail`) by ruleIssuesFromZod so a screen can say it
// in the reader's language (plan 261202-0025 phase 01: lib/rules/edit/issue-sentence-keys.ts picks the sentence). The
// English `message` stays the technical line; nothing here changes it.
//
// ruleIssuesFromZod sets `detail` NON-enumerable: `issue.detail` reads normally, but every existing payload and
// comparison (JSON of /api/rules, the rule-source snapshot, `toEqual` in the older tests) stays exactly what it was. A
// spread (`{ ...issue }`) or structuredClone drops it, which only makes the sentence fall back to the code's own.
// prepareRuleChange (lib/rules/edit) copies it onto the issues it returns as a plain field.

import type { z } from 'zod';

export interface RuleIssueDetail {
  /** Zod's issue code: invalid_type, invalid_value, unrecognized_keys, too_small, too_big, invalid_format, custom, … */
  readonly zodCode: string;
  /** The type Zod expected (`string`, `number`, `int`, `boolean`, `object`, `array`). */
  readonly expected?: string;
  /** The type of the value found: `string`, `number`, `boolean`, `object`, `array`, `null`, or `missing`. */
  readonly received?: string;
  /** Unknown keys of an object. */
  readonly keys?: readonly string[];
  /** The values a list (enum, literal) or a price method allows. */
  readonly allowed?: readonly string[];
  /** What a bound applies to: `string` (characters), `array` (items), `number`. */
  readonly origin?: string;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly inclusive?: boolean;
  /** A string format, e.g. `date`. */
  readonly format?: string;
}

type ZodIssue = z.core.$ZodIssue;
type Facts = Partial<Record<'expected' | 'origin' | 'format' | 'minimum' | 'maximum' | 'inclusive' | 'keys' | 'values' | 'options', unknown>>;

const typeName = (v: unknown): string => (v === undefined ? 'missing' : v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
const valueAt = (value: unknown, parts: readonly PropertyKey[]): unknown =>
  parts.reduce<unknown>((cur, p) => (cur !== null && typeof cur === 'object' && Object.hasOwn(cur, p) ? (cur as Record<PropertyKey, unknown>)[p] : undefined), value);
const text = (v: unknown): string => (typeof v === 'string' ? v : JSON.stringify(v));
const isBound = (v: unknown): v is number | bigint => typeof v === 'number' || typeof v === 'bigint';

/** `leaf`: the problem as reported (after unwrapping unions and record keys); `path`: where it is in the parsed value;
 *  `found`: the parsed value when the caller passed it (then `received` names what is at the path). */
export function zodIssueDetail(leaf: ZodIssue, path: readonly PropertyKey[], found: { value: unknown } | null): RuleIssueDetail {
  const i = leaf as ZodIssue & Facts;
  const typed = leaf.code === 'invalid_type' || leaf.code === 'invalid_value';
  const allowed = Array.isArray(i.values) ? i.values : Array.isArray(i.options) ? i.options : undefined;
  return {
    zodCode: leaf.code,
    ...(typeof i.expected === 'string' && { expected: i.expected }),
    ...(typed && found && { received: typeName(valueAt(found.value, path)) }),
    ...(Array.isArray(i.keys) && { keys: i.keys.map(String) }),
    ...(allowed && { allowed: allowed.map(text) }),
    ...(typeof i.origin === 'string' && leaf.code !== 'invalid_key' && { origin: i.origin }),
    ...(isBound(i.minimum) && { minimum: Number(i.minimum) }),
    ...(isBound(i.maximum) && { maximum: Number(i.maximum) }),
    ...(typeof i.inclusive === 'boolean' && { inclusive: i.inclusive }),
    ...(typeof i.format === 'string' && { format: i.format }),
  };
}

/** The issue with `detail` attached as a non-enumerable property (see the top of this file). */
export function withHiddenDetail<T extends object>(issue: T, detail: RuleIssueDetail): T {
  return Object.defineProperty(issue, 'detail', { value: detail, enumerable: false, writable: false, configurable: true });
}
