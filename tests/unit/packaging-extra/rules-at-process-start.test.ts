// Where an empty database gets its rules (rules/rules-seed.json, since the cutover), as real processes on temp data
// folders: `npm run db:migrate` seeds it (setup.bat runs it after every update) and says so, then keeps the rules as
// stored; three at once still make one change set; `db:backup` never writes rules; scripts/start.ts never loads
// lib/rules itself (it runs from any cwd): it runs `db:migrate --require-rules` as a child, which seeds first and fails
// when the database ends up without rules, so nothing starts on one. The CLI refuses a checking command with exit 2 and
// the rule lines: a stored product type that does not parse names its unit and field, empty tables with a seed that
// does not read say RULES_EMPTY.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { RULES_SEED_FILE } from '@/lib/rules/import/rules-seed';

const CHECKOUT = process.cwd();
const dirs: string[] = [];
const links: string[] = [];
// Links first, and never anything that follows them (fs.rmSync removes a link, not what it points at).
afterEach(() => {
  links.splice(0).forEach((l) => fs.unlinkSync(l));
  dirs.splice(0).forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
});
const dataDir = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-rules-start-'));
  dirs.push(d);
  return d;
};

/**
 * A project folder of its own: a copy of the seed (written to by the test), the code
 * linked in read-only. The links are removed first and nothing walks or chmods through them (fs.rmSync deletes a link,
 * never what it points to), so the checkout and its dependencies are never touched.
 */
function projectWithOwnSeed(): string {
  const root = dataDir();
  for (const rel of [RULES_SEED_FILE]) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.copyFileSync(path.join(CHECKOUT, rel), path.join(root, rel));
  }
  const NM = ['node', 'modules'].join('_');
  for (const entry of ['lib', 'scripts', 'worker', 'components', 'tsconfig.json', 'package.json', NM, 'rules/catalog']) {
    const link = path.join(root, entry);
    const target = path.join(CHECKOUT, entry);
    // Windows refuses symlinks without admin / Developer Mode: a directory gets a junction (no privilege needed, and
    // unlinkSync removes it without touching the target), a lone file is copied. Elsewhere `junction` is ignored.
    if (fs.statSync(target).isDirectory()) fs.symlinkSync(target, link, 'junction');
    else if (process.platform === 'win32') fs.copyFileSync(target, link);
    else fs.symlinkSync(target, link);
    links.push(link);
  }
  return root;
}

/** A child of this test must not believe it runs under Vitest (it would refuse the app's rule source). */
function childEnv(data: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, PDP_DATA_DIR: data };
  for (const k of Object.keys(env)) if (k.startsWith('VITEST')) delete env[k];
  return env;
}
const run = (script: string, args: string[], data: string, cwd = CHECKOUT) =>
  spawnSync(process.execPath, ['--import', 'tsx', script, ...args], { cwd, encoding: 'utf8', env: childEnv(data), timeout: 60_000 });
const query = (data: string, sql: string): unknown[] => {
  const db = new Database(path.join(data, 'pdp-audit.db'));
  try {
    return db.prepare(sql).raw().all();
  } finally {
    db.close();
  }
};

/** Every module scripts/start.ts can load (relative and `@/` imports, static and dynamic), project-relative. */
function startImportGraph(): string[] {
  const seen = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = fs.readFileSync(path.join(CHECKOUT, file), 'utf8');
    for (const [, spec] of text.matchAll(/(?:from |import\()'((?:\.|@\/)[^']+)'/g)) {
      const base = spec!.startsWith('@/') ? spec!.slice(2) : path.posix.join(path.posix.dirname(file), spec!);
      const hit = [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((f) => fs.existsSync(path.join(CHECKOUT, f)));
      if (hit) visit(hit);
    }
  };
  visit('scripts/start.ts');
  return [...seen];
}

