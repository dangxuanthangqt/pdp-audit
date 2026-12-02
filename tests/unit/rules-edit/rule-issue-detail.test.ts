// RuleIssue.detail (plan 261202-0025 phase 01): what Zod knew about a schema problem (its code, the expected type, the
// allowed values, the unknown keys, the bound), kept so a screen can say it in Vietnamese. Only added: `message`,
// `path` and `code` stay exactly what they were (the older rule tests pin them), and issues not from Zod have none.
import { describe, expect, it } from 'vitest';
import { NO_PRICE_RULE } from '@/lib/rules/rule-issue';
import { checkIssue } from '@/lib/rules/standard/issue-severity';
import { parseProductType, parseSharedUnit } from '@/lib/rules/standard/parse-standard-units';

const BASE = { configuration: 'Test Card', group: 'card', audited: true };
const issuesOf = (raw: unknown) => {
  const res = parseProductType(raw);
  if (!('issues' in res)) throw new Error('expected the product type to be refused');
  return res.issues;
};
const at = (raw: unknown, path: string) => {
  const found = issuesOf(raw).find((i) => i.path === path);
  if (!found) throw new Error(`no issue at ${path}: ${JSON.stringify(issuesOf(raw))}`);
  return found;
};

describe('ruleIssuesFromZod fills detail', () => {
  it('a value outside its list: the allowed values (message, path, code unchanged)', () => {
    const issue = at({ ...BASE, group: 'cards' }, 'group');
    expect(issue.detail).toMatchObject({ zodCode: 'invalid_value', allowed: ['card', 'sentiment-set', 'floral', 'sized', 'pack-bundle', 'not-audited', 'ungrouped'] });
    expect([issue.code, issue.message]).toEqual(['UNIT_SCHEMA_INVALID', 'Invalid option: expected one of "card"|"sentiment-set"|"floral"|"sized"|"pack-bundle"|"not-audited"|"ungrouped"']);
  });

  it('a wrong type: expected and received; a missing field: received "missing"', () => {
    expect(at({ ...BASE, audited: 'yes' }, 'audited').detail).toEqual({ zodCode: 'invalid_type', expected: 'boolean', received: 'string' });
    expect(at({ group: 'card', audited: true }, 'configuration').detail).toEqual({ zodCode: 'invalid_type', expected: 'string', received: 'missing' });
    expect(at({ configuration: 'Test Card', audited: true }, 'group').detail).toMatchObject({ zodCode: 'invalid_value', received: 'missing' });
    expect(at({ ...BASE, price: { method: 'fixed', prices: {}, single_item: null } }, 'price.single_item').detail).toMatchObject({ received: 'null' });
  });

  it('unknown keys, a bound, a date format', () => {
    expect(at({ ...BASE, colour: 'red' }, '').detail).toEqual({ zodCode: 'unrecognized_keys', keys: ['colour'] });
    expect(at({ ...BASE, configuration: '' }, 'configuration').detail).toMatchObject({ zodCode: 'too_small', origin: 'string', minimum: 1, inclusive: true });
    const decision = { decided_by: 'Vi', source: 'chat', decided_on: '2026-13-45' };
    expect(at({ ...BASE, decision }, 'decision.decided_on').detail).toMatchObject({ zodCode: 'invalid_format', format: 'date' });
  });

  it('an unknown price method: the methods allowed', () => {
    const issue = at({ ...BASE, price: { method: 'cheapest' } }, 'price.method');
    expect(issue.detail).toMatchObject({ zodCode: 'invalid_union', allowed: ['fixed', 'variants', 'wreath_age', 'nesting', 'peer_mode', 'by_pack_size', 'by_variant_keyword', 'pack'] });
  });

  it('a refinement keeps its own message as the key to its sentence; a shared unit too', () => {
    expect(at({ ...BASE, name: { rule: 'pass_all', patterns: ['x'] } }, 'name')).toMatchObject({ message: 'exactly one of patterns, pattern_set or rule is required', detail: { zodCode: 'custom' } });
    const res = parseSharedUnit('thresholds', { old_sku_max: 'many' });
    expect('issues' in res && res.issues[0]!.detail).toEqual({ zodCode: 'invalid_type', expected: 'number', received: 'string' });
  });

  it('issues of a check (not from Zod) have no detail', () => {
    expect(checkIssue(NO_PRICE_RULE, 'product-types/x', '', 'no price rule')).not.toHaveProperty('detail');
  });
});
