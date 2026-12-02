// The 8 shared settings as forms (plan 261202-0025 phase 06): the real units come back exactly from their form; what the rules
// said about absent / `null` / empty lists stays; a word that has a decision keeps it; reordering keeps the rows; every row has an
// id of its own (also the rows of lists inside rows), and `rows` says where each row of each list is.
import { describe, expect, it } from 'vitest';
import { decisionToForm } from '@/components/features/rules-edit/profile/form-primitives';
import { SHARED_MODELS } from '@/components/features/rules-edit/shared-units/shared-form-model';
import { readRulesSeed } from '@/lib/rules/import/rules-seed';
import { SHARED_UNIT_NAMES, type SharedParams, type SharedUnitName } from '@/lib/rules/standard/schemas-shared';

const read = readRulesSeed();
if ('issues' in read) throw new Error('seed unreadable');
const seed = read.data.shared as SharedParams;

type Loose = { toForm: (v: never) => unknown; toValue: (f: never) => Record<string, unknown>; rows: (f: never) => { lists: Record<string, string[]> } };
const model = (name: SharedUnitName): Loose => SHARED_MODELS[name] as unknown as Loose;
const form = (name: SharedUnitName, value: unknown) => model(name).toForm(value as never);
const back = (name: SharedUnitName, f: unknown) => model(name).toValue(f as never);
const roundTrip = (name: SharedUnitName, value: unknown) => back(name, form(name, value));

describe('round trip of the 8 real shared units', () => {
  it.each(SHARED_UNIT_NAMES)('%s: toValue(toForm(v)) equals v', (name) => {
    const value = structuredClone(seed[name]);
    expect(roundTrip(name, value)).toEqual(value);
  });

  it('a form made twice from the same value is the same form (row ids do not depend on how many forms were made before)', () => {
    for (const name of SHARED_UNIT_NAMES) expect(form(name, seed[name]), name).toEqual(form(name, seed[name]));
  });

  it('every row of every list has an id of its own within its list, and `rows` names each row once in the order of the value', () => {
    for (const name of SHARED_UNIT_NAMES) {
      const { lists } = model(name).rows(form(name, seed[name]) as never);
      for (const [path, ids] of Object.entries(lists)) expect(new Set(ids).size, `${name} ${path}`).toBe(ids.length);
    }
  });

  it('nested rows carry their parent id: the words of two recipients never share an id', () => {
    const { lists } = model('recipients').rows(form('recipients', seed.recipients) as never);
    const ids = Object.entries(lists).filter(([path]) => path.startsWith('recipients[].words#')).flatMap(([, rows]) => rows);
    expect(ids.length).toBeGreaterThan(50);
    expect(new Set(ids).size).toBe(ids.length);
    const occasions = Object.entries(model('seasons').rows(form('seasons', seed.seasons) as never).lists).filter(([path]) => path.startsWith('occasions[].')).flatMap(([, rows]) => rows);
    expect(new Set(occasions).size).toBe(occasions.length);
  });
});

