// The configurations that are not audited (Python odoo_fields.SKIP_CONFIGURATIONS) come from the rules since the cutover:
// the product types with `audited: false`. For the seed the derived list is exactly the constant the app had before, so
// no check result changes; a rule change is followed without a code change.
import { describe, expect, it } from 'vitest';
import { loadAllRules } from '@/lib/rules/load-all-rules';
import { currentSkipConfigurations, isSkippedConfiguration, skipConfigurationsOf } from '@/lib/rules/skip-configurations';
import { createModelRuleSource } from '@/lib/rules/sources/model-rule-source';
import { validateRuleSet } from '@/lib/rules/standard/validate-standard-rules';
import { realCatalog } from './validation-base-fixture';
import { realModel } from './rule-tables-test-db';

/** lib/domain/skip-configurations.ts before the cutover (Python `odoo_fields.SKIP_CONFIGURATIONS`). */
const OLD_CONSTANT = ['Not Applicable', 'Other (Do Not Use)', 'Service-Other', 'Service-SAS', 'Subscription Pack', 'Unassigned'];

describe('skip list derived from the rules', () => {
  it('for the seed: exactly the old constant', () => {
    expect([...currentSkipConfigurations()].sort()).toEqual(OLD_CONSTANT);
    expect([...skipConfigurationsOf(loadAllRules({ source: createModelRuleSource(realModel()) }))].sort()).toEqual(OLD_CONSTANT);
    expect([isSkippedConfiguration('Service-SAS'), isSkippedConfiguration('Lovepop Card'), isSkippedConfiguration(null)]).toEqual([true, false, false]);
  });

  it('follows the rules: a product type switched to not audited is skipped, one switched back is not', () => {
    const model = realModel();
    model.productTypes.find((p) => p.configuration === 'Unassigned')!.audited = true;
    model.productTypes.push({ configuration: 'Gift Wrap', group: 'not-audited', audited: false });
    const skip = skipConfigurationsOf(loadAllRules({ source: createModelRuleSource(model) }));
    expect([skip.has('Gift Wrap'), skip.has('Unassigned'), skip.has('Service-SAS')]).toEqual([true, false, true]);
    expect(isSkippedConfiguration('Gift Wrap', skip)).toBe(true);
  });

  it('the same reading gives the same set (cached per reading)', () => {
    const loaded = loadAllRules();
    expect(skipConfigurationsOf(loaded)).toBe(skipConfigurationsOf(loaded));
  });

  it('no SKIP_LIST_MISMATCH any more: a new product type that is not audited raises nothing about the skip list', () => {
    const model = realModel();
    model.productTypes.push({ configuration: 'Gift Wrap', group: 'not-audited', audited: false });
    model.productTypes = model.productTypes.filter((p) => p.configuration !== 'Unassigned');
    expect(validateRuleSet({ catalog: realCatalog(), data: model }).filter((i) => i.code === 'SKIP_LIST_MISMATCH')).toEqual([]);
  });
});
