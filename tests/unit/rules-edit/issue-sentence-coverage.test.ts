// The sentence of an issue for the person fixing it (plan 261202-0025 phase 01): lib returns a key + values, the
// screen translates (messages/{vi,en}/rule-issues.json). Every issue code the rules code exports has a sentence in both
// languages, so does every Zod issue code and every field rule; the values each sentence uses are always given.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { FIELD_RULES } from '@/lib/rules/edit/field-rules';
import { GUARD_SENTENCES } from '@/lib/rules/edit/uploaded-value-guards';
import { issueSentenceKey, ZOD_ISSUE_CODES } from '@/lib/rules/edit/issue-sentence-keys';
import { COMPILED_SHAPE_INVALID, ruleIssuesFromZod, type RuleIssue } from '@/lib/rules/rule-issue';
import { ProductType } from '@/lib/rules/standard/schemas-product-type';
import { SHARED_UNIT_SCHEMAS } from '@/lib/rules/standard/schemas-shared';
import en from '@/messages/en/index.ts';
import viMessages from '@/messages/vi/index.ts';

/** `export const X = 'X'` anywhere under lib/rules: the issue codes (other constants hold names, not codes). */
function exportedCodes(): string[] {
  const out: string[] = [];
  const walk = (dir: string): void => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (p.endsWith('.ts')) for (const m of fs.readFileSync(p, 'utf8').matchAll(/export const ([A-Z][A-Z0-9_]+) = '([^']*)'/g)) if (m[1] === m[2]) out.push(m[1]!);
    }
  };
  walk(path.resolve('lib/rules'));
  return [...new Set(out)].sort();
}

const BASE = { configuration: 'Test Card', group: 'card', audited: true };
const zodIssues = (schema: { safeParse: (v: unknown) => { error?: unknown } }, raw: unknown): RuleIssue[] => {
  const res = schema.safeParse(raw) as { error?: Parameters<typeof ruleIssuesFromZod>[0] };
  return res.error ? ruleIssuesFromZod(res.error, { unit: 'product-types/test-card', value: raw }) : [];
};
/** Real schema problems covering every sentence that takes values. */
const SAMPLE_ISSUES: RuleIssue[] = [
  ...zodIssues(ProductType, { ...BASE, group: 'cards', audited: 'yes', colour: 1, configuration: '' }),
  ...zodIssues(ProductType, { group: 'card', audited: true }),
  ...zodIssues(ProductType, { ...BASE, price: { method: 'cheapest' }, decision: { decided_by: 'Vi', source: 's', decided_on: '2026-13-01' } }),
  ...zodIssues(ProductType, { ...BASE, name: { patterns: [] } }),
  ...zodIssues(ProductType, { ...BASE, price: { method: 'pack', packs: [{ name: 'p', size: 0, non_license: 1, license: 1 }] } }),
  ...zodIssues(ProductType, { ...BASE, price: { method: 'by_pack_size', by_pack_size: [{ size: 1.5 }] } }),
  ...zodIssues(SHARED_UNIT_SCHEMAS.seasons, { occasions: [{ occasion: 'x', range: ['a', 'b', 'c'] }] }),
  ...zodIssues(ProductType, { ...BASE, audited: false, price: { method: 'fixed', prices: {} }, name: { rule: 'pass_all' } }),
];

const { createTranslator } = await vi.importActual<typeof import('next-intl')>('next-intl');
const translators = (['vi', 'en'] as const).map((locale) => {
  const messages = locale === 'vi' ? viMessages : en;
  const onError = (e: Error): never => {
    throw e;
  };
  return { locale, messages, t: createTranslator({ locale, messages, onError } as never) as unknown as (key: string, values: Record<string, string>) => string };
});
const has = (messages: unknown, key: string): boolean => {
  const leaf = key.split('.').reduce<unknown>((node, part) => (node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined), messages);
  return typeof leaf === 'string' && leaf.trim() !== '';
};

