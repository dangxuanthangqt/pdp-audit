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
  'tests/unit/pages/**/*.test.ts', // phase 08 (page, feature component and loader tests)
  'tests/unit/fetch/storefront-polite-client.test.ts', // phase 03 (ported; 13th test needed lib/scan/members.ts, phase 05)
  'tests/unit/fetch/parse-description-and-pdp.test.ts', // phase 03 (ported)
  'tests/unit/sources/odoo-export-and-license.test.ts', // phase 03 (ported)
  'tests/unit/fetch-extra/**/*.test.ts', // phase 03 (client policy, cache, storefront, HTML samples vs Python)
  'tests/unit/sources-extra/**/*.test.ts', // phase 03 (Odoo loader, validation, real export vs Python)
  'tests/unit/price/**/*.test.ts', // phase 04 (ported test_price.py)
  'tests/unit/naming/**/*.test.ts', // phase 04 (ported test_naming.py)
  'tests/unit/description/**/*.test.ts', // phase 04 (ported test_description.py)
  'tests/unit/checks-extra/**/*.test.ts', // phase 04 (reader, save-results, context/runner/matching, Python repr)
  'tests/parity/**/*.test.ts', // phase 04 (committed sample always; the full golden set only where large/ exists)
  'tests/unit/scan/**/*.test.ts', // phase 05 (ported data, live grid, bubbles)
  'tests/unit/season/**/*.test.ts', // phase 05 (ported seasons; no real bubble list: the default test rule source has none)
  'tests/unit/jobs-extra/**/*.test.ts', // phase 05
  'tests/unit/scan-extra/**/*.test.ts', // phase 05
  'tests/unit/season-extra/**/*.test.ts', // phase 05
  'tests/unit/signoff-extra/**/*.test.ts', // phase 06
  'tests/unit/views-extra/**/*.test.ts', // phase 06
  'tests/unit/migrate-extra/**/*.test.ts', // phase 06
  'tests/unit/web/web-done-and-reviews.test.ts', // phase 06 (ported)
  'tests/unit/web/web-filters-dashboard-export.test.ts', // phase 06 (ported)
  'tests/unit/web/web-routes-and-pages.test.ts', // phase 08 (ported: pages, /open, season, export)
  'tests/unit/image-check/**/*.test.ts', // phase 09 (ported test_image_desc.py)
  'tests/unit/image-check-extra/**/*.test.ts', // phase 09 (manifest vs Python, import boundary, jobs, routes, CLI, feedback, docs)
  'tests/unit/packaging-extra/**/*.test.ts', // phase 10 (migrate failure paths, start supervisor, unlock, compare, export, nightly guard)
  'tests/unit/i18n/**/*.test.ts', // i18n 01 (catalog parity, locale cookie, test setup, Vietnamese literal scanner)
  'tests/unit/rules-edit/**/*.test.ts', // rule import and editing 01 (JSON Schema, prepareRuleChange, diff, issue sentences)
  'tests/unit/rules-edit-ui/**/*.test.ts', // rule import and editing 04 (import screen state, review blocks, draft API contract)
  'tests/unit/rules-preview/**/*.test.ts', // rule editing usability 03 (live sample preview: sample, checkers cache, route, view)
  'tests/unit/rules-locate/**/*.test.ts', // rule editing usability 01-02 (result → rule target, links of a result page)
];

export default defineConfig({
  ...sharedOptions,
  test: { ...sharedOptions.test, include: requiredSuites },
});
