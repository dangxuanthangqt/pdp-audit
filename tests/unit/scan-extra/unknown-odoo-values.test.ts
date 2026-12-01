// New values in the Odoo taxonomy fields (plan 261201-1055 phase 07): the recorder that an Odoo load runs through
// `loadOdoo(…, { recordValues })`. First load = baseline (acknowledged), later loads record values never seen as `new`
// and report the ones the rules do not know; it never changes odoo_products and never fails the load.
import { beforeEach, describe, expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { acknowledgeOdooValues } from '@/lib/odoo-values/acknowledge-odoo-values';
import { createOdooValuesRecorder } from '@/lib/odoo-values/record-unknown-odoo-values';
import { loadAllRules, type LoadRulesResult } from '@/lib/rules/load-all-rules';
import { RULES_STALE, WHOLE_RULES_UNIT, type RuleIssue } from '@/lib/rules/rule-issue';
import { loadOdoo } from '@/lib/scan/odoo-load';
import type { OdooProduct } from '@/lib/domain/odoo-product';
import { FakeOdoo } from '../../helpers/builders';
import { all, exec, getMeta, openMemoryDb, scalar } from '../../helpers/memory-db';

const product = (sku: string, over: Partial<OdooProduct> = {}): OdooProduct => ({
  sku, product_configuration: 'Lovepop Card', shopify_status: 'Active', sales_channels: 'Online Store', ...over,
});
const file = (name: string, products: OdooProduct[]) => new FakeOdoo(Object.fromEntries(products.map((p) => [p.sku!, p])), name);
const BASE = [product('A1', { license_name: 'Disney', recipient: 'Any mom', occasion: 'Christmas', category: 'Cards' }), product('A2')];

let h: DbHandle;
beforeEach(() => void (h = openMemoryDb()));

async function load(source: FakeOdoo, rules: () => LoadRulesResult = () => loadAllRules(), force = false) {
  const rec = createOdooValuesRecorder({ rules });
  const result = await loadOdoo(h, source, { force, recordValues: rec.hook });
  return { result, report: rec.report() };
}
const rows = () => all(h, 'SELECT field, value, status, ack_source, product_count FROM odoo_known_values ORDER BY field, value');
const status = (field: string, value: string) => scalar(h, 'SELECT status FROM odoo_known_values WHERE field=? AND value=?', field, value);

describe('baseline', () => {
  it('a fresh install: the first file is the baseline (acknowledged, nothing reported)', async () => {
    const { report } = await load(file('one.xlsx', BASE));
    expect(report).toEqual({ unknownValues: [], unknownValuesTotal: 0, warnings: [] });
    expect(rows().every((r) => r.status === 'acknowledged' && r.ack_source === 'baseline')).toBe(true);
    expect(status('license_name', 'Disney')).toBe('acknowledged');
    expect(getMeta(h, 'odoo_values_baseline_at')).not.toBeNull();
    expect(getMeta(h, 'odoo_values_for')).toBe('one.xlsx|2026-11-11T10:00:00');
  });

  it('products loaded before the feature (no baseline yet) + a file with new values: only the new values are reported', async () => {
    await loadOdoo(h, file('old.xlsx', BASE)); // loaded without the recorder (before this phase)
    const { report } = await load(file('new.xlsx', [...BASE, product('B1', { license_name: 'Bluey', product_configuration: 'Brand New Line' })]));
    expect(report.unknownValues).toEqual([
      { field: 'product_configuration', value: 'Brand New Line', products: 1 },
      { field: 'license_name', value: 'Bluey', products: 1 },
    ]);
    expect(status('license_name', 'Disney')).toBe('acknowledged');
    expect(status('license_name', 'Bluey')).toBe('new');
  });
});

describe('after the baseline', () => {
  beforeEach(async () => void (await load(file('one.xlsx', BASE))));

  it('a new value is reported once; reloading the same file adds no row', async () => {
    const two = file('two.xlsx', [...BASE, product('B1', { license_name: 'Bluey' }), product('B2', { license_name: 'Bluey' })]);
    expect((await load(two)).report.unknownValues).toEqual([{ field: 'license_name', value: 'Bluey', products: 2 }]);
    const before = rows();
    expect((await load(two, undefined, true)).report).toEqual({ unknownValues: [], unknownValuesTotal: 0, warnings: [] });
    expect(rows()).toEqual(before);
    const three = file('three.xlsx', [...BASE, product('B3', { license_name: 'Bluey' })]);
    expect((await load(three)).report.unknownValues).toEqual([]); // seen before: not reported again
    expect(status('license_name', 'Bluey')).toBe('new'); // still waiting for an acknowledgement
  });

  it('values the rules know are stored but not reported: a product type, a recipient in another case, an occasion', async () => {
    const two = file('two.xlsx', [product('C1', { product_configuration: 'Lovepop Card Pack', recipient: 'ANY MOM', occasion: 'Hanukkah' })]);
    expect((await load(two)).report.unknownValues).toEqual([]);
    expect(status('recipient', 'ANY MOM')).toBe('new');
    expect(status('occasion', 'Hanukkah')).toBe('new');
    const three = file('three.xlsx', [product('C2', { recipient: 'Grandpa Joe', occasion: 'Bluey Day' })]);
    expect((await load(three)).report.unknownValues.map((v) => v.value)).toEqual(['Grandpa Joe', 'Bluey Day']);
  });

  it('sales_channels is split on commas; not-set values are never values', async () => {
    const two = file('two.xlsx', [product('D1', { sales_channels: 'Online Store, Point of Sale', category: 'Not Set', license_name: '-' })]);
    expect((await load(two)).report.unknownValues).toEqual([{ field: 'sales_channels', value: 'Point of Sale', products: 1 }]);
    expect(rows().filter((r) => r.field === 'category' || r.field === 'license_name').map((r) => r.value)).toEqual(['Cards', 'Disney']);
  });

  it('an acknowledgement made between two loads is kept by the next upsert', async () => {
    await load(file('two.xlsx', [product('E1', { license_name: 'Bluey' })]));
    expect(acknowledgeOdooValues(h, { field: 'license_name', value: 'Bluey' }, { at: '2026-12-01T10:00:00', by: 'developer' })).toEqual([{ field: 'license_name', value: 'Bluey' }]);
    await load(file('three.xlsx', [product('E1', { license_name: 'Bluey' }), product('E2', { license_name: 'Bluey' })]));
    expect(one()).toMatchObject({ status: 'acknowledged', ack_source: 'developer', product_count: 2 });
  });
  const one = () => all(h, "SELECT status, ack_source, product_count FROM odoo_known_values WHERE value='Bluey'")[0];

  it('more than 50 new values: the first 50 (field order, most products first) and the total', async () => {
    const many = Array.from({ length: 60 }, (_, i) => product(`M${i}`, { license_name: `License ${String(i).padStart(2, '0')}` }));
    const { report } = await load(file('two.xlsx', many));
    expect(report.unknownValues).toHaveLength(50);
    expect(report.unknownValuesTotal).toBe(60);
    expect(report.unknownValues[0]).toEqual({ field: 'license_name', value: 'License 00', products: 1 });
  });

  it('RULES_STALE: nothing recorded, a warning; the next load with good rules catches up', async () => {
    const stale: RuleIssue = { severity: 'error', code: RULES_STALE, unit: WHOLE_RULES_UNIT, path: '', message: 'vi\nRules import failed: x' };
    const staleRules = (): LoadRulesResult => {
      const r = loadAllRules();
      return { ...r, ok: false, rules: undefined, issues: [stale, ...r.issues], errors: [stale] };
    };
    const before = rows();
    const { result, report } = await load(file('two.xlsx', [product('F1', { license_name: 'Bluey' })]), staleRules);
    expect(result.reloaded).toBe(true);
    expect(report.unknownValues).toEqual([]);
    expect(report.warnings).toEqual([expect.stringMatching(/^New Odoo values were not recorded: .*RULES_STALE/)]);
    expect(rows()).toEqual(before);
    expect(getMeta(h, 'odoo_values_for')).toBe('one.xlsx|2026-11-11T10:00:00');
    const again = await load(file('two.xlsx', [product('F1', { license_name: 'Bluey' })])); // same file: not reloaded
    expect(again.result.reloaded).toBe(false);
    expect(again.report.unknownValues).toEqual([{ field: 'license_name', value: 'Bluey', products: 1 }]);
    expect(getMeta(h, 'odoo_values_for')).toBe('two.xlsx|2026-11-11T10:00:00');
  });

  it('a recorder that fails never fails the load: the products are loaded, the job gets a warning', async () => {
    exec(h, 'DROP TABLE odoo_known_values');
    const { result, report } = await load(file('two.xlsx', [product('G1'), product('G2')]));
    expect(result).toMatchObject({ reloaded: true, products: 2 });
    expect(scalar(h, 'SELECT COUNT(*) FROM odoo_products')).toBe(2);
    expect(report.warnings).toEqual([expect.stringMatching(/^New Odoo values were not recorded: .*no such table/)]);
  });

  it('a hook that throws in any step: the load still completes', async () => {
    const boom = () => { throw new Error('boom'); };
    const res = await loadOdoo(h, file('two.xlsx', [product('H1')]), { recordValues: { beforeReplace: boom, afterLoad: boom, failed: boom } });
    expect(res).toMatchObject({ reloaded: true, products: 1 });
    expect(getMeta(h, 'odoo_source')).toBe('two.xlsx');
  });

  it('a load that ended before its values were recorded (worker died) is caught up by the next call', async () => {
    const crash = createOdooValuesRecorder();
    const dying = { ...crash.hook, afterLoad: () => { throw new Error('killed'); } };
    await loadOdoo(h, file('two.xlsx', [product('K1', { license_name: 'Bluey' })]), { recordValues: dying });
    expect(status('license_name', 'Bluey')).toBeUndefined();
    const { result, report } = await load(file('two.xlsx', [product('K1', { license_name: 'Bluey' })]));
    expect(result.reloaded).toBe(false);
    expect(report.unknownValues).toEqual([{ field: 'license_name', value: 'Bluey', products: 1 }]);
  });
});
