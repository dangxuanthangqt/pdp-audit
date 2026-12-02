// The fields of an edit form for one unit kind, read from the file's JSON Schema (rule-file-json-schema.ts), so a form
// offers exactly what a file may hold: the path, its type, whether it is required, the allowed values, the minimum, the
// key fields of a list's elements, and the price method a field belongs to. No checking logic: the server checks with
// prepareRuleChange. Paths use `[]` for "each element of the list" and `*` for "each key of the map".
//
//   price                       object; `price.method` lists the 8 methods; the fields of one method carry `when`
//   price.prices.non_license    a price: type ['number', 'object', 'string'], enum = the tokens ('not-sold', 'unknown')
//   price.packs                 array, itemsKey ['size', 'subtype'] (history/rule-value-diff.ts KEYED_LISTS)
//   price.packs[].size          integer, required
//   price.variants / .*         map / each value of it

import { KEYED_LISTS } from '../history/rule-value-diff';
import type { RuleUnitKind } from '../schema-upgrades/rule-schema-versions';
import { ruleFileJsonSchema, UNIT_SCHEMA_DEF } from './rule-file-json-schema';

export interface FormFieldDescriptor {
  readonly path: string;
  /** JSON Schema type, `map` for an object with free keys, a list when several are accepted. */
  readonly type: string | readonly string[];
  readonly required: boolean;
  readonly enum?: readonly string[];
  /** Inclusive minimum: characters of a string, items of a list, value of a number. */
  readonly min?: number;
  /** Key fields of the elements of a keyed list. */
  readonly itemsKey?: readonly string[];
  /** Only for this price method. */
  readonly when?: { readonly method: string };
}

type Node = Record<string, unknown>;
type Out = FormFieldDescriptor[];

const defs = (): Record<string, Node> => ruleFileJsonSchema().$defs as Record<string, Node>;
const resolve = (n: Node): Node => (typeof n.$ref === 'string' ? resolve(defs()[n.$ref.replace('#/$defs/', '')]!) : n);
const join = (path: string, key: string): string => (path ? `${path}.${key}` : key);
const lastKey = (path: string): string => path.slice(path.lastIndexOf('.') + 1);

function minOf(n: Node): number | undefined {
  const m = n.minLength ?? n.minItems ?? (typeof n.minimum === 'number' && n.minimum > Number.MIN_SAFE_INTEGER ? n.minimum : undefined);
  if (typeof m === 'number') return m;
  return n.type === 'integer' && typeof n.exclusiveMinimum === 'number' ? n.exclusiveMinimum + 1 : undefined;
}

function enumOf(n: Node): string[] | undefined {
  if (Array.isArray(n.enum)) return n.enum.map(String);
  return n.const !== undefined ? [String(n.const)] : undefined;
}

function leaf(n: Node, path: string, required: boolean, when: FormFieldDescriptor['when']): FormFieldDescriptor {
  const choices = Array.isArray(n.anyOf) ? (n.anyOf as Node[]).map(resolve) : null;
  const type = choices ? [...new Set(choices.map((c) => String(c.type)))] : String(n.type);
  const values = choices ? choices.flatMap((c) => enumOf(c) ?? []) : enumOf(n);
  const min = choices ? undefined : minOf(n);
  return { path, type, required, ...(values?.length && { enum: values }), ...(min !== undefined && { min }), ...(when && { when }) };
}

function walk(raw: Node, path: string, required: boolean, when: FormFieldDescriptor['when'], out: Out): void {
  const n = resolve(raw);
  const branches = Array.isArray(n.oneOf) ? (n.oneOf as Node[]).map(resolve) : null;
  if (branches) {
    out.push({ path, type: 'object', required, ...(when && { when }) });
    const methods = branches.map((b) => String(((b.properties as Record<string, Node>).method ?? {}).const));
    out.push({ path: join(path, 'method'), type: 'string', required: true, enum: methods });
    branches.forEach((b, i) => walkProperties(b, path, { method: methods[i]! }, out, ['method']));
    return;
  }
  if (n.type === 'object' && n.properties) {
    if (path) out.push({ path, type: 'object', required, ...(when && { when }) });
    walkProperties(n, path, when, out);
    return;
  }
  if (n.type === 'object' && typeof n.additionalProperties === 'object') {
    out.push({ path, type: 'map', required, ...(when && { when }) });
    walk(n.additionalProperties as Node, `${path}.*`, true, when, out);
    return;
  }
  if (n.type === 'array') {
    const itemsKey = KEYED_LISTS[lastKey(path)];
    const min = minOf(n);
    out.push({ path, type: 'array', required, ...(min !== undefined && { min }), ...(itemsKey && { itemsKey }), ...(when && { when }) });
    if (n.items && typeof n.items === 'object') walk(n.items as Node, `${path}[]`, true, when, out);
    return;
  }
  out.push(leaf(n, path, required, when));
  // A list that may also be null (`anyOf [array, null]`): the entry above says so, and the elements of the list are fields too.
  const list = Array.isArray(n.anyOf) ? (n.anyOf as Node[]).map(resolve).find((c) => c.type === 'array') : undefined;
  if (list?.items && typeof list.items === 'object') walk(list.items as Node, `${path}[]`, true, when, out);
}

function walkProperties(n: Node, path: string, when: FormFieldDescriptor['when'], out: Out, skip: readonly string[] = []): void {
  const required = new Set(Array.isArray(n.required) ? (n.required as string[]) : []);
  for (const [key, child] of Object.entries(n.properties as Record<string, Node>)) {
    if (!skip.includes(key)) walk(child, join(path, key), required.has(key), when, out);
  }
}

const cache = new Map<RuleUnitKind, readonly FormFieldDescriptor[]>();

export function formFieldDescriptors(kind: RuleUnitKind): readonly FormFieldDescriptor[] {
  const known = cache.get(kind);
  if (known) return known;
  const out: Out = [];
  walk(defs()[UNIT_SCHEMA_DEF[kind]]!, '', true, undefined, out);
  const frozen = Object.freeze(out);
  cache.set(kind, frozen);
  return frozen;
}
