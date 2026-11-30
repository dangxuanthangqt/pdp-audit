import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const reviews = sqliteTable(
  'reviews',
  {
    productKey: text('product_key').notNull(), // SKU (handle when there is no SKU)
    checkItem: text('check_item').notNull(),
    reviewStatus: text('review_status'), // OK / NEEDS_FIX / FIXED / NULL
    note: text('note'),
    statusAtReview: text('status_at_review'), // auto status when reviewed, to flag "changed since review"
    ruleWrong: integer('rule_wrong', { mode: 'boolean' }).notNull().default(false),
    reviewer: text('reviewer'),
    updatedAt: text('updated_at'),
  },
  (t) => [primaryKey({ columns: [t.productKey, t.checkItem] })],
);

export const signoffs = sqliteTable('signoffs', {
  sku: text('sku').primaryKey(),
  doneAt: text('done_at'),
  note: text('note'),
  fingerprintHash: text('fingerprint_hash'),
  snapshot: text('snapshot'),
  reopenedAt: text('reopened_at'),
  reopenDiff: text('reopen_diff'),
});
