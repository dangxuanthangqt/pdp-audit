// Where an issue of the server lands in the form (plan 261202-0025 phase 05): its path (the history's grammar: list
// elements by their key, else by index; map keys; words) is resolved against the value that was SENT, to the row ids of
// the form that sent it, so typing on or reordering rows after the send never moves a message to another row. An issue
// with no field goes to the nearest field above it; with none at all it is an orphan.
import { describe, expect, it } from 'vitest';
import { fieldAddress, locateIssuePath, rowIndexOf, splitIssues, type Located } from '@/components/features/rules-edit/profile/issue-field-map';
import { toForm, toValue, type ProfileForm } from '@/components/features/rules-edit/profile/profile-form-model';
import type { IssueView } from '@/components/features/rules-edit/review/draft-api-types';
import { formFieldDescriptors } from '@/lib/rules/edit/form-field-descriptors';
import { readRulesSeed } from '@/lib/rules/import/rules-seed';
import type { ProductType } from '@/lib/rules/standard/schemas-product-type';

const KNOWN = new Set(formFieldDescriptors('product-type').map((d) => d.path));
const typeOf = (configuration: string): ProductType => {
  const read = readRulesSeed();
  if ('issues' in read) throw new Error('seed unreadable');
  return structuredClone(read.data.productTypes.find((p) => p.configuration === configuration)!);
};
const locate = (form: ProfileForm, path: string): Located | null => locateIssuePath(path, toValue(form), rowIndexOf(form), KNOWN);

describe('locateIssuePath', () => {
  it('a field of a list element named by its key: the template of the field and the id of that row', () => {
    const form = toForm(typeOf('Lovepop Card Pack'));
    const rows = form.price.packs;
    const row = rows.find((p) => p.size === '3' && p.subtype === 'light_up') ?? rows[1]!;
    const at = locate(form, `price.packs[size=${row.size}${row.subtype ? `,subtype=${row.subtype}` : ''}].size`);
    expect(at).toEqual({ template: 'price.packs[].size', rid: row.rid });
  });

  it('an element named by index (the key repeats): the row at that position', () => {
    const form = toForm(typeOf('Lovepop Card Pack'));
    const at = locate(form, 'price.packs[1].name');
    expect(at).toEqual({ template: 'price.packs[].name', rid: form.price.packs[1]!.rid });
  });

  it('the row itself, the list, and the section: each the nearest field that exists', () => {
    const form = toForm(typeOf('Lovepop Card Pack'));
    expect(locate(form, 'price.packs[1]')).toEqual({ template: 'price.packs[]', rid: form.price.packs[1]!.rid });
    expect(locate(form, 'price.packs')).toEqual({ template: 'price.packs', rid: null });
    expect(locate(form, 'price.nothing.here')).toEqual({ template: 'price', rid: null });
    expect(locate(form, 'group')).toEqual({ template: 'group', rid: null });
  });

  it('a price that is not there (a required key left out) and a deeper path inside a price token: the price field', () => {
    const form = toForm(typeOf('Lovepop Card'));
    expect(locate(form, 'price.prices.license')).toEqual({ template: 'price.prices.license', rid: null });
    expect(locate(form, 'price.prices.license.old')).toEqual({ template: 'price.prices.license', rid: null });
  });

  it('a map entry by its key: the row that holds the key now', () => {
    const form = toForm(typeOf('Ornament Card'));
    expect(form.price.method).toBe('variants');
    const row = form.price.variants[0]!;
    expect(locate(form, `price.variants.${row.key}.non_license`)).toEqual({ template: 'price.variants.*.non_license', rid: row.rid });
    expect(locate(form, `price.variants.${row.key}`)).toEqual({ template: 'price.variants.*', rid: row.rid });
    expect(locate(form, 'price.variants')).toEqual({ template: 'price.variants', rid: null });
  });

  it('the fixed keys of a wreath price are fields, not rows', () => {
    const form = toForm(typeOf('Wreaths'));
    expect(locate(form, 'price.variants.new.license')).toEqual({ template: 'price.variants.new.license', rid: null });
  });

  it('a name pattern is a word of its list: named by the word, with ] escaped', () => {
    const form = toForm(typeOf('Lovepop Card'));
    form.name.kind = 'patterns';
    form.name.patterns = [{ rid: 'a', text: '{name} Card' }, { rid: 'b', text: '{name} Card]' }];
    expect(locate(form, 'name.patterns[={name} Card\\]]')).toEqual({ template: 'name.patterns[]', rid: 'b' });
    expect(locate(form, 'name.patterns[={name} Card]')).toEqual({ template: 'name.patterns[]', rid: 'a' });
  });

  it('the decision of a row, and the whole unit (orphan)', () => {
    const form = toForm(typeOf('Lovepop Card Pack'));
    const withDecision = form.price.packs.find((p) => p.pair.decision.by) ?? form.price.packs[0]!;
    const at = locate(form, `price.packs[${form.price.packs.indexOf(withDecision)}].decision.source`);
    expect(at?.template).toBe('price.packs[].decision.source');
    expect(locate(form, '')).toBeNull();
    expect(locate(form, '][bad')).toBeNull();
  });

  it('works on what was sent: rows reordered after the send do not move the message to another row', () => {
    const form = toForm(typeOf('Lovepop Card Pack'));
    const sent = toValue(form);
    const index = rowIndexOf(form);
    const first = form.price.packs[0]!.rid;
    form.price.packs.reverse();
    expect(locateIssuePath('price.packs[0].name', sent, index, KNOWN)).toEqual({ template: 'price.packs[].name', rid: first });
  });
});

describe('fieldAddress and splitIssues', () => {
  it('an address is the template and the row id', () => {
    expect(fieldAddress('price.packs[].size', 'r4')).toBe('price.packs[].size#r4');
    expect(fieldAddress('group', null)).toBe('group');
  });

  const issue = (unit: string, path: string, severity: IssueView['severity'] = 'error'): IssueView => ({
    code: 'X', severity, unit, path, sentence: { key: 'ruleIssues.fallback', params: {} }, location: { display: `${unit} › ${path}`, filePointer: null, technical: `${unit} › ${path}: x` },
  });

  it('each issue goes to its field, to the orphans (no field) or to "other profiles" (another unit)', () => {
    const form = toForm(typeOf('Lovepop Card'));
    const sent = toValue(form);
    const own = ['product-types/lovepop-card'];
    const split = splitIssues(
      [issue(own[0]!, 'group'), issue(own[0]!, ''), issue('product-types/bouquet', 'name.patterns[=x]'), issue(own[0]!, 'price.prices.license', 'warning')],
      sent, rowIndexOf(form), KNOWN, own,
    );
    expect([...split.byAddress.keys()].sort()).toEqual(['group', 'price.prices.license']);
    expect(split.orphan.map((i) => i.path)).toEqual(['']);
    expect(split.other.map((i) => i.unit)).toEqual(['product-types/bouquet']);
    expect(split.errors).toBe(3); // every error counts, also the one of another profile
    expect(split.warnings).toBe(1);
  });
});
