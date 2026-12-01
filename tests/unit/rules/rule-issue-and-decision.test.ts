import { z } from 'zod';
import { describe, expect, it } from 'vitest';
import { Decision, TextItem, textValue } from '@/lib/rules/decision-schema';
import {
  catalogUnitKey,
  formatIssue,
  issuePath,
  joinIssuePath,
  productTypeUnitKey,
  ruleIssuesFromZod,
  sharedUnitKey,
} from '@/lib/rules/rule-issue';

const zodError = (schema: z.ZodType, value: unknown) => {
  const res = schema.safeParse(value);
  if (res.success) throw new Error('expected a failure');
  return res.error;
};

describe('RuleIssue: unit keys, paths and the display line', () => {
  it('builds the three kinds of unit key', () => {
    expect([productTypeUnitKey('lovepop-card'), sharedUnitKey('seasons'), catalogUnitKey('PRICE-ODOO-MSRP')]).toEqual([
      'product-types/lovepop-card',
      'shared/seasons',
      'catalog/PRICE-ODOO-MSRP',
    ]);
  });

  it('formatIssue: `<unit> › <path>: <message>`, or `<unit>: <message>` for the whole unit', () => {
    expect(formatIssue({ unit: 'product-types/lovepop-card', path: 'price.prices.non_license', message: 'm' })).toBe(
      'product-types/lovepop-card › price.prices.non_license: m',
    );
    expect(formatIssue({ unit: 'shared/seasons', path: '', message: 'm' })).toBe('shared/seasons: m');
  });

  it('turns a zod path into `a.b[1].c` and joins paths', () => {
    expect(issuePath(['price', 'packs', 1, 'size'])).toBe('price.packs[1].size');
    expect(issuePath([0, 'x'])).toBe('[0].x');
    expect(issuePath(['recipients', 'Any mom', 'words', 2])).toBe('recipients.Any mom.words[2]');
    expect(issuePath([])).toBe('');
    expect([joinIssuePath('price', 'packs[0]'), joinIssuePath('price.packs', '[0].size'), joinIssuePath('', 'a'), joinIssuePath('a', '')]).toEqual([
      'price.packs[0]',
      'price.packs[0].size',
      'a',
      'a',
    ]);
  });

  it('ruleIssuesFromZod lists every problem with the unit, code, severity and path prefix', () => {
    const schema = z.strictObject({ a: z.number(), b: z.array(z.string()) });
    expect(ruleIssuesFromZod(zodError(schema, { a: 'x', b: ['ok', 1] }), { unit: 'shared/x', code: 'C', severity: 'warning', pathPrefix: 'value' })).toEqual([
      { severity: 'warning', code: 'C', unit: 'shared/x', path: 'value.a', message: 'Invalid input: expected number, received string' },
      { severity: 'warning', code: 'C', unit: 'shared/x', path: 'value.b[1]', message: 'Invalid input: expected string, received number' },
    ]);
    expect(ruleIssuesFromZod(zodError(z.number(), 'x'), { unit: 'u' })[0]).toMatchObject({ severity: 'error', code: 'UNIT_SCHEMA_INVALID', path: '' });
  });

  it('a union reports the problems of the one branch the value matched, else the union message', () => {
    const list = z.array(TextItem);
    expect(ruleIssuesFromZod(zodError(list, ['a', { value: 'b', decision: { decided_by: 'Vi' } }]), { unit: 'u' }).map(formatIssue)).toEqual([
      'u › [1].decision.source: Invalid input: expected string, received undefined',
    ]);
    expect(ruleIssuesFromZod(zodError(list, [5]), { unit: 'u' }).map(formatIssue)).toEqual(['u › [0]: expected a string or { value, decision }']);
  });

  it('a refused record key reports why, at the key', () => {
    const schema = z.record(z.string().refine((k) => k !== 'bad', 'not this key'), z.number());
    expect(ruleIssuesFromZod(zodError(schema, { ok: 1, bad: 2 }), { unit: 'u', pathPrefix: 'm' }).map(formatIssue)).toEqual(['u › m.bad: not this key']);
  });
});

describe('Decision and word-list entries', () => {
  it('accepts who + source, with an optional ISO date and note', () => {
    expect(Decision.parse({ decided_by: 'Python tool', source: 'Port 1:1 từ Python' })).toEqual({ decided_by: 'Python tool', source: 'Port 1:1 từ Python' });
    expect(Decision.safeParse({ decided_by: 'Vi', decided_on: '2026-11-12', source: 'chat', note: 'n' }).success).toBe(true);
  });

  it.each([
    ['empty decided_by', { decided_by: '', source: 's' }],
    ['no source', { decided_by: 'Vi' }],
    ['not a date', { decided_by: 'Vi', source: 's', decided_on: '12/11/2026' }],
    ['impossible date', { decided_by: 'Vi', source: 's', decided_on: '2026-02-30' }],
    ['empty note', { decided_by: 'Vi', source: 's', note: '' }],
    ['unknown key', { decided_by: 'Vi', source: 's', by: 'x' }],
  ])('rejects %s', (_name, value) => expect(Decision.safeParse(value).success).toBe(false));

  it('a word is a string or { value, decision }; textValue reads the word', () => {
    const d = { decided_by: 'Vi', source: 'chat' };
    expect([textValue('Lovepop'), textValue(TextItem.parse({ value: 'Plushpop', decision: d }))]).toEqual(['Lovepop', 'Plushpop']);
    expect(TextItem.safeParse({ value: 'x' }).success).toBe(false);
    expect(TextItem.safeParse({ value: 'x', decision: d, note: 'n' }).success).toBe(false);
  });
});
