import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { closeHandle, openDatabase } from '@/lib/db/client';
import { runMigrations } from '@/lib/db/migrate';
import { getMigrationsDir } from '@/lib/db/paths';
import { useTempDb } from './helpers/temp-db';

/** Copy of the real migrations plus a made-up 0001 that adds a column to `meta`. */
function migrationsWithExtra(root: string): string {
  const dir = path.join(root, 'migrations');
  fs.cpSync(getMigrationsDir(), dir, { recursive: true });
  fs.writeFileSync(path.join(dir, '0001_extra.sql'), 'ALTER TABLE `meta` ADD `note` text;\n');
  const journalFile = path.join(dir, 'meta', '_journal.json');
  const journal = JSON.parse(fs.readFileSync(journalFile, 'utf8'));
  journal.entries.push({ idx: 1, version: '6', when: Date.now() + 1000, tag: '0001_extra', breakpoints: true });
  fs.writeFileSync(journalFile, JSON.stringify(journal));
  return dir;
}

describe('backup before migrate', () => {
  const temp = useTempDb();

  it('copies a non-empty database before applying a pending migration', () => {
    const root = temp.newDir();
    const file = path.join(root, 'app.db');
    const handle = temp.open(file);
    handle.sqlite.prepare("insert into meta(key, value) values ('keep', 'me')").run();
    expect(fs.existsSync(path.join(root, 'backups'))).toBe(false); // fresh DB: nothing to protect

    runMigrations(handle, migrationsWithExtra(root));

    const backups = fs.readdirSync(path.join(root, 'backups'));
    expect(backups).toHaveLength(1);
    expect(backups[0]).toMatch(/^pre-migrate-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d+\.db$/);
    const copy = new Database(path.join(root, 'backups', backups[0]!), { readonly: true });
    try {
      expect(copy.prepare("select value from meta where key = 'keep'").get()).toEqual({ value: 'me' });
      expect(copy.prepare("select count(*) as n from pragma_table_info('meta') where name = 'note'").get()).toEqual({ n: 0 }); // pre-migration state
    } finally {
      copy.close();
    }
    expect(handle.sqlite.prepare("select count(*) as n from pragma_table_info('meta') where name = 'note'").get()).toEqual({ n: 1 });
  });

  it('does not back up a brand-new or an up-to-date database', () => {
    const root = temp.newDir();
    const file = path.join(root, 'app.db');
    closeHandle(openDatabase(file)); // creates and migrates
    closeHandle(openDatabase(file)); // already up to date
    expect(fs.existsSync(path.join(root, 'backups'))).toBe(false);
  });
});
