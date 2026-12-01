// How every compile entry point finishes: re-parse the old-format object with the OLD schema of its file (a shape the
// checkers do not take fails here, at the source) and hand back `{value}` deep-frozen like the old loaders' values, or
// every issue collected on the way. Entry points return results; only `compileStandardRules` throws.

import type { z } from 'zod';
import { deepFreeze } from '../deep-freeze';
import type { RuleSet } from '../load-all-rules';
import { COMPILED_SHAPE_INVALID, ruleIssuesFromZod, type RuleIssue } from '../rule-issue';

export type CompileResult<T> = { value: T } | { issues: RuleIssue[] };

/** Old file name in issues: `compiled/<RuleSet key>` (internal unit prefix, see rule-issue.ts). */
export type LegacyFileKey = keyof RuleSet;

/** Re-parse with the old schema; a refusal adds COMPILED_SHAPE_INVALID issues under `compiled/<file>`. */
export function reparseLegacy<S extends z.ZodType>(file: LegacyFileKey, schema: S, value: unknown, issues: RuleIssue[]): z.output<S> {
  const res = schema.safeParse(value);
  if (!res.success) issues.push(...ruleIssuesFromZod(res.error, { unit: `compiled/${file}`, code: COMPILED_SHAPE_INVALID }));
  // On a refusal the (undefined) data is never read: toCompileResult returns the issues instead of calling `value`.
  return res.data as z.output<S>;
}

/** `{value}` (deep-frozen) when no issue was collected, else `{issues}`. `value` runs only on success. */
export function toCompileResult<T>(issues: readonly RuleIssue[], value: () => T): CompileResult<T> {
  return issues.length ? { issues: [...issues] } : { value: deepFreeze(value()) };
}

/** One old file from one builder: build (collecting issues), re-parse, freeze. */
export function compileLegacyFile<S extends z.ZodType>(file: LegacyFileKey, schema: S, build: (issues: RuleIssue[]) => unknown): CompileResult<z.output<S>> {
  const issues: RuleIssue[] = [];
  const parsed = reparseLegacy(file, schema, build(issues), issues);
  return toCompileResult(issues, () => parsed);
}
