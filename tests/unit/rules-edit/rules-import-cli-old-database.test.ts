// `npm run rules:import --dry-run` on a database older than this build, as a real process: it creates no draft and no
// rules-change backup, but opening the database migrates it (a `pre-migrate-*` backup first) and fills empty rules from the
// seed; each of those says so on stdout, so a dry run never changes the database without telling.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { closeHandle, openDatabase } from '@/lib/db/client';
import { runMigrations } from '@/lib/db/migrate';
import { migrationsUpTo } from '../db/helpers/rules-migration-fixtures';
import { realFileText } from './rules-edit-fixtures';

describe('rules:import --dry-run on an old database', () => {
  const dirs: string[] = [];
  afterEach(() => dirs.splice(0).forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
  const tmpDir = () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-rules-import-old-'));
    dirs.push(d);
    return d;
  };
  const dry = (data: string, rules: string) => {
    const env: NodeJS.ProcessEnv = { ...process.env, PDP_DATA_DIR: data, PDP_RULES_ACTOR: 'dev-test' };
    for (const k of Object.keys(env)) if (k.startsWith('VITEST')) delete env[k];
    const script = path.join(process.cwd(), 'scripts/rules-import-cli.ts');
    return spawnSync(process.execPath, ['--import', 'tsx', script, '--file', rules, '--dry-run'], { encoding: 'utf8', env });
  };
  const count = (file: string, table: string) => {
    const db = new Database(file, { readonly: true });
    try {
      return (db.prepare(`select count(*) as n from ${table}`).get() as { n: number }).n;
    } finally {
      db.close();
    }
  };

  it('says it migrated the database and filled the empty rules; still no draft and no rules-change backup', () => {
    const data = tmpDir();
    const file = path.join(data, 'pdp-audit.db');
    const old = openDatabase(file, { migrate: false });
    runMigrations(old, migrationsUpTo(tmpDir(), 1)); // what the build before 0002 left
    closeHandle(old);
    const rules = path.join(tmpDir(), 'now.json');
    fs.writeFileSync(rules, realFileText());

    const res = dry(data, rules);
    expect(res.status).toBe(0);
    expect(res.stdout).toMatch(/^Database migrated to 0002 \(was 0001\)$/m);
    expect(res.stdout).toMatch(/^\[rules\] empty rules filled from rules\/rules-seed\.json/m);
    expect(res.stdout).toMatch(/nothing to import/);
    expect(count(file, 'rule_drafts')).toBe(0);
    const backups = fs.readdirSync(path.join(data, 'backups'));
    expect(backups).toEqual([expect.stringMatching(/^pre-migrate-/)]);

    const again = dry(data, rules); // already current: no line about the database
    expect(again.status).toBe(0);
    expect(again.stdout).not.toMatch(/Database migrated|\[rules\]/);
  }, 90_000);
});
