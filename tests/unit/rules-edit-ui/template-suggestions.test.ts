// Which profiles "Create profile" suggests for a new configuration: those sharing the first or last word, last word first,
// at most 3. Run on the 72 real profiles: of the 12 configurations the Odoo copy had without a profile, 4 get a suggestion.
import { describe, expect, it } from 'vitest';
import { templateSuggestions } from '@/components/features/rules-edit/odoo-values/template-suggestions';
import { seedProfiles } from './profile-editor-test-kit';

const profiles = seedProfiles().map((p) => ({ slug: p.configuration.toLowerCase(), configuration: p.configuration }));
const names = (configuration: string) => templateSuggestions(configuration, profiles).map((p) => p.configuration);

describe('templateSuggestions on the real profiles', () => {
  it('Wrap Pack → the "… Pack" profiles; Service-Shipping Charge → the "Service-…" ones; Giant Card → "… Card"', () => {
    expect(names('Wrap Pack')).toEqual(['Assorted Pack', 'Bookmark Card Pack', 'Bouquet Pack']);
    expect(names('Service-Shipping Charge')).toEqual(['Service-Other', 'Service-SAS']);
    expect(names('Giant Card')).toEqual(['Bookmark & Sentiment Card', 'Bookmark Card', 'Bouquet & Sentiment Card']);
  });

  it('Apparel and the other configurations that share no word with a profile get nothing', () => {
    for (const c of ['Apparel', 'Design Sentiment', 'Third Party Merch', 'Marketing Item', 'Fixture', 'Handcrafted Flowers', 'Bags', 'Stash Pass']) expect(names(c)).toEqual([]);
  });

  it('at most 3, never the same configuration, case does not matter, nothing for an empty text', () => {
    expect(names('wrap pack')).toHaveLength(3);
    expect(templateSuggestions('Bouquet Pack', profiles).map((p) => p.configuration)).not.toContain('Bouquet Pack');
    expect(templateSuggestions('', profiles)).toEqual([]);
    expect(templateSuggestions('  - ', profiles)).toEqual([]);
  });

  it('a last-word match comes before a first-word match', () => {
    const list = [{ slug: 'a', configuration: 'Pack Alpha' }, { slug: 'b', configuration: 'Zed Wrap' }];
    expect(templateSuggestions('Pack Wrap', list).map((p) => p.slug)).toEqual(['b', 'a']);
  });
});
