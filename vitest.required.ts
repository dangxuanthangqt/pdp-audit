import { defineConfig } from 'vitest/config';
import { sharedOptions } from './vitest.config.ts';

// Suites that must be green for `npm test` and CI. Later phases append their
// glob here only once the suite passes (ported tests stay out until then).
export const requiredSuites = ['tests/unit/db/**/*.test.ts', 'tests/unit/worker/**/*.test.ts'];

export default defineConfig({
  ...sharedOptions,
  test: { ...sharedOptions.test, include: requiredSuites },
});
