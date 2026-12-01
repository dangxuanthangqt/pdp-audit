import { describe, expect, it } from 'vitest';
import { CatalogRule } from '@/lib/rules/catalog/catalog-schema';
import { WHOLE_CATALOG_UNIT } from '@/lib/rules/catalog/catalog-units';
import { validateCatalog } from '@/lib/rules/catalog/validate-catalog';
import { readCatalogYaml } from '@/lib/rules/sources/yaml/read-catalog-yaml';
import { AUTO_CHECK_ITEMS } from '@/lib/domain/check-items';
import { PRICE_METHODS } from '@/lib/rules/standard/schemas-product-type-price';
import { formatIssue } from '@/lib/rules/rule-issue';

const base = {
  id: 'PRICE-ODOO-RETAIL',
  title: 'Odoo selling price vs site',
  area: 'price',
  check_items: ['odoo_retail'],
  order: 10,
  purpose: 'Giá bán trên site phải bằng giá bán trong Odoo.',
  params: [],
  outcomes: [{ status: 'PASS', when: 'Giá site bằng giá Odoo' }],
  code: 'lib/checks/price/odoo-cross.ts#retailCheck',
  decision: { decided_by: 'Python tool', source: 'Port 1:1 từ Python' },
  status: 'active',
};
const make = (over: Record<string, unknown> = {}) => ({ ...base, ...over });
const problems = (over: Record<string, unknown>) => {
  const res = CatalogRule.safeParse(make(over));
  return res.success ? [] : res.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
};

describe('CatalogRule schema', () => {
  it('accepts a complete rule', () => {
    expect(CatalogRule.safeParse(make()).success).toBe(true);
    const full = make({ params: ['profile:price', 'shared:thresholds.old_sku_max'], applies_to: { price_method: 'fixed' } });
    expect(CatalogRule.safeParse(full).success).toBe(true);
    expect(CatalogRule.safeParse(make({ id: 'PRE-NOT-AUDITED', area: 'pre-check', applies_to: { audited: false } })).success).toBe(true);
  });

  it('refuses a bad code, or a code whose prefix is not its area', () => {
    expect(problems({ id: 'price-odoo' }).join()).toMatch(/id/);
    expect(problems({ id: 'PRICE--X' }).join()).toMatch(/id/);
    expect(problems({ id: 'NAME-N1' }).join()).toMatch(/id: .*area/);
  });

  it('refuses unknown fields (a `spec` field was dropped on purpose)', () => {
    expect(problems({ spec: '02 §9.1' }).length).toBeGreaterThan(0);
  });

  it('check_items: known, no repeat, and in the rule\'s own area (pre-check may mix areas)', () => {
    expect(problems({ check_items: ['nope'] }).join()).toMatch(/check_items\.0/);
    expect(problems({ check_items: ['odoo_retail', 'odoo_retail'] }).join()).toMatch(/check_items\.1/);
    expect(problems({ check_items: ['name_pattern'] }).join()).toMatch(/check_items\.0: .*area/);
    expect(CatalogRule.safeParse(make({ id: 'PRE-X', area: 'pre-check', check_items: ['price', 'name_pattern', 'desc_present'] })).success).toBe(true);
  });

  it('outcomes: at least one, known status, one entry per status', () => {
    expect(problems({ outcomes: [] }).length).toBeGreaterThan(0);
    expect(problems({ outcomes: [{ status: 'OK', when: 'x' }] }).join()).toMatch(/outcomes\.0\.status/);
    expect(problems({ outcomes: [{ status: 'PASS', when: 'a' }, { status: 'PASS', when: 'b' }] }).join()).toMatch(/outcomes\.1\.status/);
  });

  it.each([
    ['profile:price', true],
    ['profile:name', true],
    ['profile:description', true],
    ['shared:thresholds.old_sku_max', true],
    ['shared:naming.pattern_sets', true],
    ['profile:notes', false],
    ['config:settings', false],
    ['shared:nope.key', false],
    ['shared:thresholds.no_such_key', false],
    ['shared:thresholds.decision', false],
    ['shared:thresholds', false],
  ])('params %s → %s', (param, ok) => {
    expect(CatalogRule.safeParse(make({ params: [param] })).success).toBe(ok);
  });

  it('params: no repeat', () => {
    expect(problems({ params: ['profile:price', 'profile:price'] }).join()).toMatch(/params\.1/);
  });

  it('applies_to: one price method, or `audited: false`, nothing else', () => {
    expect(problems({ applies_to: { price_method: 'mode' } }).length).toBeGreaterThan(0);
    expect(problems({ applies_to: { audited: true } }).length).toBeGreaterThan(0);
    expect(problems({ applies_to: { audited: false, price_method: 'fixed' } }).length).toBeGreaterThan(0);
    expect(problems({ applies_to: {} }).length).toBeGreaterThan(0);
  });

  it('disabled if and only if `code: removed`', () => {
    expect(CatalogRule.safeParse(make({ status: 'disabled', code: 'removed' })).success).toBe(true);
    expect(problems({ status: 'disabled' }).join()).toMatch(/code: .*removed/);
    expect(problems({ code: 'removed' }).join()).toMatch(/code: .*removed/);
  });

  it('code: `<file>#<symbol>` or `removed`', () => {
    expect(problems({ code: 'lib/checks/price/odoo-cross.ts' }).join()).toMatch(/code/);
    expect(problems({ code: 'odoo-cross#retailCheck' }).join()).toMatch(/code/);
  });

  it('decision follows the shared Decision shape', () => {
    expect(problems({ decision: { decided_by: 'Vi' } }).join()).toMatch(/decision\.source/);
    expect(CatalogRule.safeParse(make({ decision: { decided_by: 'Vi', decided_on: '2026-11-12', source: 'chat' } })).success).toBe(true);
  });
});

