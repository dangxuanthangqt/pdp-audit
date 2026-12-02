// The Odoo load reads its column table from the rule unit shared/odoo-columns (phase 06): what the original rule file
// said, now from the database. Python's rules hold 1:1 (controller decision 3): a missing record_id or bundle
// component column blocks the load (Python stops with a KeyError), any other missing field is a warning that never
// blocks it. A header the export does not have fails with the OdooColumnError sentence, which since the cutover points
// at the Odoo columns on the Rules page instead of config/odoo_columns.yaml (deviation recorded).
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadAllRules } from '@/lib/rules/load-all-rules';
import { loadOdooColumns } from '@/lib/rules/rule-sets';
import { RuleUnitError } from '@/lib/rules/rule-unit-error';
import { setDefaultRuleSourceForTests } from '@/lib/rules/sources/default-rule-source';
import type { SharedParams } from '@/lib/rules/standard/schemas-shared';
import { OdooColumnError, XlsxOdooSource } from '@/lib/sources/odoo-file';
import { validateOdooFile } from '@/lib/sources/odoo-validate';
import { importedModel, withSharedSource } from '../../fixtures/rules-standard/broken-unit';
import { importedRuleSource } from '../../helpers/use-imported-rule-source';
import { tempDirFactory, writeExport } from './xlsx-helper';

const tempDir = tempDirFactory();
afterEach(() => setDefaultRuleSourceForTests(importedRuleSource));

type Columns = SharedParams['odoo-columns'];
const columnsWith = (change: (c: Columns['columns']) => Columns['columns']): Columns => {
  const unit = importedModel().shared['odoo-columns'];
  return { ...unit, columns: change(unit.columns) };
};
const useColumns = (c: Columns) => {
  const source = withSharedSource('odoo-columns', c);
  setDefaultRuleSourceForTests(() => source);
};
const ROW = { record_id: 1, sku: 'LP1', product_configuration: 'Lovepop Card', shopify_status: 'Active', sales_channels: 'Online Store' };

async function exportFile(): Promise<string> {
  const file = path.join(tempDir(), 'Product_product.template_2026-11-11.xlsx');
  await writeExport(file, [ROW]);
  return file;
}

describe('Odoo columns from the database', () => {
  it('a field without a column is a warning (ODOO_COLUMN_FIELD_MISSING): the load runs, that field stays empty', async () => {
    useColumns(columnsWith((cols) => cols.filter((c) => c.field !== 'occasion')));
    const loaded = loadAllRules();
    expect(loaded.issues.filter((i) => i.code === 'ODOO_COLUMN_FIELD_MISSING').map((i) => [i.severity, i.message])).toEqual([['warning', 'no column for occasion: occasion is always empty']]);
    expect(loadOdooColumns()).not.toHaveProperty('occasion');
    const snap = await new XlsxOdooSource({ path: await exportFile() }).load();
    expect(snap.products.get('LP1')).toMatchObject({ sku: 'LP1' });
    expect(snap.products.get('LP1')).not.toHaveProperty('occasion');
  });

  it('no record_id column blocks the load (ODOO_COLUMN_REQUIRED_MISSING), naming the unit and the field', () => {
    useColumns(columnsWith((cols) => cols.filter((c) => c.field !== 'record_id')));
    expect(() => loadOdooColumns()).toThrow(RuleUnitError);
    expect(() => new XlsxOdooSource({ path: 'x.xlsx' })).toThrow(/^shared\/odoo-columns › columns: no column for record_id: /);
  });

  it('a header the export does not have: the OdooColumnError sentence names the Rules page', async () => {
    useColumns(columnsWith((cols) => cols.map((c) => (c.field === 'sku' ? { ...c, header: 'Internal Reference (renamed)' } : c))));
    const file = await exportFile();
    const expected = `Odoo export is missing mapped column(s): Internal Reference (renamed) (for sku). File: ${path.basename(file)}. Check the Odoo columns on the Rules page (Shared settings, /rules/shared#shared-odoo-columns).`;
    await expect(new XlsxOdooSource({ path: file }).load()).rejects.toThrow(new OdooColumnError(expected));
    expect(await validateOdooFile(file)).toMatchObject({ status: 'rejected', errors: [expected] });
  });
});
