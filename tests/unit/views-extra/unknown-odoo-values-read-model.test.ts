// What the Rules history block and the dashboard banner show of new Odoo values (plan 261201-1055 phase 07): rows still
// `new` that the CURRENT rules do not name, merged with the configurations without a product type; acknowledged rows
// leave the list; `npm run odoo:ack-values` acknowledges one value or all (one UPDATE, ack_source developer).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeHandle, openDatabase, type DbHandle } from '@/lib/db/client';
import { recordOdooValueSightings } from '@/lib/db/schema/odoo-known-values';
import { acknowledgeOdooValues } from '@/lib/odoo-values/acknowledge-odoo-values';
import { loadAllRules } from '@/lib/rules/load-all-rules';
import { loadOdoo } from '@/lib/scan/odoo-load';
import { unknownOdooValues } from '@/lib/views/unknown-odoo-values-read-model';
import { FakeOdoo } from '../../helpers/builders';
import { openMemoryDb } from '../../helpers/memory-db';

const units = () => loadAllRules().model.units;
const sight = (h: DbHandle, rows: [string, string, number][], baseline = false, source = 'x.xlsx|2026-11-11T10:00:00') =>
  recordOdooValueSightings(h.sqlite, rows.map(([field, value, productCount]) => ({ field, value, productCount })), {
    at: '2026-12-01T10:00:00', source, ...(baseline ? { baseline: { by: 'baseline' } } : {}),
  });

describe('unknownOdooValues', () => {
  let h: DbHandle;
  beforeEach(() => void (h = openMemoryDb()));

  it('new rows the current rules do not name, field order then most products; acknowledged rows are gone', () => {
    sight(h, [['license_name', 'Disney', 9]], true);
    sight(h, [['license_name', 'Bluey', 3], ['license_name', 'Paw Patrol', 7], ['recipient', 'any MOM', 2], ['occasion', 'Christmas', 4], ['occasion', 'Bluey Day', 1]]);
    const r = unknownOdooValues(h, units());
    expect(r.values.map((v) => [v.field, v.value, v.products, v.isNew, v.withoutProfile])).toEqual([
      ['occasion', 'Bluey Day', 1, true, false],
      ['license_name', 'Paw Patrol', 7, true, false],
      ['license_name', 'Bluey', 3, true, false],
    ]);
    expect(r).toMatchObject({ total: 3, byField: { occasion: 1, license_name: 2 }, currentSource: null, namedByRules: 2 }); // any MOM, Christmas
    expect(r.values[0]).toMatchObject({ firstSeenAt: '2026-12-01T10:00:00', firstSeenSource: 'x.xlsx|2026-11-11T10:00:00', lastSeenSource: 'x.xlsx|2026-11-11T10:00:00', current: false });
    acknowledgeOdooValues(h, { field: 'license_name', value: 'Bluey' }, { at: '2026-12-01T11:00:00', by: 'developer' });
    expect(unknownOdooValues(h, units(), { limit: 1 })).toMatchObject({ total: 2, values: [{ value: 'Bluey Day' }] });
  });

  it('merges CONFIGURATION_WITHOUT_PROFILE: a configuration of the loaded products with no product type, new or not', async () => {
    const p = (sku: string, product_configuration: string) => [sku, { sku, product_configuration }] as const;
    await loadOdoo(h, new FakeOdoo(Object.fromEntries([p('A', 'Lovepop Card'), p('B', 'Mystery Box'), p('C', 'Mystery Box'), p('D', 'Gift Wrap')])));
    sight(h, [['product_configuration', 'Gift Wrap', 1]], true); // acknowledged, still without a product type
    sight(h, [['product_configuration', 'Mystery Box', 2], ['product_configuration', 'Lovepop Card', 1]]);
    const loaded = 'export.xlsx|2026-11-11T10:00:00';
    sight(h, [['license_name', 'Bluey', 4]], false, loaded);
    sight(h, [['license_name', 'Old Licence', 3]], false, 'older.xlsx|2026-10-01T10:00:00'); // only an older load had it
    const r = unknownOdooValues(h, units());
    expect(r.currentSource).toBe(loaded);
    expect(r.values.map((v) => [v.value, v.products, v.isNew, v.withoutProfile, v.lastSeenSource, v.current])).toEqual([
      ['Mystery Box', 2, true, true, loaded, true],
      ['Gift Wrap', 1, false, true, loaded, true],
      ['Bluey', 4, true, false, loaded, true],
      ['Old Licence', 3, true, false, 'older.xlsx|2026-10-01T10:00:00', false],
    ]);
  });
});

describe('npm run odoo:ack-values (real process)', () => {
  const dirs: string[] = [];
  afterEach(() => dirs.splice(0).forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
  const env = (data: string) => {
    const e: NodeJS.ProcessEnv = { ...process.env, PDP_DATA_DIR: data };
    for (const k of Object.keys(e)) if (k.startsWith('VITEST')) delete e[k];
    return e;
  };
  const run = (data: string, ...args: string[]) =>
    spawnSync(process.execPath, ['--import', 'tsx', 'scripts/ack-odoo-values-cli.ts', ...args], { encoding: 'utf8', env: env(data), timeout: 60_000 });

  it('one value with a note, then every new one; bad usage exits 2', () => {
    const data = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-ack-'));
    dirs.push(data);
    const h = openDatabase(path.join(data, 'pdp-audit.db'));
    sight(h, [['license_name', 'Bluey', 3], ['category', 'Plushpop', 2], ['recipient', 'Grandpa', 1]]);
    closeHandle(h);
    const one = run(data, '--field', 'license_name', '--value', 'Bluey', '--note', 'new licence,\n\tpriced like Disney\u0007');
    expect([one.status, one.stdout.trim()]).toEqual([0, 'Acknowledged 1 new Odoo value(s).\n  license_name = "Bluey"']);
    expect(run(data, '--field', 'license_name', '--value', 'Bluey').stdout.trim()).toBe('license_name = "Bluey" was already acknowledged.');
    expect(run(data, '--field', 'license_name', '--value', 'Nope').stdout.trim()).toBe('No Odoo load has seen license_name = "Nope": nothing to acknowledge.');
    const rest = run(data, '--all-new', '--note', 'x'.repeat(300));
    expect([rest.status, rest.stdout.trim()]).toEqual([0, 'Acknowledged 2 new Odoo value(s).\n  recipient = "Grandpa"\n  category = "Plushpop"']);
    for (const bad of [[], ['--field', 'colour', '--value', 'x'], ['--all-new', '--field', 'category'], ['--value', 'x']]) expect(run(data, ...bad).status).toBe(2);
    const db = new Database(path.join(data, 'pdp-audit.db'), { readonly: true });
    try {
      expect(db.prepare('SELECT value, status, ack_source, acknowledged_by, ack_note FROM odoo_known_values ORDER BY value').all()).toEqual([
        { value: 'Bluey', status: 'acknowledged', ack_source: 'developer', acknowledged_by: 'developer', ack_note: 'new licence, priced like Disney' },
        { value: 'Grandpa', status: 'acknowledged', ack_source: 'developer', acknowledged_by: 'developer', ack_note: 'x'.repeat(200) },
        { value: 'Plushpop', status: 'acknowledged', ack_source: 'developer', acknowledged_by: 'developer', ack_note: 'x'.repeat(200) },
      ]);
    } finally {
      db.close();
    }
  }, 60_000);
});
