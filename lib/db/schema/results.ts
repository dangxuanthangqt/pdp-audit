import { index, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// Keyed by handle, exactly as Python `audit/db.py`: `check_results` PK (handle, check_item),
// `image_checks` PK handle. The handle is the stable identity (a SKU can be assigned or edited
// later, and Shopify allows one SKU on two handles), so results and the expensive AI image
// verdicts survive those changes. Only `reviews` and `signoffs` (human decisions) use the product
// key `sku || handle` (Python `signoff.product_key`); see their schema.
export const checkResults = sqliteTable(
  'check_results',
  {
    handle: text('handle').notNull(),
    checkItem: text('check_item').notNull(),
    siteValue: text('site_value'),
    ruleText: text('rule_text'),
    status: text('status').notNull(),
    reason: text('reason'),
    basis: text('basis', { mode: 'json' }).$type<unknown>(),
    detail: text('detail', { mode: 'json' }).$type<unknown>(),
    checkedAt: text('checked_at'),
  },
  (t) => [
    primaryKey({ columns: [t.handle, t.checkItem] }),
    index('ix_check_results_item_status').on(t.checkItem, t.status), // summaries filter by check + status
  ],
);

export const imageChecks = sqliteTable('image_checks', {
  handle: text('handle').primaryKey(),
  result: text('result', { mode: 'json' }).$type<unknown>(),
  fingerprint: text('fingerprint'),
  checkedAt: text('checked_at'),
  modelNote: text('model_note'),
  promptVersion: text('prompt_version'),
  feedback: text('feedback', { mode: 'json' }).$type<unknown>(), // reviewer verdict on the AI result
});
