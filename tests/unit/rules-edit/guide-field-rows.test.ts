// The field tables of the rules-file guide (/guide/rule-file) are built from the file's JSON Schema, so they cannot go
// stale on their own: this pins what is hand-written around it. Every field of the schema has a sentence in both
// languages (a field added to the schema without one is red), no sentence is left without a field, the allowed values are
// the ones of the schema's own enums, and "required" is worked out through the parent chain (`price.method` is required
// only when there is a `price`).
import { describe, expect, it } from 'vitest';
import { fieldRows, type FieldRow } from '@/components/features/guide-rule-file/field-rows';
import { fieldMeaningKey, isDecisionPath, isElementPath, MEANING_KEYS } from '@/components/features/guide-rule-file/field-meaning-keys';
import { formFieldDescriptors } from '@/lib/rules/edit/form-field-descriptors';
import { RULE_UNIT_KINDS } from '@/lib/rules/schema-upgrades/rule-schema-versions';
import { COVER_INSIDE, PRODUCT_TYPE_GROUPS } from '@/lib/rules/standard/schemas-product-type';
import { PRICE_METHODS } from '@/lib/rules/standard/schemas-product-type-price';
import en from '@/messages/en/index.ts';
import vi from '@/messages/vi/index.ts';

type Tree = { [key: string]: string | Tree };
const messages = (catalog: unknown) => (catalog as { guideRuleFile: { field: Tree; table: { type: Tree } } }).guideRuleFile;

/** Every table of the page: the profile (no price method), one per price method, one per shared group. */
function allTables(): { name: string; rows: FieldRow[] }[] {
  return [
    { name: 'product-type', rows: fieldRows('product-type') },
    ...PRICE_METHODS.map((m) => ({ name: `price ${m}`, rows: fieldRows('product-type', m) })),
    ...RULE_UNIT_KINDS.filter((k) => k !== 'product-type').map((k) => ({ name: k, rows: fieldRows(k) })),
  ];
}
const rowOf = (rows: readonly FieldRow[], path: string): FieldRow => {
  const row = rows.find((r) => r.path === path);
  if (!row) throw new Error(`no row ${path}`);
  return row;
};

describe('guide field rows: every field has a sentence, every sentence a field', () => {
  it('every field of the 9 unit kinds is a row with a sentence in vi and en, or is a list element / a decision part', () => {
    const tablesOf = (kind: string) => allTables().filter((t) => (kind === 'product-type' ? t.name === 'product-type' || t.name.startsWith('price ') : t.name === kind));
    for (const kind of RULE_UNIT_KINDS) {
      const shown = new Set(tablesOf(kind).flatMap((t) => t.rows.map((r) => r.path)));
      for (const d of formFieldDescriptors(kind)) {
        const method = d.when?.method;
        const key = fieldMeaningKey(d.path, method);
        if (isElementPath(d.path) || isDecisionPath(d.path)) {
          expect(key, `${kind} ${d.path}`).toBeNull();
          continue;
        }
        expect(key, `${kind} ${d.path} has no sentence (add it to field-meaning-keys.ts and the messages)`).not.toBeNull();
        for (const catalog of [vi, en]) expect(Object.hasOwn(messages(catalog).field, key!), `${key} in ${catalog === vi ? 'vi' : 'en'}`).toBe(true);
        expect(shown.has(d.path), `${kind} ${d.path} is in no table`).toBe(true);
      }
    }
  });

  it('every sentence of `field` is used by a field of the schema (no sentence is left over)', () => {
    const used = new Set(RULE_UNIT_KINDS.flatMap((k) => formFieldDescriptors(k).flatMap((d) => fieldMeaningKey(d.path, d.when?.method) ?? [])));
    for (const catalog of [vi, en]) expect(Object.keys(messages(catalog).field).sort()).toEqual([...used].sort());
    expect([...used].sort()).toEqual([...MEANING_KEYS].sort());
  });

  it('every table is non-empty and shows no decision part and no list element', () => {
    for (const t of allTables()) {
      expect(t.rows.length, t.name).toBeGreaterThan(0);
      for (const r of t.rows) {
        expect(isDecisionPath(r.path) || isElementPath(r.path), `${t.name} ${r.path}`).toBe(false);
      }
    }
  });

  it('every type word a row can show exists in vi and en', () => {
    const keys = new Set(allTables().flatMap((t) => t.rows.map((r) => r.type.key)));
    for (const catalog of [vi, en]) for (const key of keys) expect(Object.hasOwn(messages(catalog).table.type, key), key).toBe(true);
    for (const catalog of [vi, en]) expect(Object.keys(messages(catalog).table.type).sort()).toEqual([...keys].sort());
  });
});

