import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// Drafts of a rules change (plan 261202-0025 phase 02): a file import, a hand edit, an undo, each prepared and reviewed
// before it is applied as ONE change set. `kind`, `status` and the JSON columns are checked in code
// (lib/rules/edit/rule-drafts-store.ts), not by CHECK constraints, so a later plan can add values without rebuilding the table.
//
// JSON columns are plain `text` (like the rule tables): one corrupt row must not fail a whole read.

export const RULE_DRAFT_KINDS = ['import', 'ui', 'undo'] as const;
export const RULE_DRAFT_STATUSES = ['open', 'applied', 'discarded'] as const;

export const ruleDrafts = sqliteTable('rule_drafts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  createdAt: text('created_at').notNull(),
  kind: text('kind', { enum: RULE_DRAFT_KINDS }).notNull(),
  actor: text('actor').notNull(),
  /** `rules_version` the draft was prepared against: applying needs the very same version. */
  baseVersion: integer('base_version').notNull(),
  /** The change the candidate is made from (a file's text, or the units), prepared again on apply. Never written to disk as a file. */
  candidateJson: text('candidate_json').notNull(),
  fileName: text('file_name'),
  /** sha256 (hex) of the bytes of the imported file. */
  fileSha256: text('file_sha256'),
  /** The change set an undo draft reverses. */
  undoOfSetId: integer('undo_of_set_id'),
  /** Impact preview (phase 03): the job and its result. */
  impactJobId: integer('impact_job_id'),
  impactJson: text('impact_json'),
  status: text('status', { enum: RULE_DRAFT_STATUSES }).notNull(),
  appliedChangeSetId: integer('applied_change_set_id'),
  /** Applied: the touched units as they were just before (what an undo puts back). */
  beforeUnitsJson: text('before_units_json'),
  /** Applied: the touched units as they were stored just after (an undo refuses when a unit no longer matches). */
  afterUnitsJson: text('after_units_json'),
  /** Odoo values acknowledged with this change (phase 07). */
  ackOdooJson: text('ack_odoo_json'),
});

export type RuleDraftRow = typeof ruleDrafts.$inferSelect;
export type RuleDraftKind = (typeof RULE_DRAFT_KINDS)[number];
export type RuleDraftStatus = (typeof RULE_DRAFT_STATUSES)[number];
