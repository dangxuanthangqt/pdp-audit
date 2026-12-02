// The sentence of a rule issue for the person fixing it: lib returns a message key + values, the screen translates
// (messages/{vi,en}/rule-issues.json, namespace `ruleIssues`; docs/i18n.md "lib returns a key"). The English `message`
// of the issue stays the technical line under it. Values are always strings (numbers already written out), and each
// key always gets the values its sentence uses (tests render every one in both languages).
//
//   a schema problem (UNIT_SCHEMA_INVALID with `detail`):
//     a known field rule (field-rules.ts)       ruleIssues.field.<id>
//     a missing field                           ruleIssues.zod.required
//     a number with decimals for an integer     ruleIssues.zod.not_integer
//     a price method that is not one            ruleIssues.zod.invalid_value  (allowed = the methods)
//     any other                                 ruleIssues.zod.<zodCode>
//   a guard of uploaded-value-guards.ts         ruleIssues.guard.<id> (`__proto__`, too deep, a unit twice)
//   any other issue                             ruleIssues.<CODE>, or ruleIssues.fallback for a code without a sentence

import type { RuleIssue, RuleIssueDetail } from '../rule-issue';
import { UNIT_SCHEMA_INVALID } from '../rule-issue';
import { fieldRuleOf } from './field-rules';
import { guardSentenceOf } from './uploaded-value-guards';
import viIssues from '@/messages/vi/rule-issues.json';

export interface IssueSentence {
  /** Full key, namespace included: `ruleIssues.UNUSED_PACKS`, `ruleIssues.zod.invalid_value`, … */
  readonly key: string;
  readonly params: Readonly<Record<string, string>>;
}

/** Zod 4 issue codes, each with a sentence. */
export const ZOD_ISSUE_CODES = [
  'invalid_type', 'invalid_value', 'unrecognized_keys', 'too_small', 'too_big', 'invalid_format',
  'invalid_union', 'invalid_key', 'invalid_element', 'not_multiple_of', 'custom',
] as const;

const NS = 'ruleIssues';
const listed = (values: readonly string[]): string => values.map((v) => JSON.stringify(v)).join(', ');
const hasCodeSentence = (code: string): boolean => Object.hasOwn(viIssues, code) && typeof (viIssues as Record<string, unknown>)[code] === 'string';

function lowerBound(d: RuleIssueDetail): string {
  if (d.origin === 'string') return d.minimum === 1 ? 'notEmpty' : 'minLength';
  if (d.origin === 'array' || d.origin === 'set') return 'minItems';
  return d.inclusive === false ? 'aboveValue' : 'minValue';
}

function upperBound(d: RuleIssueDetail): string {
  if (d.origin === 'string') return 'maxLength';
  if (d.origin === 'array' || d.origin === 'set') return 'maxItems';
  return d.inclusive === false ? 'belowValue' : 'maxValue';
}

function zodSentence(message: string, d: RuleIssueDetail): IssueSentence {
  const rule = fieldRuleOf(message);
  if (rule) return { key: `${NS}.field.${rule.id}`, params: {} };
  if (d.received === 'missing') return { key: `${NS}.zod.required`, params: {} };
  switch (d.zodCode) {
    case 'invalid_type':
      if (d.expected === 'int' && d.received === 'number') return { key: `${NS}.zod.not_integer`, params: {} };
      return { key: `${NS}.zod.invalid_type`, params: { expected: d.expected ?? 'other', received: d.received ?? 'other' } };
    case 'invalid_value':
      return { key: `${NS}.zod.invalid_value`, params: { allowed: listed(d.allowed ?? []) } };
    case 'invalid_union':
      return d.allowed ? { key: `${NS}.zod.invalid_value`, params: { allowed: listed(d.allowed) } } : { key: `${NS}.zod.invalid_union`, params: {} };
    case 'unrecognized_keys':
      return { key: `${NS}.zod.unrecognized_keys`, params: { keys: listed(d.keys ?? []) } };
    case 'too_small':
      return { key: `${NS}.zod.too_small`, params: { bound: lowerBound(d), minimum: String(d.minimum ?? '') } };
    case 'too_big':
      return { key: `${NS}.zod.too_big`, params: { bound: upperBound(d), maximum: String(d.maximum ?? '') } };
    case 'invalid_format':
      return { key: `${NS}.zod.invalid_format`, params: { format: d.format ?? 'other' } };
    default:
      return { key: `${NS}.zod.${(ZOD_ISSUE_CODES as readonly string[]).includes(d.zodCode) ? d.zodCode : 'custom'}`, params: {} };
  }
}

export function issueSentenceKey(issue: RuleIssue): IssueSentence {
  if (issue.code === UNIT_SCHEMA_INVALID && issue.detail) return zodSentence(issue.message, issue.detail);
  const guard = guardSentenceOf(issue.message);
  if (guard) return { key: `${NS}.guard.${guard}`, params: {} };
  return { key: hasCodeSentence(issue.code) ? `${NS}.${issue.code}` : `${NS}.fallback`, params: {} };
}
