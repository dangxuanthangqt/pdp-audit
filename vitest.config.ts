import path from 'node:path';
import { defineConfig } from 'vitest/config';

export const sharedOptions = {
  resolve: { alias: { '@': path.resolve(import.meta.dirname) } },
  test: {
    environment: 'node' as const,
    testTimeout: 20_000,
    // Default rule source of every test file: the importer's model of the Python copies, in memory (never ./data).
    setupFiles: ['tests/helpers/use-imported-rule-source.ts'],
    // Like the Python conftest: tests never read the real config/collection_children.yaml (this path does not exist).
    env: {
      PDP_COLLECTION_CHILDREN_FILE: 'tests/fixtures/no-collection-children.yaml',
      // The seeded products point at the fake hosts `cdn`, `cdn.test`; real runs allow only cdn.shopify.com (lib/image-check).
      PDP_IMAGE_HOSTS: 'cdn,cdn.test,cdn.shopify.com',
    },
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
