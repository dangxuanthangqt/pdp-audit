// Since the cutover (plan 261201-1055 phase 09) the skip list is derived from the product types with `audited: false`
// (lib/rules/skip-configurations.ts), so there is no second list to keep in step: adding a product type that is not
// audited, switching one to not audited, and deleting one that is not audited are ordinary edits the app can apply.
import { describe, expect, it } from 'vitest';
import { prepareRuleChange } from '@/lib/rules/edit/prepare-rule-change';
import type { ProductType } from '@/lib/rules/standard/schemas-product-type';
import { realModel, realRuleSet } from './rules-edit-fixtures';

const typeOf = (configuration: string): ProductType => structuredClone(realModel().productTypes.find((p) => p.configuration === configuration)!);
const edit = (unit: string, value: unknown) => prepareRuleChange(realRuleSet(), { kind: 'unit', unit, value });
const applies = (res: ReturnType<typeof edit>) => {
  expect(res.blocking).toEqual([]);
  expect(res.canApply).toBe(true);
};

describe('edits of the skip list apply (the skip list is derived from audited: false)', () => {
  it('adding a product type that is not audited', () => {
    applies(edit('product-types/new-service', { configuration: 'New Service', group: 'not-audited', audited: false }));
  });

  it('switching an audited product type to not audited', () => {
    const card = typeOf('Lovepop Card');
    delete card.price;
    delete card.name;
    applies(edit('product-types/lovepop-card', { ...card, audited: false, group: 'not-audited' }));
  });

  it('deleting a product type that is not audited', () => {
    applies(edit('product-types/unassigned', null));
  });
});
