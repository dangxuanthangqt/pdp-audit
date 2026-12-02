// The rows of one field table of the rules-file guide, worked out from the file's JSON Schema (formFieldDescriptors) at
// render time: path, type, allowed values and "required". Only the meaning of a field is written by hand
// (field-meaning-keys.ts). Plain module: the page body and the tests read it.
//
// "Required" is the schema's `required` of the field inside its parent, so on its own it misleads: `price.method` is
// required, but only when the profile has a `price`. The row says so: yes / optional / required when <nearest optional
// part> is there.

import { formFieldDescriptors, type FormFieldDescriptor } from '@/lib/rules/edit/form-field-descriptors';
import type { RuleUnitKind } from '@/lib/rules/schema-upgrades/rule-schema-versions';
import type { PriceMethod } from '@/lib/rules/standard/schemas-product-type-price';
import { fieldMeaningKey, isDecisionPath, isElementPath } from './field-meaning-keys';

export type RequiredState = { readonly state: 'yes' | 'optional' } | { readonly state: 'ifParent'; readonly parent: string };

/** `key` is a `table.type.<key>` sentence; `min` fills its `{min}`; `atLeast` adds "at least N items". */
export interface TypeSpec {
  readonly key: string;
  readonly min?: string;
  readonly atLeast?: number;
}

export interface FieldRow {
  readonly path: string;
  /** `field.<key>` of the guide messages. */
  readonly meaningKey: string;
  readonly type: TypeSpec;
  /** The enum of the field, empty when the type word says it all (a price). */
  readonly values: readonly string[];
  /** The fields that tell the items of a list apart. */
  readonly keyedBy: readonly string[];
  readonly required: RequiredState;
}

type Descriptor = FormFieldDescriptor;
const NULL_PRICE = ['not-sold', 'unknown'];
// A JSON Schema `type: ['string', 'null']` on a plain field reaches the descriptor as the text 'string,null'.
const typesOf = (d: Descriptor): readonly string[] => (Array.isArray(d.type) ? d.type : String(d.type).split(','));
const sameMethod = (a: Descriptor, b: Descriptor) => !a.when || a.when.method === b.when?.method;
const isInside = (outer: string, inner: string) => inner.startsWith(outer) && '.['.includes(inner.charAt(outer.length));

/** The element of a list (`path[]`) or of a table (`path.*`) a row describes. */
const elementOf = (d: Descriptor, all: readonly Descriptor[]) => all.find((a) => (a.path === `${d.path}[]` || a.path === `${d.path}.*`) && sameMethod(a, d));

function listType(d: Descriptor, all: readonly Descriptor[]): TypeSpec {
  const element = elementOf(d, all);
  const elementTypes = element ? typesOf(element) : [];
  const nullable = typesOf(d).includes('null') ? 'Nullable' : '';
  const base = !element ? 'array' : elementTypes.includes('object') && !elementTypes.includes('string') ? 'listOfGroups'
    : elementTypes.includes('object') ? 'listOfWordItem' : elementTypes.includes('number') ? 'listOfNumber' : 'listOfText';
  return { key: `${base}${nullable}`, ...(d.min !== undefined && !nullable && { atLeast: d.min }) };
}

function typeOf(d: Descriptor, all: readonly Descriptor[]): TypeSpec {
  const types = typesOf(d);
  if (types.includes('array')) return listType(d, all);
  if (d.enum?.every((v) => NULL_PRICE.includes(v)) && types.includes('number')) return { key: types.includes('object') ? 'price' : 'amount' };
  if (types.includes('string') && types.includes('null')) return { key: 'nullText' };
  const type = types[0]!;
  if (type === 'string') return { key: d.min === 1 ? 'stringNotEmpty' : 'string' };
  if (type === 'integer' || type === 'number') return d.min !== undefined ? { key: `${type}Min`, min: String(d.min) } : { key: type };
  return { key: type };
}

function requiredOf(d: Descriptor, all: readonly Descriptor[]): RequiredState {
  if (!d.required) return { state: 'optional' };
  const optionalParents = all.filter((a) => !a.required && isInside(a.path, d.path) && sameMethod(a, d));
  const nearest = optionalParents.sort((a, b) => b.path.length - a.path.length)[0];
  return nearest ? { state: 'ifParent', parent: nearest.path } : { state: 'yes' };
}

/**
 * The rows of a unit kind's table. For a product type, no `method` gives the fields every profile has and a `method`
 * gives the fields of that price method only. List elements and `decision` parts are left out (their parent explains them;
 * the page explains `decision` once).
 */
export function fieldRows(kind: RuleUnitKind, method?: PriceMethod): FieldRow[] {
  const all = formFieldDescriptors(kind);
  return all
    .filter((d) => d.when?.method === method && !isElementPath(d.path) && !isDecisionPath(d.path))
    .map((d): FieldRow => {
      const type = typeOf(d, all);
      const values = type.key === 'price' || type.key === 'amount' ? [] : (d.enum ?? []);
      return {
        path: d.path,
        meaningKey: fieldMeaningKey(d.path, d.when?.method) ?? d.path,
        type,
        values,
        keyedBy: d.itemsKey ?? [],
        required: requiredOf(d, all),
      };
    });
}
