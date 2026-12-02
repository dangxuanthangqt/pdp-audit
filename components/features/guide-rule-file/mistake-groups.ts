// How the guide groups the mistake files (names = errors/<name>.json, in the order shown). Every file of
// public/rule-examples/errors is in exactly one group: a test keeps the two lists the same.

export const MISTAKE_GROUPS = [
  { id: 'file', names: ['not-a-json-file', 'wrong-format-name', 'format-version-too-new', 'schema-version-too-new', 'unit-listed-twice', 'kind-does-not-match-unit', 'full-file-without-shared-units'] },
  { id: 'fields', names: ['missing-required-field', 'misspelled-field-name', 'price-written-as-text', 'unknown-price-method', 'number-only-map-key'] },
  { id: 'names', names: ['two-name-sources', 'unknown-pattern-set'] },
  { id: 'odoo', names: ['odoo-columns-without-record-id'] },
] as const;
