import path from 'node:path';
import { defineConfig } from 'vitest/config';

export const sharedOptions = {
  resolve: { alias: { '@': path.resolve(import.meta.dirname) } },
  test: {
    environment: 'node' as const,
    testTimeout: 20_000,
    // Like the Python conftest: tests never read the real config/collection_children.yaml (this path does not exist).
    env: { PDP_COLLECTION_CHILDREN_FILE: 'tests/fixtures/no-collection-children.yaml' },
  },
};

// Full suite (ported Python tests + parity + unit). Used by `npm run test:ported`.
export default defineConfig({
  ...sharedOptions,
  test: {
    ...sharedOptions.test,
    include: ['tests/unit/**/*.test.ts', 'tests/parity/**/*.test.ts'],
  },
});
