// The fields of an edit form (plan 261202-0025 phase 01), read from the JSON Schema (so the form and the file never
// disagree): path, type, required, the allowed values, the minimum, the key fields of a list's elements, and the price
// method a field belongs to. No checking logic: the server runs prepareRuleChange.
import { describe, expect, it } from 'vitest';
import { formFieldDescriptors, type FormFieldDescriptor } from '@/lib/rules/edit/form-field-descriptors';
import { RULE_UNIT_KINDS } from '@/lib/rules/schema-upgrades/rule-schema-versions';
import { COVER_INSIDE, PRODUCT_TYPE_GROUPS } from '@/lib/rules/standard/schemas-product-type';
import { PRICE_METHODS } from '@/lib/rules/standard/schemas-product-type-price';

const field = (list: readonly FormFieldDescriptor[], path: string, method?: string): FormFieldDescriptor => {
  const found = list.find((f) => f.path === path && f.when?.method === method);
  if (!found) throw new Error(`no field ${path}${method ? ` (${method})` : ''}: ${list.map((f) => f.path).join(', ')}`);
  return found;
};

describe('formFieldDescriptors', () => {
  const pt = formFieldDescriptors('product-type');

  it('product type: group, audited, cover_inside, the price method with their allowed values', () => {
    expect(field(pt, 'group')).toEqual({ path: 'group', type: 'string', required: true, enum: [...PRODUCT_TYPE_GROUPS] });
    expect(field(pt, 'audited')).toEqual({ path: 'audited', type: 'boolean', required: true });
    expect(field(pt, 'configuration')).toMatchObject({ type: 'string', required: true, min: 1 });
    expect(field(pt, 'description.cover_inside')).toMatchObject({ type: 'string', required: true, enum: [...COVER_INSIDE] });
    expect(field(pt, 'price.method')).toMatchObject({ type: 'string', required: true, enum: [...PRICE_METHODS] });
    expect(field(pt, 'price')).toMatchObject({ type: 'object', required: false });
  });

  it('fields of one price method say which method; a price takes a number, {old,new} or a token', () => {
    expect(field(pt, 'price.prices.non_license', 'fixed')).toMatchObject({ type: ['number', 'object', 'string'], required: false, enum: ['not-sold', 'unknown'] });
    expect(field(pt, 'price.manual_prices[].license', 'fixed')).toMatchObject({ type: 'string', required: true, enum: ['non_license', 'license'] });
    expect(field(pt, 'price.packs', 'pack')).toMatchObject({ type: 'array', itemsKey: ['size', 'subtype'] });
    expect(field(pt, 'price.packs[].size', 'pack')).toMatchObject({ type: 'integer', required: true });
    expect(field(pt, 'price.variants', 'variants')).toMatchObject({ type: 'map' });
    expect(field(pt, 'price.variants.*.license', 'variants')).toMatchObject({ required: false });
    expect(pt.filter((f) => f.path === 'price.packs').map((f) => f.when?.method)).toEqual(['peer_mode', 'pack']);
  });

  it('shared units: list keys and allowed values', () => {
    const tk = formFieldDescriptors('title-keywords');
    expect(field(tk, 'title_edge_cases')).toMatchObject({ type: 'array', itemsKey: ['keyword'] });
    expect(field(tk, 'title_edge_cases[].status')).toMatchObject({ type: 'string', required: false, enum: ['MANUAL', 'NO_REFERENCE'] });
    expect(field(formFieldDescriptors('odoo-columns'), 'columns[].header')).toMatchObject({ type: 'string', required: true, min: 1 });
    expect(field(formFieldDescriptors('seasons'), 'lookahead_days')).toMatchObject({ type: 'integer', min: 1 });
  });

  it('a list that may also be null is walked like a list: its elements have their fields (the three such lists of the shared units)', () => {
    const recipients = formFieldDescriptors('recipients');
    expect(field(recipients, 'recipients[].words')).toMatchObject({ type: ['array', 'null'] });
    expect(field(recipients, 'recipients[].words[]')).toMatchObject({ type: ['string', 'object'], required: true });
    const seasons = formFieldDescriptors('seasons');
    expect(field(seasons, 'occasions[].exclude_keywords')).toMatchObject({ type: ['array', 'null'], required: false });
    expect(field(seasons, 'occasions[].exclude_keywords[]')).toMatchObject({ type: ['string', 'object'], required: true });
    const children = formFieldDescriptors('collection-children');
    expect(field(children, 'parents[].children[]')).toMatchObject({ type: 'object', required: true });
    expect(field(children, 'parents[].children[].handle')).toMatchObject({ type: 'string', required: true, min: 1 });
    expect(field(children, 'parents[].children[].label')).toMatchObject({ required: false });
    expect(field(children, 'parents[].children[].decision.source')).toMatchObject({ required: true });
  });

  it('every kind gives fields; the same kind gives the same list', () => {
    for (const kind of RULE_UNIT_KINDS) expect(formFieldDescriptors(kind).length, kind).toBeGreaterThan(1);
    expect(formFieldDescriptors('naming')).toEqual(formFieldDescriptors('naming'));
  });
});
