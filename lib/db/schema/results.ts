import { index, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const checkResults = sqliteTable(
  'check_results',
  {
    sku: text('sku').notNull(),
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
    primaryKey({ columns: [t.sku, t.checkItem] }),
    index('ix_check_results_status').on(t.status),
  ],
);

export const imageChecks = sqliteTable('image_checks', {
  sku: text('sku').primaryKey(),
  handle: text('handle'),
  result: text('result', { mode: 'json' }).$type<unknown>(),
  fingerprint: text('fingerprint'),
  checkedAt: text('checked_at'),
  modelNote: text('model_note'),
  promptVersion: text('prompt_version'),
  feedback: text('feedback', { mode: 'json' }).$type<unknown>(), // reviewer verdict on the AI result
});
