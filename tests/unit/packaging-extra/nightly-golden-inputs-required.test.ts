// The golden-data suites skip when their inputs are absent (CI, fresh clones): right for `npm test`, wrong for the
// nightly job, whose only purpose is to run them. With PDP_REQUIRE_LARGE=1 (set by .github/workflows/nightly.yml) this
// suite FAILS and lists every missing input, so a nightly run can never turn green by skipping everything.
// Inputs = what each skipping suite checks: tests/parity/{parity-full,spelling-unknown}, scan-extra/offline-scan-parity,
// fetch-extra/html-golden-parity, sources-extra/odoo-golden-parity and the PARITY_PYTHON_DB suites (excel-shape,
// listing-golden-parity, python-db-fingerprints, migrate-golden-db, packaging-extra/compare-with-python).
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const LARGE = path.resolve(import.meta.dirname, '../../fixtures/golden/large');
const LARGE_FILES = [
  'MANIFEST.json', 'product-inputs.jsonl', 'check-results.jsonl', 'odoo-parse.jsonl', 'odoo-parse-warnings.json', 'index-stats.json',
  'spelling-token-results.jsonl', 'spelling-hits.jsonl', path.join('html-samples', 'parsed.json'),
];

/** Every missing input, as a readable line (empty = all suites can run). */
function missingGoldenInputs(env: Readonly<Record<string, string | undefined>> = process.env): string[] {
  const missing = LARGE_FILES.filter((f) => !fs.existsSync(path.join(LARGE, f))).map((f) => `tests/fixtures/golden/large/${f}`);
  for (const name of ['PARITY_PYTHON_DB', 'PDP_ODOO_XLSX']) {
    const file = env[name]?.trim();
    if (!file) missing.push(`env ${name} is not set`);
    else if (!fs.existsSync(file)) missing.push(`env ${name}: ${file} does not exist`);
  }
  return missing;
}

describe.runIf(process.env.PDP_REQUIRE_LARGE === '1')('PDP_REQUIRE_LARGE=1: the golden suites have their inputs', () => {
  it('no golden input is missing (nothing may skip)', () => {
    expect(missingGoldenInputs()).toEqual([]);
  });
});

describe('missingGoldenInputs', () => {
  it('names an unset or wrong env path', () => {
    const missing = missingGoldenInputs({ PARITY_PYTHON_DB: '/nope/audit.db' });
    expect(missing).toContain('env PARITY_PYTHON_DB: /nope/audit.db does not exist');
    expect(missing).toContain('env PDP_ODOO_XLSX is not set');
  });
});
