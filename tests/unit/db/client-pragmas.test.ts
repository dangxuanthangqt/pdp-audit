import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getDataDir } from '@/lib/db/paths';
import { useTempDb } from './helpers/temp-db';

const EXPECTED_TABLES = [
  'check_results',
  'collection_children',
  'collection_products',
  'collections',
  'holidays',
  'image_checks',
  'jobs',
  'meta',
  'odoo_imports',
  'odoo_known_values',
  'odoo_products',
  'products',
  'reviews',
  'rule_catalog_notes',
  'rule_change_sets',
  'rule_changes',
  'rule_drafts',
  'rule_product_types',
  'rule_shared',
  'signoffs',
];

describe('database client', () => {
  const temp = useTempDb();

  it('turns on WAL, busy_timeout, foreign_keys and synchronous=NORMAL', () => {
    const { sqlite } = temp.open();
    expect(sqlite.pragma('journal_mode', { simple: true })).toBe('wal');
    expect(sqlite.pragma('busy_timeout', { simple: true })).toBe(5000);
    expect(sqlite.pragma('foreign_keys', { simple: true })).toBe(1);
    expect(sqlite.pragma('synchronous', { simple: true })).toBe(1);
  });

  it('creates the parent folder for the database file', () => {
    const file = path.join(temp.newDir(), 'nested', 'deeper', 'app.db');
    temp.open(file);
    expect(fs.existsSync(file)).toBe(true);
  });

  it('applies migrations: 18 tables and the planned indexes', () => {
    const { sqlite } = temp.open();
    const tables = sqlite
      .prepare("select name from sqlite_master where type='table' and name not like 'sqlite_%' and name not like '\\_\\_%' escape '\\' order by name")
      .all() as { name: string }[];
    expect(tables.map((t) => t.name)).toEqual(EXPECTED_TABLES);

    const indexes = new Set(
      (sqlite.prepare("select name from sqlite_master where type='index'").all() as { name: string }[]).map((i) => i.name),
    );
    for (const name of [
      'ix_products_sku',
      'ix_collection_products_handle',
      'ix_check_results_item_status',
      'ix_jobs_status',
      'ux_rule_product_types_slug',
      'ix_rule_changes_change_set',
      'ix_rule_changes_unit',
    ]) {
      expect(indexes.has(name)).toBe(true);
    }
  });

  it('reopening an already migrated database is a no-op', () => {
    const file = path.join(temp.newDir(), 'again.db');
    temp.open(file).sqlite.prepare("insert into meta(key, value) values ('k', 'v')").run();
    const again = temp.open(file);
    expect(again.sqlite.prepare("select value from meta where key='k'").get()).toEqual({ value: 'v' });
  });

  it('enforces the jobs.status check constraint', () => {
    const { sqlite } = temp.open();
    expect(() =>
      sqlite.prepare("insert into jobs(type, status, created_at) values ('noop', 'bogus', 'now')").run(),
    ).toThrow(/CHECK/i);
  });

  it('keys products by handle (rejects a duplicate handle)', () => {
    const { sqlite } = temp.open();
    const ins = sqlite.prepare('insert into products(handle, sku) values (?, ?)');
    ins.run('same-handle', 'A1');
    expect(() => ins.run('same-handle', 'A2')).toThrow(/UNIQUE/i);
  });

  it('allows the same SKU on two handles, and products without a SKU', () => {
    const { sqlite } = temp.open();
    const ins = sqlite.prepare('insert into products(handle, sku) values (?, ?)');
    ins.run('first', 'DUP');
    expect(() => ins.run('second', 'DUP')).not.toThrow();
    ins.run('no-sku-1', null);
    ins.run('no-sku-2', null);
    expect(sqlite.prepare('select count(*) as n from products').get()).toEqual({ n: 4 });
    const plan = sqlite.prepare("explain query plan select handle from products where sku = 'DUP'").all() as { detail: string }[];
    expect(plan.map((r) => r.detail).join(' ')).toMatch(/ix_products_sku/);
  });

  it('collection membership is keyed by (collection, handle)', () => {
    const { sqlite } = temp.open();
    const ins = sqlite.prepare('insert into collection_products(collection, handle, position) values (?, ?, ?)');
    ins.run('c1', 'h1', 1);
    ins.run('c2', 'h1', 1);
    expect(() => ins.run('c1', 'h1', 2)).toThrow(/UNIQUE/i);
  });

  it('odoo_products stores the Python type map next to the data', () => {
    const { sqlite } = temp.open();
    sqlite.prepare("insert into odoo_products(sku, data) values ('S', '{}')").run();
    expect(sqlite.prepare("select data_types as t from odoo_products where sku = 'S'").get()).toEqual({ t: '{}' });
  });
});

describe('paths', () => {
  it('uses PDP_DATA_DIR when set and <root>/data otherwise', () => {
    const prev = process.env.PDP_DATA_DIR;
    try {
      process.env.PDP_DATA_DIR = path.join('x', 'custom');
      expect(getDataDir()).toBe(path.resolve('x', 'custom'));
      delete process.env.PDP_DATA_DIR;
      expect(getDataDir()).toBe(path.join(process.cwd(), 'data'));
    } finally {
      if (prev === undefined) delete process.env.PDP_DATA_DIR;
      else process.env.PDP_DATA_DIR = prev;
    }
  });
});

describe('concurrent first start', () => {
  const temp = useTempDb();

  it('web and worker creating the same fresh database together both succeed', async () => {
    const script = path.join(process.cwd(), 'tests', 'unit', 'db', 'helpers', 'open-fresh-db.ts');
    for (let round = 0; round < 3; round++) {
      const file = path.join(temp.newDir(), 'fresh.db');
      const exits = await Promise.all(
        [0, 1, 2].map(
          () =>
            new Promise<{ code: number | null; stderr: string }>((resolve) => {
              const child = spawn(process.execPath, ['--import', 'tsx', script, file], { stdio: ['ignore', 'ignore', 'pipe'] });
              let stderr = '';
              child.stderr.on('data', (d) => (stderr += d));
              child.on('close', (code) => resolve({ code, stderr }));
            }),
        ),
      );
      expect(exits).toEqual([0, 1, 2].map(() => ({ code: 0, stderr: '' })));
    }
  }, 60_000);
});
