import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'sqlite',
  // Explicit list (no index.ts): re-exports would make drizzle-kit see each table twice.
  schema: [
    './lib/db/schema/catalog.ts',
    './lib/db/schema/odoo.ts',
    './lib/db/schema/results.ts',
    './lib/db/schema/review.ts',
    './lib/db/schema/jobs.ts',
    './lib/db/schema/meta.ts',
    './lib/db/schema/rules.ts',
    './lib/db/schema/odoo-known-values.ts',
    './lib/db/schema/rule-drafts.ts',
    './lib/db/schema/rule-catalog-notes.ts',
  ],
  out: './lib/db/migrations',
});