describe('guide field rows: allowed values are the schema\'s own', () => {
  const profile = fieldRows('product-type');
  it('group, price method and cover_inside list the enums the schema is built from', () => {
    expect(rowOf(profile, 'group').values).toEqual([...PRODUCT_TYPE_GROUPS]);
    expect(rowOf(profile, 'price.method').values).toEqual([...PRICE_METHODS]);
    expect(rowOf(profile, 'description.cover_inside').values).toEqual([...COVER_INSIDE]);
  });

  it('a price shows its type word instead of listing not-sold and unknown as values', () => {
    const fixed = fieldRows('product-type', 'fixed');
    expect(rowOf(fixed, 'price.prices.non_license')).toMatchObject({ type: { key: 'price' }, values: [] });
    expect(rowOf(fieldRows('product-type', 'pack'), 'price.packs[].non_license')).toMatchObject({ type: { key: 'amount' }, values: [] });
    expect(rowOf(fieldRows('product-type', 'nesting'), 'price.allowed.license')).toMatchObject({ type: { key: 'amount' } });
  });

  it('types: lists name their elements, a minimum shows, a list that may be null says so', () => {
    expect(rowOf(profile, 'name.patterns')).toMatchObject({ type: { key: 'listOfText', atLeast: 1 } });
    expect(rowOf(profile, 'configuration')).toMatchObject({ type: { key: 'stringNotEmpty' } });
    expect(rowOf(fieldRows('seasons'), 'lookahead_days')).toMatchObject({ type: { key: 'integerMin', min: '1' } });
    expect(rowOf(fieldRows('seasons'), 'occasions[].range')).toMatchObject({ type: { key: 'array', atLeast: 2 } });
    expect(rowOf(fieldRows('seasons'), 'occasions[].exclude_keywords')).toMatchObject({ type: { key: 'listOfWordItemNullable' } });
    expect(rowOf(fieldRows('recipients'), 'recipients[].words')).toMatchObject({ type: { key: 'listOfWordItemNullable' } });
    expect(rowOf(fieldRows('collection-children'), 'parents[].children')).toMatchObject({ type: { key: 'listOfGroupsNullable' } });
    expect(rowOf(fieldRows('collection-children'), 'parents[].children[].label')).toMatchObject({ type: { key: 'nullText' } });
  });

  it('a keyed list names the fields that tell its items apart', () => {
    expect(rowOf(fieldRows('product-type', 'pack'), 'price.packs').keyedBy).toEqual(['size', 'subtype']);
    expect(rowOf(fieldRows('product-type', 'fixed'), 'price.manual_prices').keyedBy).toEqual(['license', 'price']);
    expect(rowOf(fieldRows('odoo-columns'), 'columns').keyedBy).toEqual(['field']);
  });
});

describe('guide field rows: "required" through the parent chain', () => {
  const profile = fieldRows('product-type');
  it('a field required inside an optional part is "required when the part is there"', () => {
    expect(rowOf(profile, 'price.method').required).toEqual({ state: 'ifParent', parent: 'price' });
    expect(rowOf(profile, 'description.cover_inside').required).toEqual({ state: 'ifParent', parent: 'description' });
    expect(rowOf(fieldRows('product-type', 'fixed'), 'price.prices').required).toEqual({ state: 'ifParent', parent: 'price' });
  });

  it('the same name can be required in one place and optional in another: license', () => {
    expect(rowOf(fieldRows('product-type', 'fixed'), 'price.prices.license').required).toEqual({ state: 'optional' });
    expect(rowOf(fieldRows('product-type', 'pack'), 'price.packs[].license').required).toEqual({ state: 'ifParent', parent: 'price.packs' });
  });

  it('a field required at the top is plainly required, an optional one plainly optional', () => {
    expect(rowOf(profile, 'configuration').required).toEqual({ state: 'yes' });
    expect(rowOf(profile, 'group').required).toEqual({ state: 'yes' });
    expect(rowOf(profile, 'price').required).toEqual({ state: 'optional' });
    expect(rowOf(fieldRows('thresholds'), 'old_sku_max').required).toEqual({ state: 'optional' });
    expect(rowOf(fieldRows('odoo-columns'), 'columns[].header').required).toEqual({ state: 'yes' });
  });

  it('the two price methods that share a path keep their own rows', () => {
    expect(rowOf(fieldRows('product-type', 'variants'), 'price.variants').type.key).toBe('map');
    expect(rowOf(fieldRows('product-type', 'wreath_age'), 'price.variants').type.key).toBe('object');
    expect(rowOf(fieldRows('product-type', 'peer_mode'), 'price.packs').type.key).toBe('listOfGroups');
  });
});