describe('validateCatalog', () => {
  const rule = (over: Record<string, unknown>) => CatalogRule.parse(make(over));
  const codes = (rules: ReturnType<typeof rule>[]) => validateCatalog(rules).map((i) => `${i.code}@${i.unit}`);

  it('reports a code used twice, and an order used twice in one area', () => {
    const issues = validateCatalog([rule({}), rule({ order: 20 }), rule({ id: 'PRICE-ODOO-X', order: 20 })]);
    expect(issues.filter((i) => i.code === 'CATALOG_DUPLICATE_ID').map((i) => i.unit)).toEqual(['catalog/PRICE-ODOO-RETAIL']);
    expect(issues.filter((i) => i.code === 'CATALOG_DUPLICATE_ORDER').map((i) => i.unit)).toEqual(['catalog/PRICE-ODOO-X']);
  });

  it('turns a rule\'s schema problems into issues of its own unit and path', () => {
    const bad = { ...make({ params: ['shared:thresholds.nope'] }) } as unknown as ReturnType<typeof rule>;
    const [issue] = validateCatalog([bad]).filter((i) => i.code === 'UNIT_SCHEMA_INVALID');
    expect(issue).toMatchObject({ severity: 'error', unit: 'catalog/PRICE-ODOO-RETAIL', path: 'params[0]' });
    expect(formatIssue(issue!)).toMatch(/^catalog\/PRICE-ODOO-RETAIL › params\[0\]: /);
  });

  it('every automatic check item needs an active rule; a disabled one does not count', () => {
    const missing = validateCatalog([rule({})]).filter((i) => i.code === 'CATALOG_ITEM_UNCOVERED').map((i) => i.path);
    expect(validateCatalog([rule({})]).filter((i) => i.code === 'CATALOG_ITEM_UNCOVERED').every((i) => i.unit === WHOLE_CATALOG_UNIT)).toBe(true);
    expect(missing).toEqual(AUTO_CHECK_ITEMS.filter((i) => i !== 'odoo_retail').map((i) => `check_items.${i}`));
    const off = rule({ status: 'disabled', code: 'removed' });
    expect(validateCatalog([off]).filter((i) => i.code === 'CATALOG_ITEM_UNCOVERED')).toHaveLength(AUTO_CHECK_ITEMS.length);
  });

  it('every price method and the not-audited case need an active rule', () => {
    const only = rule({ applies_to: { price_method: 'fixed' } });
    const uncovered = validateCatalog([only]).filter((i) => i.code === 'CATALOG_APPLIES_TO_UNCOVERED');
    expect(uncovered).toHaveLength(PRICE_METHODS.length); // the 7 methods but `fixed`, plus the not-audited case
    expect(uncovered.every((i) => i.unit === WHOLE_CATALOG_UNIT && i.path === 'applies_to')).toBe(true);
    expect(codes([only])).not.toContain('CATALOG_DUPLICATE_ID@catalog/PRICE-ODOO-RETAIL');
  });
});

describe('the real catalog (rules/catalog/*.yaml)', () => {
  const { rules, issues } = readCatalogYaml();

  it('reads without problems and passes the validator', () => {
    expect(issues.map(formatIssue)).toEqual([]);
    expect(validateCatalog(rules).map(formatIssue)).toEqual([]);
  });

  // An ID is never reused: a rule taken out of the code becomes `status: disabled` + `code: removed`, it is not deleted
  // (this list is the only thing that notices a deletion).
  it('holds the planned codes, in area then `order`', () => {
    expect(rules.map((r) => r.id)).toEqual([
      'PRE-NOT-AUDITED', 'PRE-FLASH-SALE', 'PRE-NOT-IN-ODOO', 'PRE-FLASH-UNKNOWN',
      'PRICE-MAIN-MULTI-VARIANT', 'PRICE-MAIN-NO-SITE-PRICE', 'PRICE-MAIN-NEW-CONFIG', 'PRICE-MAIN-SINGLE-ITEM-PACK',
      'PRICE-MAIN-TITLE-VARIANT', 'PRICE-MAIN-TITLE-EDGE-CASE', 'PRICE-COMPARE',
      'PRICE-REF-FIXED', 'PRICE-REF-VARIANTS', 'PRICE-REF-WREATH-AGE', 'PRICE-REF-NESTING', 'PRICE-REF-PACK-SIZE',
      'PRICE-REF-VARIANT-KEYWORD', 'PRICE-REF-PEER-MODE', 'PRICE-REF-PACK',
      'PRICE-SIGNALS', 'PRICE-ODOO-MSRP', 'PRICE-ODOO-RETAIL', 'PRICE-ODOO-COMPARE',
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `NAME-N${n}`),
      'DESC-D1', 'DESC-D2', 'DESC-D3', 'SEASON-GAP', 'IMAGE-DESC',
    ]);
  });

  it('every rule has a decision, and a disabled one is none today (nothing was removed yet)', () => {
    expect(rules.every((r) => r.decision.decided_by.length > 0 && r.decision.source.length > 0)).toBe(true);
    expect(rules.filter((r) => r.status === 'disabled')).toEqual([]);
  });
});
