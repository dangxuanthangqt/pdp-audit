// Field rules of the unit schemas whose Zod message is the only thing that names them: refinements JSON Schema cannot
// express (`expressible: false`, listed in the file schema's `x-rules`) and unions/keys with a custom message. Each one
// gets its own sentence (`ruleIssues.field.<id>`). `message` is the schema's text exactly: a test raises each one from
// the real schema, so a changed message fails there instead of silently falling back to a generic sentence.

export interface FieldRule {
  readonly id: string;
  readonly message: string;
  /** false: JSON Schema cannot say it (a superRefine / refine), so the file schema lists it in `x-rules`. */
  readonly expressible: boolean;
  /** Where it applies: `<unit kind> › <path>` (`*` = any map key). */
  readonly at: readonly string[];
}

export const FIELD_RULES: readonly FieldRule[] = [
  { id: 'nameOneSource', message: 'exactly one of patterns, pattern_set or rule is required', expressible: false, at: ['product-type › name'] },
  { id: 'configurationNeedsLetterOrDigit', message: 'needs at least one letter or digit (it names the unit)', expressible: false, at: ['product-type › configuration'] },
  { id: 'notAuditedNoPrice', message: 'a product type that is not audited has no price', expressible: false, at: ['product-type › price'] },
  { id: 'notAuditedNoName', message: 'a product type that is not audited has no name', expressible: false, at: ['product-type › name'] },
  {
    id: 'mapKeyNotNumber',
    message: 'a key may not be a plain number (JSON moves those first)',
    expressible: false,
    at: ['product-type › price.variants.*', 'product-type › price.by_variant_keyword.*', 'naming › pattern_sets.*'],
  },
  {
    id: 'mapKeyNotEmpty',
    message: 'a key may not be empty',
    expressible: true,
    at: ['product-type › price.variants.*', 'product-type › price.by_variant_keyword.*', 'naming › pattern_sets.*'],
  },
  { id: 'priceToken', message: 'expected a price: a number, { old, new }, "not-sold" or "unknown"', expressible: true, at: ['product-type › price'] },
  { id: 'amountToken', message: 'expected a price: a number, "not-sold" or "unknown"', expressible: true, at: ['product-type › price'] },
  { id: 'textItem', message: 'expected a string or { value, decision }', expressible: true, at: ['word lists of every unit'] },
];

const BY_MESSAGE: ReadonlyMap<string, FieldRule> = new Map(FIELD_RULES.map((r) => [r.message, r]));

/** The field rule a schema issue's message names, if any. */
export const fieldRuleOf = (message: string): FieldRule | undefined => BY_MESSAGE.get(message);
