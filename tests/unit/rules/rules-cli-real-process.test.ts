// The real CLIs (npm run rules:sync / rules:export) as processes, on a throw-away project folder (--root) and a temp
// data folder (PDP_DATA_DIR): the checkout is never written. rules:sync prints the database it writes, syncs, then
// says "No rule changes"; a change made in the app is refused unless --overwrite-app-changes; rules:export with the same
// --exported-at gives the same bytes and reads back as the imported model; bad usage and no Python folder → exit 2.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { readRuleFile } from '@/lib/rules/rule-file/read-rule-file';
import { COPIED_HASHES_FILE } from '@/scripts/rules-sync/copy-python-rule-files';
import { realModel } from './rule-tables-test-db';
import { editFile, useTempRulesProject } from './rules-import-temp-project';

const SYNC = 'scripts/rules-sync/sync-rules-from-python-cli.ts';
const EXPORT = 'scripts/rules-export-cli.ts';

describe('rules:sync and rules:export as real processes', () => {
  const temp = useTempRulesProject();
  const dataDirs: string[] = [];
  afterEach(() => dataDirs.splice(0).forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
  const dataDir = () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-rules-data-'));
    dataDirs.push(d);
    return d;
  };
  const run = (script: string, args: string[], data: string) =>
    spawnSync(process.execPath, ['--import', 'tsx', path.join(process.cwd(), script), ...args], {
      encoding: 'utf8',
      env: { ...process.env, PDP_DATA_DIR: data, PDP_RULES_ACTOR: 'cli-test' },
    });
  const lastLine = (text: string) => text.trim().split('\n').at(-1);
  const checkoutState = () => [COPIED_HASHES_FILE, 'rules/retail_prices.yaml', 'config/seasons.yaml'].map((f) => fs.readFileSync(f, 'utf8'));

  it('sync (database path first), sync again, export twice with one --exported-at: same bytes, the imported model', () => {
    const data = dataDir();
    const args = ['--python', temp.python(), '--root', temp.project()];
    const before = checkoutState();
    const first = run(SYNC, args, data);
    expect([first.status, first.stdout.split('\n')[0], lastLine(first.stdout)]).toEqual([0, `Database: ${path.join(data, 'pdp-audit.db')}`, 'Synced: 80 units, 80 changes (change set #1, rules version 1)']);
    expect(lastLine(run(SYNC, args, data).stdout)).toBe('No rule changes');
    expect(checkoutState()).toEqual(before);
    const outs = ['a.json', 'b.json'].map((f) => path.join(data, f));
    for (const out of outs) expect(run(EXPORT, ['--out', out, '--exported-at', '2026-12-01T10:00:00'], data).status).toBe(0);
    const [a, b] = outs.map((f) => fs.readFileSync(f, 'utf8'));
    expect(a).toBe(b);
    const file = readRuleFile(a!);
    expect([file.issues, file.rulesVersion, (JSON.parse(a!) as { exported_at: string }).exported_at, file.data]).toEqual([[], 1, '2026-12-01T10:00:00', realModel()]);
  }, 60_000);

  it('a change made in the app: exit 1 naming --overwrite-app-changes; with the flag, exit 0', () => {
    const data = dataDir();
    const py = temp.python();
    const args = ['--python', py, '--root', temp.project()];
    expect(run(SYNC, args, data).status).toBe(0);
    const db = new Database(path.join(data, 'pdp-audit.db'));
    db.prepare("insert into rule_change_sets(at, actor, source) values ('2026-12-02T00:00:00', 'Vi', 'ui')").run();
    db.close();
    editFile(path.join(py, 'config/settings.yaml'), 'old_sku_max: 5000', 'old_sku_max: 4000');
    const refused = run(SYNC, args, data);
    expect([refused.status, lastLine(refused.stderr)]).toEqual([1, expect.stringMatching(/RULES_IMPORT_OVERWRITE_REFUSED .*npm run rules:sync -- --overwrite-app-changes$/)]);
    const forced = run(SYNC, [...args, '--overwrite-app-changes'], data);
    expect([forced.status, lastLine(forced.stdout)]).toEqual([0, 'Synced: 1 units, 1 changes (change set #3, rules version 2)']);
  }, 60_000);

  it('bad usage (unknown flag, bad --exported-at) and no Python folder: exit 2, no database created', () => {
    const data = dataDir();
    expect(run(SYNC, ['--bogus'], data).status).toBe(2);
    expect(run(EXPORT, ['--exported-at', '2026-13-40T99:00:00'], data).status).toBe(2);
    expect(run(SYNC, ['--python', path.join(data, 'nowhere'), '--root', temp.project()], data).status).toBe(2);
    expect(fs.readdirSync(data)).toEqual([]);
  }, 60_000);
});
