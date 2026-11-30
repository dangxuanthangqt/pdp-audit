import { defineConfig } from 'vitest/config';
import { sharedOptions } from './vitest.config.ts';

// Suites that must be green for `npm test` and CI. A phase appends its glob here only once the suite passes; the
// ported Python tests (tests/unit/{price,naming,description,fetch,sources,scan,season,web,image-check}) stay out
// until the phase that owns their module turns them green (see tests/port-map.json).
export const requiredSuites = [
  'tests/unit/db/**/*.test.ts', // phase 01
  'tests/unit/worker/**/*.test.ts', // phase 01
  'tests/unit/py-compat/**/*.test.ts', // phase 02 (+ py-repr, moved here in phase 04)
  'tests/unit/rules/**/*.test.ts', // phase 02
  'tests/unit/domain/**/*.test.ts', // phase 02 (model, check items, read-model contract)
  'tests/unit/ui/**/*.test.ts', // phase 07
  'tests/unit/pages/**/*.test.ts', // phase 08
  // phase 03: tests/unit/fetch/storefront-polite-client.test.ts joins once lib/scan/members.ts exists (its 13th test, phase 05)
  'tests/unit/fetch/parse-description-and-pdp.test.ts', // phase 03 (ported)
  'tests/unit/sources/odoo-export-and-license.test.ts', // phase 03 (ported)
  'tests/unit/fetch-extra/**/*.test.ts', // phase 03 (client policy, cache, storefront, HTML samples vs Python)
  'tests/unit/sources-extra/**/*.test.ts', // phase 03 (Odoo loader, validation, real export vs Python)
  'tests/unit/price/**/*.test.ts', // phase 04 (ported test_price.py)
  'tests/unit/naming/**/*.test.ts', // phase 04 (ported test_naming.py)
  'tests/unit/description/**/*.test.ts', // phase 04 (ported test_description.py)
  'tests/unit/checks-extra/**/*.test.ts', // phase 04 (reader, save-results, context/runner/matching, Python repr)
  'tests/parity/**/*.test.ts', // phase 04 (committed sample always; the full golden set only where large/ exists)
];

export default defineConfig({
  ...sharedOptions,
  test: { ...sharedOptions.test, include: requiredSuites },
});
