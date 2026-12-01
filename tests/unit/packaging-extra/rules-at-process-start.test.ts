// Where the Python copies are imported into the database (phase 06, review W3), as real processes on temp data folders:
// `npm run db:migrate` imports them (setup.bat runs it after every update) and says so, three at once still make one
// change set; `db:backup` never writes rules; scripts/start.ts never reaches lib/rules (it runs from any cwd; the web
// app and the worker import). The CLI refuses a checking command with exit 2 and the rule lines: a stored product type
// that does not parse names its unit and field, empty tables with copies that do not import say RULES_EMPTY.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { ANNOTATIONS_FILE, PYTHON_COPY_FILES } from '@/lib/rules/import/read-python-copies';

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
 * A project folder of its own: copies of the 9 Python copies and the annotations (written to by the test), the code
 * linked in read-only. The links are removed first and nothing walks or chmods through them (fs.rmSync deletes a link,
 * never what it points to), so the checkout and its dependencies are never touched.
 */
function projectWithOwnCopies(): string {
  const root = dataDir();
  for (const rel of [...PYTHON_COPY_FILES, ANNOTATIONS_FILE]) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.copyFileSync(path.join(CHECKOUT, rel), path.join(root, rel));
  }
  const NM = ['node', 'modules'].join('_');
  for (const entry of ['lib', 'scripts', 'worker', 'components', 'tsconfig.json', 'package.json', NM, 'rules/catalog']) {
    const link = path.join(root, entry);
    fs.symlinkSync(path.join(CHECKOUT, entry), link);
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
  it('db:migrate imports the Python copies once, then says they are up to date', () => {
    const data = dataDir();
    const first = run('lib/db/migrate-cli.ts', [], data);
    expect([first.status, first.stdout.trim().split('\n').at(-1)]).toEqual([0, 'Rules: imported from the Python copies (80 change(s), rules version 1).']);
    expect(run('lib/db/migrate-cli.ts', [], data).stdout.trim().split('\n').at(-1)).toBe('Rules: up to date with the Python copies.');
    expect(query(data, "select count(*) from rule_product_types union all select count(*) from rule_change_sets where source = 'python-sync'")).toEqual([[72], [1]]);
  }, 60_000);

  it('three processes start at once on a fresh database: one python-sync change set between them', async () => {
    const data = dataDir();
    const start = () => new Promise<number | null>((resolve) => {
      spawn(process.execPath, ['--import', 'tsx', 'lib/db/migrate-cli.ts'], { cwd: CHECKOUT, env: childEnv(data), stdio: 'ignore' }).on('exit', resolve);
    });
    expect(await Promise.all([start(), start(), start()])).toEqual([0, 0, 0]);
    expect(query(data, "select count(*) from rule_product_types union all select count(*) from rule_change_sets where source = 'python-sync'")).toEqual([[72], [1]]);
  }, 60_000);

  it('db:backup never writes rules; scripts/start.ts never loads lib/rules', () => {
    const data = dataDir();
    expect(run('scripts/backup.ts', [], data).status).toBe(0);
    expect(query(data, 'select count(*) from rule_change_sets union all select count(*) from rule_shared')).toEqual([[0], [0]]);
    const graph = startImportGraph();
    expect(graph).toContain('lib/db/client.ts');
    expect(graph.filter((f) => f.startsWith('lib/rules/'))).toEqual([]);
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

  it('cli check: empty rule tables and copies that do not import → exit 2 with RULES_EMPTY', () => {
    const data = dataDir();
    const root = projectWithOwnCopies();
    const seasons = path.join(root, 'config/seasons.yaml');
    fs.writeFileSync(seasons, fs.readFileSync(seasons, 'utf8').replace('occasions:', 'occasions: ['));
    const res = run('scripts/cli.ts', ['check', '-c', 'christmas-cards'], data, root);
    expect(res.status).toBe(2);
    expect(res.stdout).toContain('  rules: Chưa có quy tắc trong cơ sở dữ liệu.');
    expect(res.stdout).toMatch(/\n {2}Rules import failed: PYTHON_COPY_INVALID config\/seasons\.yaml: /);
    expect(query(data, 'select count(*) from rule_shared')).toEqual([[0]]);
  }, 60_000);
});
