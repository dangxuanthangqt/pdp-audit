// The code of a profile follows its configuration (the same `productTypeSlug` as the rules), and the server has no "add
// only" mode: adding a profile whose code exists would overwrite that profile (plan 261202-0025 phase 05, F2). So the
// form works out the code as the person types, blocks a code that is taken, says when a rename changes the code, and
// sends the unit under the old code when a profile is renamed.
import { describe, expect, it } from 'vitest';
import { slugOf, slugState, unitToSend } from '@/components/features/rules-edit/profile/profile-slug-guard';
import { productTypeSlug } from '@/lib/rules/standard/product-type-slug';

const existing = [
  { slug: 'bouquet', configuration: 'Bouquet' },
  { slug: 'lovepop-and-sentiment-card', configuration: 'Lovepop & Sentiment Card' },
];

describe('slugOf', () => {
  it('is the rules\' own productTypeSlug', () => {
    for (const text of ['Bouquet', 'Lovepop & Sentiment Card', 'Other (Do Not Use)', '  Wreaths ', 'Đồ', '™']) expect(slugOf(text)).toBe(productTypeSlug(text));
  });
});

describe('slugState', () => {
  it('a new profile: empty until a letter is typed, taken when the code exists (any spelling that gives it), else free', () => {
    expect(slugState({ mode: 'new', originalSlug: null, configuration: '', existing })).toEqual({ kind: 'empty', slug: '' });
    expect(slugState({ mode: 'new', originalSlug: null, configuration: '--', existing })).toEqual({ kind: 'empty', slug: '' });
    expect(slugState({ mode: 'new', originalSlug: null, configuration: 'Bouquet', existing })).toMatchObject({ kind: 'taken', slug: 'bouquet', takenBy: 'Bouquet' });
    expect(slugState({ mode: 'new', originalSlug: null, configuration: 'bouquet!', existing })).toMatchObject({ kind: 'taken', slug: 'bouquet' });
    expect(slugState({ mode: 'new', originalSlug: null, configuration: 'Lovepop and Sentiment Card', existing })).toMatchObject({ kind: 'taken' });
    expect(slugState({ mode: 'new', originalSlug: null, configuration: 'Bouquet Plus', existing })).toEqual({ kind: 'free', slug: 'bouquet-plus' });
  });

  it('an edit: the same code is not a rename (even when only the case changes), another free code is, another taken code is blocked', () => {
    const base = { mode: 'edit', originalSlug: 'bouquet', existing } as const;
    expect(slugState({ ...base, configuration: 'Bouquet' })).toEqual({ kind: 'same', slug: 'bouquet' });
    expect(slugState({ ...base, configuration: 'BOUQUET' })).toEqual({ kind: 'same', slug: 'bouquet' });
    expect(slugState({ ...base, configuration: 'Bouquets' })).toEqual({ kind: 'renamed', slug: 'bouquets', from: 'bouquet' });
    expect(slugState({ ...base, configuration: 'Lovepop & Sentiment Card' })).toMatchObject({ kind: 'taken', takenBy: 'Lovepop & Sentiment Card' });
    expect(slugState({ ...base, configuration: '' })).toEqual({ kind: 'empty', slug: '' });
  });
});

describe('unitToSend', () => {
  it('an edit is sent under the code the profile has now (a rename: the old one), a new profile under its own', () => {
    expect(unitToSend({ mode: 'edit', originalSlug: 'bouquet' }, 'bouquets')).toBe('product-types/bouquet');
    expect(unitToSend({ mode: 'edit', originalSlug: 'bouquet' }, 'bouquet')).toBe('product-types/bouquet');
    expect(unitToSend({ mode: 'new', originalSlug: null }, 'bouquet-plus')).toBe('product-types/bouquet-plus');
  });
});