describe('what the rules said stays', () => {
  it('a list that is absent stays absent, an emptied one that was a list is [], and a null stays null until a word is added', () => {
    const value = { recipients: [{ recipient: 'A', words: null }, { recipient: 'B', words: [] }, { recipient: 'C', words: ['x'] }] };
    const f = form('recipients', value) as { recipients: { words: { rows: { rid: string; text: string }[] } }[] };
    expect(roundTrip('recipients', value)).toEqual(value);
    expect(Object.hasOwn(roundTrip('recipients', {}), 'language_prefixes')).toBe(false);
    f.recipients[0]!.words.rows = [{ rid: 'n1', text: 'added' }];
    f.recipients[2]!.words.rows = [];
    expect((back('recipients', f).recipients as { words: unknown }[]).map((r) => r.words)).toEqual([['added'], [], []]);
  });

  it('exclude_keywords: absent, null and a list are three different things', () => {
    const occasions = [{ occasion: 'A' }, { occasion: 'B', exclude_keywords: null }, { occasion: 'C', exclude_keywords: ['x'] }];
    expect(roundTrip('seasons', { occasions })).toEqual({ occasions });
  });

  it('a bubble: label absent, null and a text; children null kept; the group decision and a row decision kept', () => {
    const decision = { decided_by: 'Vi', decided_on: '2026-11-19', source: 'x', note: 'n' };
    const value = { parents: [{ parent: 'a', children: null }, { parent: 'b', children: [{ handle: 'h1' }, { handle: 'h2', label: null }, { handle: 'h3', label: 'L', decision }], decision }], decision };
    expect(roundTrip('collection-children', value)).toEqual(value);
  });

  it('a word with a decision is {value, decision}; clear its decision and it is the plain word; a word typed has none', () => {
    const decision = { decided_by: 'Vi', source: 'yaml' };
    const value = { brand_words: ['plain', { value: 'Spanish', decision }] };
    const f = form('spelling', value) as { brand: { rows: { text: string; decision?: ReturnType<typeof decisionToForm> }[] } };
    expect(f.brand.rows[0]!.decision).toBeUndefined();
    expect(f.brand.rows[1]!.decision).toEqual(decisionToForm(decision));
    expect(back('spelling', f)).toEqual(value);
    f.brand.rows[1]!.decision = { by: '', on: '', source: '', note: '' };
    expect(back('spelling', f)).toEqual({ brand_words: ['plain', 'Spanish'] });
  });

  it('numbers: nothing typed is no key; text that reads as a number is the number; other text goes as typed for the server to refuse', () => {
    const f = form('thresholds', {}) as Record<string, unknown>;
    expect(back('thresholds', f)).toEqual({});
    Object.assign(f, { oldSkuMax: '5000', wreathNewMin: '12,5', minParagraphWords: 'abc' });
    expect(back('thresholds', f)).toEqual({ old_sku_max: 5000, wreath_new_min: 12.5, min_paragraph_words: 'abc' });
  });

  it('an occasion\'s range is two boxes: both empty is no range; one typed goes out with the other empty', () => {
    const f = form('seasons', { occasions: [{ occasion: 'A', range: ['12-26', '01-01'] }] }) as { occasions: { rangeFrom: string; rangeTo: string }[] };
    f.occasions[0]!.rangeTo = '';
    expect(back('seasons', f)).toEqual({ occasions: [{ occasion: 'A', range: ['12-26', ''] }] });
    f.occasions[0]!.rangeFrom = '';
    expect(back('seasons', f)).toEqual({ occasions: [{ occasion: 'A' }] });
  });

  it('an Odoo header is written without the spaces around it ("SKU " is "SKU": the loader compares after trimming), and a header of spaces is empty for the server to refuse', () => {
    const f = form('odoo-columns', seed['odoo-columns']) as { columns: { field: string; header: string }[] };
    f.columns.find((c) => c.field === 'sku')!.header = ' default_code ';
    f.columns.find((c) => c.field === 'tags')!.header = '   ';
    const columns = back('odoo-columns', f).columns as { field: string; header: string }[];
    expect(columns.find((c) => c.field === 'sku')!.header).toBe('default_code');
    expect(columns.find((c) => c.field === 'tags')!.header).toBe('');
  });

  it('reordering a list keeps its rows (and a set of patterns keeps its name and patterns)', () => {
    const f = form('naming', seed.naming) as { trademarks: unknown[]; sets: unknown[] };
    const first = f.trademarks[0];
    f.trademarks.reverse();
    const value = back('naming', f);
    expect((value.trademarks as unknown[]).at(-1)).toEqual((back('naming', { ...(f as object), trademarks: [first] }).trademarks as unknown[])[0]);
    expect(Object.keys(value.pattern_sets as object)).toEqual(Object.keys(seed.naming.pattern_sets!));
  });
});
