import path from 'node:path';
import { defineConfig } from 'vitest/config';

export const sharedOptions = {
  resolve: { alias: { '@': path.resolve(import.meta.dirname) } },
  test: { environment: 'node' as const, testTimeout: 20_000 },
};

// Full suite (ported Python tests + parity + unit). Used by `npm run test:ported`.
export default defineConfig({
  ...sharedOptions,
  test: {
    ...sharedOptions.test,
    include: ['tests/unit/**/*.test.ts', 'tests/parity/**/*.test.ts'],
  },
});
