import { defineConfig } from 'vitest/config';
import { sharedOptions } from './vitest.config.ts';

// Suites that must be green for `npm test` and CI. A phase appends its glob here only once the suite passes; the
// ported Python tests (tests/unit/{price,naming,description,fetch,sources,scan,season,web,image-check}) stay out
// until the phase that owns their module turns them green (see tests/port-map.json).
export const requiredSuites = [
  'tests/unit/db/**/*.test.ts', // phase 01
  'tests/unit/worker/**/*.test.ts', // phase 01
  'tests/unit/py-compat/**/*.test.ts', // phase 02
  'tests/unit/rules/**/*.test.ts', // phase 02
  'tests/unit/domain/**/*.test.ts', // phase 02 (model, check items, read-model contract)
  'tests/unit/ui/**/*.test.ts', // phase 07
];

export default defineConfig({
  ...sharedOptions,
  test: { ...sharedOptions.test, include: requiredSuites },
});
