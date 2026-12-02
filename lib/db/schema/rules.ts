import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

// The audit rules (plan 261201 phase 03): one row per editable unit of the standard model (lib/rules/standard), so a
// later edit page saves one unit at a time. Nested parts (prices, packs, name patterns, the whole value of a shared
// unit) stay JSON text that the standard-model schemas check on every read.
//
// JSON columns are plain `text`, never `text({ mode: 'json' })`: Drizzle would JSON.parse inside the SELECT, so one
// corrupt row would fail the whole read. The database rule source parses every row in its own try/catch and reports the
// unit and the field instead (lib/rules/sources/database-rule-source.ts).
//
// `schema_version`: the shape version the payload was written with (lib/rules/schema-upgrades/rule-schema-versions.ts).

/** One product type (Odoo Product Configuration). `slug` is derived from `configuration` and names the unit. */
export const ruleProductTypes = sqliteTable(
  'rule_product_types',
  {
    configuration: text('configuration').primaryKey(),
    slug: text('slug').notNull(),
    grp: text('grp').notNull(),
    /** 0 or 1 (read strictly: any other value is reported, not coerced). */
    audited: integer('audited').notNull(),
    priceJson: text('price_json'),
    nameJson: text('name_json'),
    descriptionJson: text('description_json'),
    notesJson: text('notes_json'),
    decisionJson: text('decision_json'),
    schemaVersion: integer('schema_version').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [uniqueIndex('ux_rule_product_types_slug').on(t.slug)],
);

/** One shared unit (`thresholds`, `seasons`, …). The unit's own decision is in `decision_json`, item decisions in `value_json`. */
export const ruleShared = sqliteTable('rule_shared', {
  name: text('name').primaryKey(),
  valueJson: text('value_json').notNull(),
  decisionJson: text('decision_json'),
  schemaVersion: integer('schema_version').notNull(),
  updatedAt: text('updated_at').notNull(),
});

/**
 * One write of the rules (a sync from Python, a seed, a schema upgrade; later a save on the edit page). `source` is
 * checked in code (RULE_CHANGE_SOURCES, lib/rules/history/write-rule-change-set.ts), not by a CHECK constraint, so a later plan can add values
 * without rebuilding the table.
 */
export const ruleChangeSets = sqliteTable('rule_change_sets', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  at: text('at').notNull(),
  actor: text('actor').notNull(),
  source: text('source').notNull(),
  reason: text('reason'),
  /** What the change came from, e.g. the sha256 of rules/rules-seed.json (of the original files until the cutover). */
  sourceRef: text('source_ref'),
});

/**
 * One changed leaf (or a whole list whose order changed, or a whole unit added/removed with path ''). `old_json` NULL =
 * added, `new_json` NULL = removed. Each side keeps the schema version of its own payload: history is never rewritten.
 */
export const ruleChanges = sqliteTable(
  'rule_changes',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    changeSetId: integer('change_set_id')
      .notNull()
      .references(() => ruleChangeSets.id),
    /** `product-types/<slug>` or `shared/<name>`. */
    unit: text('unit').notNull(),
    /** lib/rules/history/rule-path.ts grammar, e.g. `price.prices.non_license`, `occasions[occasion=Easter].keywords`. */
    path: text('path').notNull(),
    oldJson: text('old_json'),
    newJson: text('new_json'),
    oldSchemaVersion: integer('old_schema_version'),
    newSchemaVersion: integer('new_schema_version'),
    /** Index of a removed element in its old list (keyed and word lists only; NULL for any other change). */
    oldPosition: integer('old_position'),
    /** Index of an added element in its new list (keyed and word lists only; NULL for any other change). */
    newPosition: integer('new_position'),
  },
  (t) => [index('ix_rule_changes_change_set').on(t.changeSetId), index('ix_rule_changes_unit').on(t.unit)],
);

/** `meta` key of the rules version: +1 in the same transaction as every change set (web and worker reload on change). */
export const RULES_VERSION_META_KEY = 'rules_version';

/** Every `meta` key the rules tables come with (`db:rollback-rules` removes exactly these, never by pattern). */
export const RULES_META_KEYS = [RULES_VERSION_META_KEY, 'rules_import_fingerprint', 'rules_import_error'] as const;

export type RuleProductTypeRow = typeof ruleProductTypes.$inferSelect;
export type RuleSharedRow = typeof ruleShared.$inferSelect;
