// JSON Schema (2020-12) of the rules interchange file (lib/rules/rule-file/rule-file-format.ts), generated with
// `z.toJSONSchema` from the unit schemas themselves, never written by hand: the file, the edit forms
// (form-field-descriptors.ts), the guide page and `/api/rules/schema` (later phases) all read this one object.
//
//   $id               urn:pdp-audit-rules:format-<format_version>:schemas-<total of the unit schema versions>
//   units[].oneOf     one entry shape per unit kind: `kind` const, `schema_version` const = the current version
//   $defs             the product type, the 8 shared units and the shapes they share (Decision, prices, word items)
//   x-schema-versions CURRENT_SCHEMA_VERSION
//   x-rules           the constraints JSON Schema cannot say (refinements), each with the sentence the screens show
//
// Input shape (`io: 'input'`): what a file may hold, optional keys optional. A type JSON Schema cannot express makes
// z.toJSONSchema throw (its default), never a silent `{}` that accepts anything. Byte-stable for the same schemas (a test
// keeps a snapshot). Computed once, frozen.

import { z } from 'zod';
import { Decision, TextItem } from '../decision-schema';
import { deepFreeze } from '../deep-freeze';
import { RULE_FILE_FORMAT, RULE_FILE_FORMAT_VERSION, RULE_FILE_SCOPES } from '../rule-file/rule-file-format';
import { CURRENT_SCHEMA_VERSION, type RuleUnitKind } from '../schema-upgrades/rule-schema-versions';
import { AmountToken, PriceToken } from '../standard/price-token';
import { ProductType } from '../standard/schemas-product-type';
import { LicensePrices } from '../standard/schemas-product-type-price';
import { SHARED_UNIT_NAMES, SHARED_UNIT_SCHEMAS } from '../standard/schemas-shared';
import { FIELD_RULES } from './field-rules';

/** `$defs` name of each unit kind's value schema. */
export const UNIT_SCHEMA_DEF: Readonly<Record<RuleUnitKind, string>> = {
  'product-type': 'ProductType',
  ...Object.fromEntries(SHARED_UNIT_NAMES.map((n) => [n, n.replace(/(^|-)(\w)/g, (_, _dash: string, c: string) => c.toUpperCase())])),
} as Record<RuleUnitKind, string>;

/** `product-types/<slug>`: the slug grammar of product-type-slug.ts. */
const PRODUCT_TYPE_UNIT = /^product-types\/[a-z0-9]+(-[a-z0-9]+)*$/;

function fileSchema() {
  const registry = z.registry<{ id: string }>();
  const named: [string, z.ZodType][] = [
    ['Decision', Decision],
    ['TextItem', TextItem],
    ['PriceToken', PriceToken],
    ['AmountToken', AmountToken],
    ['LicensePrices', LicensePrices],
    [UNIT_SCHEMA_DEF['product-type'], ProductType],
    ...SHARED_UNIT_NAMES.map((n): [string, z.ZodType] => [UNIT_SCHEMA_DEF[n], SHARED_UNIT_SCHEMAS[n]]),
  ];
  for (const [id, schema] of named) registry.add(schema, { id });
  const entry = <K extends RuleUnitKind>(kind: K, unit: z.ZodType, value: z.ZodType) =>
    z.strictObject({ unit, kind: z.literal(kind), schema_version: z.literal(CURRENT_SCHEMA_VERSION[kind]), value });
  const units = z.discriminatedUnion('kind', [
    entry('product-type', z.string().regex(PRODUCT_TYPE_UNIT), ProductType),
    ...SHARED_UNIT_NAMES.map((n) => entry(n, z.literal(`shared/${n}`), SHARED_UNIT_SCHEMAS[n])),
  ]);
  const file = z.strictObject({
    format: z.literal(RULE_FILE_FORMAT),
    format_version: z.literal(RULE_FILE_FORMAT_VERSION),
    scope: z.enum(RULE_FILE_SCOPES),
    exported_at: z.string().min(1),
    rules_version: z.number().int().nonnegative(),
    units: z.array(units),
  });
  return z.toJSONSchema(file, { target: 'draft-2020-12', io: 'input', metadata: registry });
}

let cached: Readonly<Record<string, unknown>> | undefined;

export function ruleFileJsonSchema(): Readonly<Record<string, unknown>> {
  if (cached) return cached;
  const { $schema, ...generated } = fileSchema();
  const total = Object.values(CURRENT_SCHEMA_VERSION).reduce((a, b) => a + b, 0);
  cached = deepFreeze({
    $schema,
    $id: `urn:${RULE_FILE_FORMAT}:format-${RULE_FILE_FORMAT_VERSION}:schemas-${total}`,
    title: `${RULE_FILE_FORMAT} (format ${RULE_FILE_FORMAT_VERSION})`,
    ...generated,
    'x-schema-versions': { ...CURRENT_SCHEMA_VERSION },
    'x-rules': FIELD_RULES.filter((r) => !r.expressible).map((r) => ({ rule: r.id, at: r.at, sentenceKey: `ruleIssues.field.${r.id}` })),
  });
  return cached;
}
