// Where an issue is (plan 261202-0025 phase 01): the place shown first (`unit › path`, the history's path grammar), the
// place in the uploaded file with real list indexes (`units[17].value.price.packs[2].size`, for the technical line and
// a text editor), and the technical line to copy (formatIssue).
import { describe, expect, it } from 'vitest';
import { issueLocation, type FileUnitValue } from '@/lib/rules/edit/issue-location';
import type { RuleIssue } from '@/lib/rules/rule-issue';

const issue = (unit: string, path: string, message = 'something is wrong'): RuleIssue => ({ severity: 'error', code: 'UNIT_SCHEMA_INVALID', unit, path, message });
const FILE: FileUnitValue[] = [
  { unit: 'shared/thresholds', value: { old_sku_max: 5000 } },
  {
    unit: 'product-types/lovepop-card-pack',
    value: {
      configuration: 'Lovepop Card Pack',
      name: { patterns: ['{name} Card', '{name} {n}-Pack'] },
      price: { method: 'pack', packs: [{ name: 'a', size: 2 }, { name: 'b', size: 3 }, { name: 'c', size: 3, subtype: 'light_up' }] },
    },
  },
  { unit: 'shared/naming', value: { trademarks: [{ word: 'A', form: 'A®' }, { word: 'A', form: 'A™' }], pattern_sets: { 'Dr. Who': { patterns: ['x'] } } } },
];

describe('issueLocation', () => {
  it('display, technical line, and the file pointer with the real index of a keyed element', () => {
    const loc = issueLocation(issue('product-types/lovepop-card-pack', 'price.packs[size=3,subtype=light_up].size'), FILE);
    expect(loc).toEqual({
      display: 'product-types/lovepop-card-pack › price.packs[size=3,subtype=light_up].size',
      filePointer: 'units[1].value.price.packs[2].size',
      technical: 'product-types/lovepop-card-pack › price.packs[size=3,subtype=light_up].size: something is wrong',
    });
  });

  it('a word list element by its word; an element by index; a map key with a dot', () => {
    expect(issueLocation(issue('product-types/lovepop-card-pack', 'name.patterns[={name} {n}-Pack]'), FILE).filePointer).toBe('units[1].value.name.patterns[1]');
    expect(issueLocation(issue('shared/naming', 'trademarks[1].word'), FILE).filePointer).toBe('units[2].value.trademarks[1].word');
    expect(issueLocation(issue('shared/naming', 'pattern_sets.Dr\\. Who.patterns[0]'), FILE).filePointer).toBe('units[2].value.pattern_sets["Dr. Who"].patterns[0]');
  });

  it('the whole unit; a path that does not resolve stops at the last part that does', () => {
    expect(issueLocation(issue('shared/thresholds', ''), FILE)).toMatchObject({ display: 'shared/thresholds', filePointer: 'units[0].value' });
    expect(issueLocation(issue('product-types/lovepop-card-pack', 'price.packs[size=9].size'), FILE).filePointer).toBe('units[1].value.price.packs');
  });

  it('no file, a unit the file does not hold, a catalog rule: no file pointer', () => {
    expect(issueLocation(issue('shared/thresholds', 'old_sku_max')).filePointer).toBeNull();
    expect(issueLocation(issue('shared/seasons', 'occasions'), FILE).filePointer).toBeNull();
    expect(issueLocation(issue('catalog/PRICE-REF-FIXED', 'params[1]'), FILE).filePointer).toBeNull();
  });

  it('an issue about the file itself (unit `rules`) points at the file path it names', () => {
    expect(issueLocation(issue('rules', 'units[3]'), FILE).filePointer).toBe('units[3]');
    expect(issueLocation(issue('rules', 'format_version'), FILE).filePointer).toBe('format_version');
    expect(issueLocation(issue('rules', ''), FILE)).toMatchObject({ display: 'rules', filePointer: null });
  });
});
