import { sqliteTable, text } from 'drizzle-orm/sqlite-core';

// A note on a catalog rule (`rule_id` = the catalog code), written on screen (plan 261202-0025 phase 07 builds the page;
// the table comes with migration 0002 so one migration serves the whole plan). Not a scoring rule: never in `rule_changes`.

export const ruleCatalogNotes = sqliteTable('rule_catalog_notes', {
  ruleId: text('rule_id').primaryKey(),
  note: text('note').notNull(),
  decisionJson: text('decision_json'),
  updatedAt: text('updated_at').notNull(),
  updatedBy: text('updated_by').notNull(),
});

export type RuleCatalogNoteRow = typeof ruleCatalogNotes.$inferSelect;
