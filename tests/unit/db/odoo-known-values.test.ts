// odoo_known_values: the one write (recordOdooValueSightings) re-sees a value without touching its status or its
// acknowledgement (a developer may acknowledge from another process meanwhile); db:migrate-python, even forced, leaves
// the table and the rule tables alone (they are not in lib/migrate/migration-tables.ts).
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { closeHandle, openDatabase, type DbHandle } from '@/lib/db/client';
import { recordOdooValueSightings } from '@/lib/db/schema/odoo-known-values';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { migrateFromPython } from '@/lib/migrate/run-migration';
import { makePythonAuditDb } from '../migrate-extra/python-audit-db';
import { realModel } from '../rules/rule-tables-test-db';
import { useTempDb } from './helpers/temp-db';

/** odoo_known_values, the 4 rule tables and meta.rules_version. */
const ownTables = (h: DbHandle) =>
  ['odoo_known_values', 'rule_product_types', 'rule_shared', 'rule_change_sets', 'rule_changes']
    .map((t) => h.sqlite.prepare(`select * from "${t}" order by rowid`).all())
    .concat([h.sqlite.prepare("select value from meta where key = 'rules_version'").all()]);
const rows = (h: DbHandle) => h.sqlite.prepare('select * from odoo_known_values order by field, value').all();
const LOAD_1 = { at: '2026-12-01T10:00:00', source: 'Products (1).xlsx 2026-11-30' };
const LOAD_2 = { at: '2026-12-02T10:00:00', source: 'Products (2).xlsx 2026-12-01' };

describe('recordOdooValueSightings', () => {
  const temp = useTempDb();

  it('a new value is stored as new with first = last seen; seeing it again moves only last seen and the count', () => {
    const h = temp.open();
    recordOdooValueSightings(h.sqlite, [{ field: 'license_name', value: 'Bluey', productCount: 12 }], LOAD_1);
    recordOdooValueSightings(h.sqlite, [{ field: 'license_name', value: 'Bluey', productCount: 14 }], LOAD_2);
    expect(rows(h)).toEqual([
      {
        field: 'license_name', value: 'Bluey', status: 'new', first_seen_at: LOAD_1.at, last_seen_at: LOAD_2.at,
        first_seen_source: LOAD_1.source, last_seen_source: LOAD_2.source, product_count: 14,
        acknowledged_at: null, acknowledged_by: null, ack_source: null, ack_note: null,
      },
    ]);
  });

  it('never changes the status or the acknowledgement of an existing row, not even as a baseline', () => {
    const h = temp.open();
    recordOdooValueSightings(h.sqlite, [{ field: 'occasion', value: 'Easter', productCount: 3 }, { field: 'occasion', value: 'Diwali', productCount: 1 }], LOAD_1);
    h.sqlite
      .prepare("update odoo_known_values set status = 'acknowledged', acknowledged_at = 'ack-time', acknowledged_by = 'dev', ack_source = 'developer' where value = 'Easter'")
      .run();
    recordOdooValueSightings(h.sqlite, [{ field: 'occasion', value: 'Easter', productCount: 5 }, { field: 'occasion', value: 'Diwali', productCount: 2 }], {
      ...LOAD_2,
      baseline: { by: 'baseline-run' },
    });
    expect(h.sqlite.prepare('select value, status, acknowledged_at, acknowledged_by, ack_source, product_count from odoo_known_values order by value').all()).toEqual([
      { value: 'Diwali', status: 'new', acknowledged_at: null, acknowledged_by: null, ack_source: null, product_count: 2 },
      { value: 'Easter', status: 'acknowledged', acknowledged_at: 'ack-time', acknowledged_by: 'dev', ack_source: 'developer', product_count: 5 },
    ]);
  });

  it('a baseline stores values never seen before as acknowledged (ack_source baseline)', () => {
    const h = temp.open();
    recordOdooValueSightings(h.sqlite, [{ field: 'category', value: 'Cards', productCount: 900 }], { ...LOAD_1, baseline: { by: 'app' } });
    expect(h.sqlite.prepare('select status, acknowledged_at, acknowledged_by, ack_source from odoo_known_values').get()).toEqual({
      status: 'acknowledged',
      acknowledged_at: LOAD_1.at,
      acknowledged_by: 'app',
      ack_source: 'baseline',
    });
  });
});

describe('db:migrate-python keeps odoo_known_values and the rule tables', () => {
  const cleanups: (() => void)[] = [];
  afterEach(() => cleanups.splice(0).forEach((c) => c()));

  it('a forced migration over app data leaves both untouched', () => {
    const py = makePythonAuditDb();
    cleanups.push(py.cleanup);
    const to = path.join(py.dir, 'app', 'pdp-audit.db');
    migrateFromPython({ from: py.file, to, httpCache: false });
    const h = openDatabase(to);
    applyRuleChangeSet(h, realModel(), { actor: 'tester', source: 'python-sync' });
    recordOdooValueSightings(h.sqlite, [{ field: 'license_name', value: 'Bluey', productCount: 3 }], LOAD_1);
    h.sqlite.prepare("insert into jobs(type, status, created_at) values ('scan', 'done', '2026-12-01T09:00:00')").run(); // app data → needs --force
    const before = ownTables(h);
    closeHandle(h);

    expect(() => migrateFromPython({ from: py.file, to, httpCache: false })).toThrow(/--force/);
    expect(migrateFromPython({ from: py.file, to, httpCache: false, force: true }).forced).toBe(true);
    const after = openDatabase(to);
    try {
      expect(ownTables(after)).toEqual(before);
    } finally {
      closeHandle(after);
    }
  });
});
