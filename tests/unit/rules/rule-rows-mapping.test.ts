// A product type row holds every field of the ProductType schema: configuration/group/audited in their own columns,
// every other field as a JSON column. A field added to the schema without a column would be silently dropped on write.
import { getTableColumns } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { ruleProductTypes } from '@/lib/db/schema/rules';
import { decodeProductTypeRow, PRODUCT_TYPE_JSON_COLUMNS, productTypeToRow } from '@/lib/rules/history/rule-rows-mapping';
import { ProductType } from '@/lib/rules/standard/schemas-product-type';

const sorted = (xs: readonly string[]) => [...xs].sort();

describe('product type ↔ rule_product_types row', () => {
  it('every ProductType field has a column: configuration, group, audited + one JSON column each for the rest', () => {
    expect(sorted(Object.keys(ProductType.shape))).toEqual(sorted(['configuration', 'group', 'audited', ...PRODUCT_TYPE_JSON_COLUMNS.map(([field]) => field)]));
  });

  it('every column of the table is written: the mapped ones + slug, schema_version, updated_at', () => {
    const mapped = ['configuration', 'grp', 'audited', 'slug', 'schemaVersion', 'updatedAt', ...PRODUCT_TYPE_JSON_COLUMNS.map(([, column]) => column)];
    expect(sorted(Object.keys(getTableColumns(ruleProductTypes)))).toEqual(sorted(mapped));
  });

  it('a product type with every optional field round-trips through its row', () => {
    const decision = { decided_by: 'Vi', decided_on: '2026-11-12', source: 'chat', note: 'n' };
    const full = ProductType.parse({
      configuration: 'Lovepop Card',
      group: 'card',
      audited: true,
      price: { method: 'fixed', prices: { non_license: 13, license: 'not-sold' }, single_item: true },
      name: { patterns: ['{name} Pop-Up Card'], note: 'x' },
      description: { cover_inside: 'old_exempt' },
      notes: ['first', 'second'],
      decision,
    });
    const row = productTypeToRow(full, 1, '2026-12-01T10:00:00');
    expect(Object.values(row).every((v) => v !== undefined)).toBe(true);
    expect(decodeProductTypeRow(row)).toMatchObject({ unit: 'product-types/lovepop-card', schemaVersion: 1, issues: [], payload: full });
  });
});