describe('rules at process start', () => {
  it('db:migrate seeds the empty database once, then keeps the rules as stored', () => {
    const data = dataDir();
    const first = run('lib/db/migrate-cli.ts', [], data);
    expect([first.status, first.stdout.trim().split('\n').at(-1)]).toEqual([0, 'Rules: empty database filled from rules/rules-seed.json (80 change(s), rules version 1).']);
    expect(run('lib/db/migrate-cli.ts', [], data).stdout.trim().split('\n').at(-1)).toBe('Rules: kept as stored in the database.');
    expect(query(data, "select count(*) from rule_product_types union all select count(*) from rule_change_sets where source = 'seed'")).toEqual([[72], [1]]);
  }, 60_000);

  it('three processes start at once on a fresh database: one seed change set between them', async () => {
    const data = dataDir();
    const start = () => new Promise<number | null>((resolve) => {
      spawn(process.execPath, ['--import', 'tsx', 'lib/db/migrate-cli.ts'], { cwd: CHECKOUT, env: childEnv(data), stdio: 'ignore' }).on('exit', resolve);
    });
    expect(await Promise.all([start(), start(), start()])).toEqual([0, 0, 0]);
    expect(query(data, "select count(*) from rule_product_types union all select count(*) from rule_change_sets where source = 'seed'")).toEqual([[72], [1]]);
  }, 60_000);

  it('db:backup never writes rules; scripts/start.ts never loads lib/rules', () => {
    const data = dataDir();
    expect(run('scripts/backup.ts', [], data).status).toBe(0);
    expect(query(data, 'select count(*) from rule_change_sets union all select count(*) from rule_shared')).toEqual([[0], [0]]);
    const graph = startImportGraph();
    expect(graph).toContain('lib/db/paths.ts'); // the walk reaches the lib it does import
    expect(graph.filter((f) => f.startsWith('lib/rules/'))).toEqual([]);
  }, 60_000);

  it('db:migrate --require-rules (what scripts/start.ts runs) seeds a fresh database and exits 0', () => {
    const fresh = run('lib/db/migrate-cli.ts', ['--require-rules'], dataDir());
    expect([fresh.status, fresh.stdout.trim().split('\n').at(-1)]).toEqual([0, 'Rules: empty database filled from rules/rules-seed.json (80 change(s), rules version 1).']);
  }, 60_000);

  it('db:migrate --require-rules exits 1 when the seed cannot fill the rules, where plain db:migrate still exits 0', () => {
    const root = projectWithOwnSeed();
    fs.writeFileSync(path.join(root, RULES_SEED_FILE), '{"format": "pdp-audit-rules", "format_version": 1,');
    const broken = dataDir();
    const required = run('lib/db/migrate-cli.ts', ['--require-rules'], broken, root);
    expect(required.status).toBe(1);
    expect(required.stderr).toContain('Rules: not brought up to date (failed)');
    expect(query(broken, 'select count(*) from rule_shared')).toEqual([[0]]);
    expect(run('lib/db/migrate-cli.ts', [], dataDir(), root).status).toBe(0); // setup.bat keeps its behaviour
  }, 60_000);

  it('cli check: a stored product type that does not parse → exit 2 naming the unit and the field', () => {
    const data = dataDir();
    expect(run('lib/db/migrate-cli.ts', [], data).status).toBe(0);
    const db = new Database(path.join(data, 'pdp-audit.db'));
    db.prepare("update rule_product_types set price_json = '{' where slug = 'lovepop-card'").run();
    db.close();
    const res = run('scripts/cli.ts', ['check', '-c', 'christmas-cards'], data);
    expect(res.status).toBe(2);
    expect(res.stdout).toContain('RULE FILES HAVE ERRORS (fix them first):\n  product-types/lovepop-card › price: ');
  }, 60_000);

  it('cli check: empty rule tables and a seed that does not read → exit 2 with RULES_EMPTY', () => {
    const data = dataDir();
    const root = projectWithOwnSeed();
    fs.writeFileSync(path.join(root, RULES_SEED_FILE), '{"format": "pdp-audit-rules", "format_version": 1,');
    const res = run('scripts/cli.ts', ['check', '-c', 'christmas-cards'], data, root);
    expect(res.status).toBe(2);
    expect(res.stdout).toContain('  rules: Chưa có quy tắc trong cơ sở dữ liệu.');
    expect(res.stdout).toMatch(/\n {2}Rules seed failed: RULE_FILE_INVALID rules: not JSON/);
    expect(query(data, 'select count(*) from rule_shared')).toEqual([[0]]);
  }, 60_000);
});
