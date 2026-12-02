// TODO(W2, decided 2026-12-02): the user chose to derive the skip list from the profiles with `audited: false` in the
// database once it is the only source (plan 261201-1055 phase 09, cutover). Until then the list is fixed in code
// (lib/domain/skip-configurations.ts) and SKIP_LIST_MISMATCH blocks with the app's severities, so each flow below can
// NOT be applied from the app. Phase 09 flips these expectations to canApply=true in the same change.
import { describe, expect, it } from 'vitest';
import { prepareRuleChange } from '@/lib/rules/edit/prepare-rule-change';
import type { ProductType } from '@/lib/rules/standard/schemas-product-type';
import { realModel, realRuleSet } from './rules-edit-fixtures';

const typeOf = (configuration: string): ProductType => structuredClone(realModel().productTypes.find((p) => p.configuration === configuration)!);
const edit = (unit: string, value: unknown) => prepareRuleChange(realRuleSet(), { kind: 'unit', unit, value });
const blockedBySkipList = (res: ReturnType<typeof edit>) => {
  expect(res.blocking.map((i) => i.code)).toContain('SKIP_LIST_MISMATCH');
  expect(res.canApply).toBe(false);
};

describe('SKIP_LIST_MISMATCH blocks these edits (until the cutover derives the skip list, see TODO at the top)', () => {
  it('adding a product type that is not audited', () => {
    blockedBySkipList(edit('product-types/new-service', { configuration: 'New Service', group: 'not-audited', audited: false }));
  });

  it('switching an audited product type to not audited', () => {
    const card = typeOf('Lovepop Card');
    delete card.price;
    delete card.name;
    blockedBySkipList(edit('product-types/lovepop-card', { ...card, audited: false, group: 'not-audited' }));
  });

  it('deleting a product type that is not audited', () => {
    blockedBySkipList(edit('product-types/unassigned', null));
  });
});
