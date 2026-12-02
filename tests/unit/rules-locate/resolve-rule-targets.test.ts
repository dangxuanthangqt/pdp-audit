// From a result row ("this item of this configuration") to the rules a person would edit: the catalog says what each check
// reads (`params`), the profile says which rules apply to it. Real catalog and real rules (the seed), no stubs.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { formFieldDescriptors } from '@/lib/rules/edit/form-field-descriptors';
import { resolveRuleTargets, type RuleTarget } from '@/lib/rules/locate/resolve-rule-targets';
import { ruleParamField } from '@/lib/rules/locate/rule-param-field';
import { readCatalogYaml } from '@/lib/rules/sources/yaml/read-catalog-yaml';
import { ruleTargetHref } from '@/components/features/rules-edit/rules-edit-routes';
import { SHARED_UNIT_NAMES } from '@/lib/rules/standard/schemas-shared';
import { realModel } from '../rules/rule-tables-test-db';

const catalog = readCatalogYaml().rules;
const productTypes = realModel().productTypes;
const rules = { catalog, productTypes };
const at = (checkItem: string, configuration: string): RuleTarget[] => resolveRuleTargets({ checkItem, configuration }, rules);
const brief = (ts: RuleTarget[]) => ts.map((t) => (t.kind === 'new-profile' ? 'new-profile' : `${t.kind}:${t.unit}.${t.field}`));

describe('resolveRuleTargets', () => {
  it('price of a fixed-price profile: its price, then every number the price rules read, once each, in catalog order', () => {
    const ts = at('price', 'Bookmark Card');
    expect(brief(ts)).toEqual(['profile:bookmark-card.price', 'shared:thresholds.old_sku_max', 'shared:title-keywords.title_edge_cases']);
    expect(ts[0]).toMatchObject({ ruleId: 'PRICE-MAIN-SINGLE-ITEM-PACK' });
  });

  it("price of Wreaths: only the rules of its method count (wreath_age's own number, not the fixed-price ones)", () => {
    const ts = brief(at('price', 'Wreaths'));
    expect(ts).toContain('profile:wreaths.price');
    expect(ts).toContain('shared:thresholds.wreath_new_min');
    expect(new Set(ts).size).toBe(ts.length);
  });

  it('description spelling reads two word lists of the spelling group', () => {
    expect(brief(at('desc_spelling', 'Bookmark Card'))).toEqual(['shared:spelling.description_words', 'shared:spelling.brand_words']);
  });

  it('an item whose rules read nothing has no target (the button stays hidden)', () => {
    expect(at('name_pack_hyphen', 'Bookmark Card')).toEqual([]);
    expect(at('odoo_retail', 'Bookmark Card')).toEqual([]);
  });

  it('a configuration with no profile: the profile-reading items point to adding one, the others still find their shared groups', () => {
    expect(at('price', 'Some Brand New Product Line')).toEqual([{ kind: 'new-profile', configuration: 'Some Brand New Product Line', ruleId: 'PRICE-MAIN-SINGLE-ITEM-PACK' }]);
    expect(brief(at('desc_spelling', 'Some Brand New Product Line'))).toEqual(['shared:spelling.description_words', 'shared:spelling.brand_words']);
  });

  it('a profile that is not audited has no rule to point at', () => {
    expect(at('price', 'Not Applicable')).toEqual([]);
  });

  it("every audited profile of the seed: the profile's own price comes before any shared number, whatever the catalog order", () => {
    const audited = productTypes.filter((p) => p.audited);
    expect(audited.length).toBeGreaterThan(50);
    let withProfilePrice = 0;
    for (const p of audited) {
      const targets = at('price', p.configuration);
      if (!targets.some((t) => t.kind === 'profile')) continue;
      withProfilePrice += 1;
      expect(targets[0]!.kind, p.configuration).toBe('profile');
      expect(targets.filter((t) => t.kind === 'profile'), p.configuration).toHaveLength(1);
    }
    expect(withProfilePrice).toBeGreaterThan(50);
  });

  it('every catalog item resolves without throwing, for every real profile', () => {
    const items = new Set(catalog.flatMap((r) => r.check_items));
    for (const p of productTypes) for (const item of items) expect(() => at(item, p.configuration)).not.toThrow();
  });
});

describe('ruleParamField', () => {
  it('maps a param to the field template of the form', () => {
    expect(ruleParamField('profile:price')).toEqual({ kind: 'profile', field: 'price' });
    expect(ruleParamField('profile:name')).toEqual({ kind: 'profile', field: 'name' });
    expect(ruleParamField('profile:description')).toEqual({ kind: 'profile', field: 'description' });
    expect(ruleParamField('shared:thresholds.old_sku_max')).toEqual({ kind: 'shared', unit: 'thresholds', field: 'old_sku_max' });
  });
  it('a malformed param maps to nothing', () => {
    expect(ruleParamField('shared:nope.x')).toBeNull();
    expect(ruleParamField('whatever')).toBeNull();
  });
});

describe('every param of the real catalog lands on a field the forms have', () => {
  const params = [...new Set(catalog.flatMap((r) => r.params))];
  const profileTemplates = new Set(formFieldDescriptors('product-type').map((d) => d.path));
  const dir = path.join(process.cwd(), 'components/features/rules-edit/shared-units');
  const sharedSource = fs.readdirSync(dir).filter((f) => f.endsWith('.tsx')).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');

  it('no orphan: profile params are paths of the profile schema, shared ones are keys of the unit and have a `template` in the shared forms', () => {
    expect(params.length).toBeGreaterThan(10);
    for (const param of params) {
      const field = ruleParamField(param);
      expect(field, param).not.toBeNull();
      if (field!.kind === 'profile') expect(profileTemplates.has(field!.field), param).toBe(true);
      else {
        expect(SHARED_UNIT_NAMES).toContain(field!.unit);
        const unit = formFieldDescriptors(field!.unit).map((d) => d.path);
        expect(unit.some((p) => p === field!.field || p.startsWith(`${field!.field}.`) || p.startsWith(`${field!.field}[`)), param).toBe(true);
        expect(sharedSource.includes(`template="${field!.field}"`), param).toBe(true);
      }
    }
  });
});

describe('ruleTargetHref', () => {
  it('opens the edit screen of the profile or the group at the field', () => {
    expect(ruleTargetHref({ kind: 'profile', unit: 'bookmark-card', field: 'price', ruleId: 'X' })).toBe('/rules/product-types/bookmark-card/edit?field=price');
    expect(ruleTargetHref({ kind: 'shared', unit: 'thresholds', field: 'old_sku_max', ruleId: 'X' })).toBe('/rules/shared/thresholds/edit?field=old_sku_max');
  });
  it('a configuration with no profile goes to the add page with the configuration filled in', () => {
    expect(ruleTargetHref({ kind: 'new-profile', configuration: 'Giant Card', ruleId: 'X' })).toBe('/rules/product-types/new?configuration=Giant+Card');
  });
});
