// The real `npm run rules:export` as a process, on a temp data folder (PDP_DATA_DIR): `db:migrate` seeds the empty
// database from rules/rules-seed.json, then the export with the seed's header gives back the seed byte for byte (the
// round trip seed → database → export), two exports with one --exported-at give the same bytes, and bad usage → exit 2
// with no database created. The checkout is never written.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { RULES_SEED_FILE } from '@/lib/rules/import/rules-seed';

const EXPORT = 'scripts/rules-export-cli.ts';
const MIGRATE = 'lib/db/migrate-cli.ts';
/** The header of the committed seed (exported at the cutover). */
const SEED_EXPORTED_AT = '2026-12-02T00:00:00';

describe('rules:export as a real process', () => {
  const dataDirs: string[] = [];
  afterEach(() => dataDirs.splice(0).forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
  const dataDir = () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-rules-data-'));
    dataDirs.push(d);
    return d;
  };
  const run = (script: string, args: string[], data: string) => {
    const env: NodeJS.ProcessEnv = { ...process.env, PDP_DATA_DIR: data };
    for (const k of Object.keys(env)) if (k.startsWith('VITEST')) delete env[k];
    return spawnSync(process.execPath, ['--import', 'tsx', path.join(process.cwd(), script), ...args], { encoding: 'utf8', env });
  };

  it('a seeded database exports back to the seed, byte for byte; two exports with one --exported-at are identical', () => {
    const data = dataDir();
    const seed = fs.readFileSync(RULES_SEED_FILE, 'utf8');
    expect(run(MIGRATE, [], data).status).toBe(0);
    const outs = ['a.json', 'b.json'].map((f) => path.join(data, f));
    for (const out of outs) {
      const res = run(EXPORT, ['--out', out, '--exported-at', SEED_EXPORTED_AT], data);
      expect([res.status, res.stderr.split('\n')[0]]).toEqual([0, `Database: ${path.join(data, 'pdp-audit.db')}`]);
    }
    const [a, b] = outs.map((f) => fs.readFileSync(f, 'utf8'));
    expect(a).toBe(b);
    expect(a).toBe(seed);
    expect(fs.readFileSync(RULES_SEED_FILE, 'utf8')).toBe(seed);
  }, 60_000);

  it('bad usage (unknown flag, bad --exported-at): exit 2, no database created', () => {
    const data = dataDir();
    expect(run(EXPORT, ['--bogus'], data).status).toBe(2);
    expect(run(EXPORT, ['--exported-at', '2026-13-40T99:00:00'], data).status).toBe(2);
    expect(fs.readdirSync(data)).toEqual([]);
  }, 60_000);
});