describe('issue sentences', () => {
  it('every issue code exported under lib/rules has a sentence in vi and en', () => {
    const codes = exportedCodes();
    expect(codes).toEqual(expect.arrayContaining(['UNIT_SCHEMA_INVALID', 'RULE_FILE_INVALID', 'SOURCE_COPY_INVALID', 'CATALOG_PARAM_DANGLING']));
    expect(codes).not.toContain('WHOLE_RULES_UNIT'); // `'rules'`: a unit key, not a code
    for (const { locale, messages } of translators) for (const code of codes) expect(has(messages, `ruleIssues.${code}`), `${locale} ${code}`).toBe(true);
  });

  it('every Zod issue code, every field rule and the fallback have a sentence in vi and en', () => {
    const keys = [...ZOD_ISSUE_CODES.map((c) => `ruleIssues.zod.${c}`), 'ruleIssues.zod.required', 'ruleIssues.zod.not_integer', ...Object.keys(GUARD_SENTENCES).map((id) => `ruleIssues.guard.${id}`), ...FIELD_RULES.map((r) => `ruleIssues.field.${r.id}`), 'ruleIssues.fallback'];
    for (const { locale, messages } of translators) for (const key of keys) expect(has(messages, key), `${locale} ${key}`).toBe(true);
  });

  it('chooses the key: field rule, Zod code, missing field, discriminator, code, fallback', () => {
    const keyOf = (pred: (i: RuleIssue) => boolean) => issueSentenceKey(SAMPLE_ISSUES.find(pred)!);
    expect(keyOf((i) => i.path === 'group')).toEqual({ key: 'ruleIssues.zod.invalid_value', params: { allowed: '"card", "sentiment-set", "floral", "sized", "pack-bundle", "not-audited", "ungrouped"' } });
    expect(keyOf((i) => i.path === 'price.method')).toMatchObject({ key: 'ruleIssues.zod.invalid_value', params: { allowed: expect.stringContaining('"by_variant_keyword"') } });
    expect(keyOf((i) => i.path === 'audited')).toEqual({ key: 'ruleIssues.zod.invalid_type', params: { expected: 'boolean', received: 'string' } });
    expect(keyOf((i) => i.detail?.received === 'missing')).toEqual({ key: 'ruleIssues.zod.required', params: {} });
    expect(keyOf((i) => i.detail?.expected === 'int')).toEqual({ key: 'ruleIssues.zod.not_integer', params: {} });
    expect(keyOf((i) => i.path === 'configuration')).toEqual({ key: 'ruleIssues.zod.too_small', params: { bound: 'notEmpty', minimum: '1' } });
    expect(keyOf((i) => i.path === 'price')).toEqual({ key: 'ruleIssues.field.notAuditedNoPrice', params: {} });
    const plain = { severity: 'warning', code: 'UNUSED_PACKS', unit: 'product-types/x', path: 'price.packs', message: 'never read' } as const;
    expect(issueSentenceKey(plain)).toEqual({ key: 'ruleIssues.UNUSED_PACKS', params: {} });
    expect(issueSentenceKey({ ...plain, code: 'SOMETHING_NEW' })).toEqual({ key: 'ruleIssues.fallback', params: {} });
    expect(issueSentenceKey({ ...SAMPLE_ISSUES[0]!, code: COMPILED_SHAPE_INVALID }).key).toBe('ruleIssues.COMPILED_SHAPE_INVALID');
  });

  it('every sample issue and every code renders in vi and en with the values it is given (no placeholder left)', () => {
    const sentences = [...SAMPLE_ISSUES.map(issueSentenceKey), ...exportedCodes().map((code) => issueSentenceKey({ severity: 'error', code, unit: 'rules', path: '', message: 'x' }))];
    expect(new Set(SAMPLE_ISSUES.map((i) => i.detail?.zodCode))).toEqual(new Set(['invalid_value', 'invalid_type', 'unrecognized_keys', 'too_small', 'too_big', 'invalid_union', 'invalid_format', 'custom']));
    for (const { locale, t } of translators) {
      for (const s of sentences) {
        const text = t(s.key, s.params);
        expect(text, `${locale} ${s.key}`).not.toMatch(/[{}]|ruleIssues\./);
        expect(text.length, `${locale} ${s.key}`).toBeGreaterThan(5);
      }
    }
  });
});
