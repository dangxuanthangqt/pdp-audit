// The real `npm run rules:import` as a process on a temp data folder (PDP_DATA_DIR) already holding the seed: bad usage
// → exit 2 and no database made; --dry-run and a declined prompt write nothing (no backup either); a blocking file → exit
// 1 with the technical lines; --yes (or `y` on stdin) → one `import` change set with the file name, sha256, reason and
// PDP_RULES_ACTOR, and a backup. The exit code of a version conflict is pinned on its mapping.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { EXIT_CONFLICT, EXIT_REFUSED, refusalExitCode, summaryLines } from '@/lib/rules/edit/format-draft-summary';
import { RuleChangeSetRefused } from '@/lib/rules/history/apply-rule-change-set';
import { RULES_VERSION_CONFLICT } from '@/lib/rules/rule-issue';
import { entryOf, partialFile, realFileJson, realFileText } from './rules-edit-fixtures';

const IMPORT = 'scripts/rules-import-cli.ts';
const MIGRATE = 'lib/db/migrate-cli.ts';

describe('rules:import as a real process', () => {
  const dirs: string[] = [];
  afterEach(() => dirs.splice(0).forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
  const tmpDir = () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-rules-import-'));
    dirs.push(d);
    return d;
  };
  const run = (script: string, args: string[], data: string, input?: string) => {
    const env: NodeJS.ProcessEnv = { ...process.env, PDP_DATA_DIR: data, PDP_RULES_ACTOR: 'dev-test' };
    for (const k of Object.keys(env)) if (k.startsWith('VITEST')) delete env[k];
    return spawnSync(process.execPath, ['--import', 'tsx', path.join(process.cwd(), script), ...args], { encoding: 'utf8', env, input });
  };
  /** A data folder with the seeded database. */
  const seeded = () => {
    const data = tmpDir();
    expect(run(MIGRATE, [], data).status).toBe(0);
    return data;
  };
  const file = (name: string, content: string) => {
    const f = path.join(tmpDir(), name);
    fs.writeFileSync(f, content);
    return f;
  };
  const card = (group: string) => {
    const c = entryOf(realFileJson(), 'product-types/lovepop-card');
    c.value.group = group;
    return c;
  };
  const read = <T>(data: string, sql: string): T[] => {
    const db = new Database(path.join(data, 'pdp-audit.db'), { readonly: true });
    try {
      return db.prepare(sql).all() as T[];
    } finally {
      db.close();
    }
  };
  const SETS = 'select id, actor, source, reason, source_ref from rule_change_sets order by id';
  const backups = (data: string) => (fs.existsSync(path.join(data, 'backups')) ? fs.readdirSync(path.join(data, 'backups')).filter((f) => f.startsWith('before-rules-change-')) : []);

  it('bad usage: exit 2, no database is made', () => {
    const data = tmpDir();
    const rules = file('r.json', realFileText());
    for (const args of [[], ['--bogus'], ['--file', rules], ['--file', rules, '--reason', ' '], ['--file', rules, '--reason', 'x'.repeat(501)], ['--file', path.join(tmpDir(), 'none.json'), '--reason', 'x']]) {
      expect(run(IMPORT, args, data).status, args.join(' ')).toBe(2);
    }
    expect(fs.readdirSync(data)).toEqual([]);
  }, 60_000);

  it('--dry-run: prints the difference, exit 0, nothing written, no backup, no reason needed', () => {
    const data = seeded();
    const rules = file('floral.json', partialFile([card('floral')]));
    const res = run(IMPORT, ['--file', rules, '--dry-run'], data);
    expect(res.status).toBe(0);
    expect(res.stdout).toMatch(/1 unit would change: 0 added, 1 changed, 0 removed\n\s+changed\s+product-types\/lovepop-card \(1 change\)/);
    expect(res.stdout).toMatch(/--dry-run: nothing was written/);
    expect(read(data, SETS)).toHaveLength(1);
    expect(backups(data)).toEqual([]);
  }, 60_000);

  it('a file holding the current rules: nothing to import, exit 0; a blocking file: exit 1 with the technical lines, nothing written', () => {
    const data = seeded();
    const same = run(IMPORT, ['--file', file('now.json', realFileText()), '--reason', 'x', '--yes'], data);
    expect([same.status, same.stdout]).toEqual([0, expect.stringMatching(/nothing to import/)]);
    const pack = entryOf(realFileJson(), 'product-types/bouquet-pack');
    pack.value.name = { pattern_set: 'no-such-set' };
    const bad = run(IMPORT, ['--file', file('bad.json', partialFile([pack])), '--reason', 'x', '--yes'], data);
    expect(bad.status).toBe(1);
    expect(bad.stdout).toMatch(/error: product-types\/bouquet-pack › name\.pattern_set: no pattern set "no-such-set"/);
    expect(run(IMPORT, ['--file', file('bad.json', '{nope'), '--reason', 'x', '--yes'], data).status).toBe(1);
    expect(read(data, SETS)).toHaveLength(1);
    expect(backups(data)).toEqual([]);
  }, 60_000);

  it('--yes: one import change set (file name, sha256, reason, actor) and a backup of the database before it', () => {
    const data = seeded();
    const text = partialFile([card('floral')]);
    const res = run(IMPORT, ['--file', file('giá mới.json', text), '--reason', 'Vi gửi file mới', '--yes'], data);
    expect([res.status, res.stderr.split('\n')[0]]).toEqual([0, `Database: ${path.join(data, 'pdp-audit.db')}`]);
    expect(res.stdout).toMatch(/Imported: change set 2, rules version 2\.\nBackup before the change: .*before-rules-change-\d{8}-\d{6}\.db/);
    const sha = createHash('sha256').update(text).digest('hex');
    expect(read(data, SETS).slice(1)).toEqual([{ id: 2, actor: 'dev-test', source: 'import', reason: 'Vi gửi file mới', source_ref: `file:giá mới.json;sha256:${sha}` }]);
    expect(read(data, "select grp from rule_product_types where slug = 'lovepop-card'")).toEqual([{ grp: 'floral' }]);
    expect(backups(data)).toHaveLength(1);
  }, 60_000);

  it('without --yes it asks: `n` (or no answer) writes nothing and exits 1, `y` applies', () => {
    const data = seeded();
    const rules = file('floral.json', partialFile([card('floral')]));
    const no = run(IMPORT, ['--file', rules, '--reason', 'x'], data, 'n\n');
    expect([no.status, no.stderr]).toEqual([1, expect.stringContaining('Declined: nothing was written.')]);
    expect(run(IMPORT, ['--file', rules, '--reason', 'x'], data, '').status).toBe(1);
    expect(read(data, SETS)).toHaveLength(1);
    expect(backups(data)).toEqual([]);
    const yes = run(IMPORT, ['--file', rules, '--reason', 'x'], data, 'y\n');
    expect(yes.status).toBe(0);
    expect(read(data, SETS)).toHaveLength(2);
  }, 60_000);
});

describe('rules:import output and exit codes', () => {
  it('a conflict of versions is exit 3, any other refusal 1', () => {
    const conflict = new RuleChangeSetRefused([{ severity: 'error', code: RULES_VERSION_CONFLICT, unit: 'rules', path: '', message: 'moved' }]);
    expect(refusalExitCode(conflict)).toBe(EXIT_CONFLICT);
    expect(refusalExitCode(new Error('other'))).toBe(EXIT_REFUSED);
  });

  it('long differences are cut after 40 units', () => {
    const diff = Array.from({ length: 45 }, (_, i) => ({ unit: `product-types/p${i}`, kind: 'product-type' as const, change: 'added' as const, leaves: [{ path: '', old: undefined, new: {} }] }));
    const lines = summaryLines({ draftId: null, canApply: true, nothingChanged: false, blocking: [], warnings: [], diff, rulesVersion: 1 });
    expect(lines[0]).toBe('45 units would change: 45 added, 0 changed, 0 removed');
    expect(lines).toHaveLength(1 + 40 + 1);
    expect(lines.at(-1)).toBe('  ... and 5 more');
  });
});
