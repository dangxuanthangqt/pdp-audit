// The numbers and names the difference block shows (units, not leaves) and how a stored value is written.
import { describe, expect, it } from 'vitest';
import type { UnitDiff } from '@/components/features/rules-edit/review/draft-api-types';
import { diffValueText, productTypeSlugOf, summarizeDiff } from '@/components/features/rules-edit/review/diff-view-model';

const leaf = (path = '') => ({ path, old: 1, new: 2 });
const unit = (name: string, change: UnitDiff['change'], leaves = 1): UnitDiff => ({
  unit: name, kind: name.startsWith('shared/') ? 'seasons' : 'product-type', change, leaves: Array.from({ length: leaves }, () => leaf()),
});

describe('summarizeDiff', () => {
  it('counts units by kind of change, not leaves', () => {
    const s = summarizeDiff([unit('product-types/a', 'added', 4), unit('product-types/b', 'changed', 2), unit('shared/seasons', 'changed', 9), unit('product-types/c', 'removed')]);
    expect(s).toMatchObject({ added: 1, changed: 2, removed: 1, total: 4 });
  });

  it('names the product types a full file deletes, in file order', () => {
    const s = summarizeDiff([unit('product-types/zeta', 'removed'), unit('product-types/alpha', 'added'), unit('product-types/mid', 'removed')]);
    expect(s.removedProductTypes).toEqual(['zeta', 'mid']);
  });

  it('is all zero for an empty difference', () => {
    expect(summarizeDiff([])).toEqual({ added: 0, changed: 0, removed: 0, total: 0, removedProductTypes: [] });
  });
});

describe('productTypeSlugOf', () => {
  it('is the slug of a product type unit and null for anything else', () => {
    expect(productTypeSlugOf('product-types/lovepop-card')).toBe('lovepop-card');
    expect(productTypeSlugOf('shared/seasons')).toBeNull();
  });
});

describe('diffValueText', () => {
  it('tells an absent value (null result) from a stored null and writes objects readably', () => {
    expect(diffValueText(undefined)).toBeNull();
    expect(diffValueText(null)).toBe('null');
    expect(diffValueText(13)).toBe('13');
    expect(diffValueText('card')).toBe('"card"');
    expect(diffValueText({ a: [1, 2] })).toBe('{\n  "a": [\n    1,\n    2\n  ]\n}');
  });
});
