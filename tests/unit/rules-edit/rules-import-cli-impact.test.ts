// `npm run rules:import -- --dry-run` prints the impact on the checked products, measured in the CLI process itself (no
// job, no worker): on a database with checked products, and on one without.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { closeHandle } from '@/lib/db/client';
import { useTempDb } from '../db/helpers/temp-db';
import { impactDb } from './impact-fixtures';
import { entryOf, partialFile, realFileJson } from './rules-edit-fixtures';

const IMPORT = path.join(process.cwd(), 'scripts/rules-import-cli.ts');

function dryRun(dataDir: string, fileText: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-impact-cli-'));
  const file = path.join(dir, 'rules.json');
  fs.writeFileSync(file, fileText);
  const env: NodeJS.ProcessEnv = { ...process.env, PDP_DATA_DIR: dataDir, PDP_RULES_ACTOR: 'dev-test' };
  for (const k of Object.keys(env)) if (k.startsWith('VITEST')) delete env[k];
  const res = spawnSync(process.execPath, ['--import', 'tsx', IMPORT, '--file', file, '--dry-run'], { encoding: 'utf8', env });
  fs.rmSync(dir, { recursive: true, force: true });
  return res;
}

describe('rules:import --dry-run prints the impact', () => {
  const temp = useTempDb();

  it('checked products: how many would change, by kind, with examples; nothing is written', async () => {
    const h = await impactDb(temp);
    const dataDir = path.dirname(h.file);
    closeHandle(h);
    const card = entryOf(realFileJson(), 'product-types/lovepop-card');
    (card.value.price as { prices: { non_license: number } }).prices.non_license = 14;
    const res = dryRun(dataDir, partialFile([card]));
    expect(res.status).toBe(0);
    expect(res.stdout).toMatch(/Impact on the checked products \(5 products with results, measured in \d+\.\d s\):/);
    expect(res.stdout).toMatch(/1 product would change \(price 1\)/);
    expect(res.stdout).toMatch(/PASS -> FAIL {2}odoo_msrp: 1 product \(e\.g\. tree\)/);
    expect(res.stdout).toMatch(/PASS -> MANUAL {2}price: 1 product \(e\.g\. tree\)/);
    expect(res.stdout).toMatch(/--dry-run: nothing was written/);
    expect(res.stdout).not.toMatch(/not available yet/);
  }, 120_000);

  it('no checked product: says so', () => {
    const data = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-impact-cli-data-'));
    try {
      const card = entryOf(realFileJson(), 'product-types/lovepop-card');
      card.value.group = 'floral';
      const res = dryRun(data, partialFile([card]));
      expect(res.status).toBe(0);
      expect(res.stdout).toMatch(/\(0 products with results.*\):\n\s+no product would change its results/);
    } finally {
      fs.rmSync(data, { recursive: true, force: true });
    }
  }, 120_000);
});
