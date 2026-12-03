import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    '.next/**',
    '.next-e2e-real/**',
    'node_modules/**',
    'data/**',
    'coverage/**',
    'playwright-report/**',
    'test-results/**',
    'playwright-report-real/**',
    'test-results-real/**',
    'next-env.d.ts',
    'lib/db/migrations/**',
    'scripts/python/**',
    'tests/fixtures/**',
  ]),
]);
