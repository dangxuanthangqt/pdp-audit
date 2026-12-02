import type Database from 'better-sqlite3';
import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// Values seen in the taxonomy fields of the Odoo exports (plan 261201 phase 07 reports the new ones). Not a scoring
// rule, so changes here never go to `rule_changes`. A row is either `new` or `acknowledged` (by a baseline or a
// developer, later Vi on a page); the statuses are checked in code, not by a CHECK constraint, so later plans add values.
//
// Only one write touches a seen value: recordOdooValueSightings below. It never changes `status` or the
// acknowledgement columns of an existing row, because acknowledging runs in another process (a CLI) and must not be
// undone by a concurrent Odoo load.

export const ODOO_VALUE_STATUSES = ['new', 'acknowledged'] as const;
export const ODOO_ACK_SOURCES = ['baseline', 'developer'] as const;

export const odooKnownValues = sqliteTable(
  'odoo_known_values',
  {
    field: text('field').notNull(),
    value: text('value').notNull(),
    status: text('status', { enum: ODOO_VALUE_STATUSES }).notNull(),
    firstSeenAt: text('first_seen_at').notNull(),
    lastSeenAt: text('last_seen_at').notNull(),
    /** Name + date of the Odoo file (an Odoo load has no id: lib/scan/odoo-sources.ts). */
    firstSeenSource: text('first_seen_source'),
    lastSeenSource: text('last_seen_source'),
    productCount: integer('product_count').notNull(),
    acknowledgedAt: text('acknowledged_at'),
    acknowledgedBy: text('acknowledged_by'),
    ackSource: text('ack_source', { enum: ODOO_ACK_SOURCES }),
    /** Why a person acknowledged the value (migration 0002; written by phase 07 of the rule editing plan). */
    ackNote: text('ack_note'),
  },
  (t) => [primaryKey({ columns: [t.field, t.value] })],
);

/** `meta` keys that come with this table (`db:rollback-rules` removes exactly these). */
export const ODOO_VALUES_META_KEYS = ['odoo_values_baseline_at', 'odoo_values_for'] as const;

export type OdooValueStatus = (typeof ODOO_VALUE_STATUSES)[number];
export type OdooAckSource = (typeof ODOO_ACK_SOURCES)[number];

export interface OdooValueSighting {
  field: string;
  value: string;
  productCount: number;
}

export interface SightingContext {
  /** nowIso() of the load. */
  at: string;
  /** Name + date of the Odoo file. */
  source: string | null;
  /** Baseline: a value never seen before is stored as already acknowledged (existing rows still keep their status). */
  baseline?: { by: string };
}

const UPSERT = `
  INSERT INTO odoo_known_values (field, value, status, first_seen_at, last_seen_at, first_seen_source, last_seen_source,
    product_count, acknowledged_at, acknowledged_by, ack_source)
  VALUES (@field, @value, @status, @at, @at, @source, @source, @productCount, @ackAt, @ackBy, @ackSource)
  ON CONFLICT (field, value) DO UPDATE SET
    last_seen_at = excluded.last_seen_at, last_seen_source = excluded.last_seen_source, product_count = excluded.product_count`;

/** Record the values one Odoo load contains: new rows `new` (or acknowledged as a baseline), existing rows only re-seen. */
export function recordOdooValueSightings(sqlite: Database.Database, sightings: readonly OdooValueSighting[], ctx: SightingContext): void {
  const stmt = sqlite.prepare(UPSERT);
  const ack = ctx.baseline ? { status: 'acknowledged', ackAt: ctx.at, ackBy: ctx.baseline.by, ackSource: 'baseline' } : null;
  const run = sqlite.transaction(() => {
    for (const s of sightings) {
      stmt.run({
        field: s.field,
        value: s.value,
        productCount: s.productCount,
        at: ctx.at,
        source: ctx.source,
        status: ack?.status ?? 'new',
        ackAt: ack?.ackAt ?? null,
        ackBy: ack?.ackBy ?? null,
        ackSource: ack?.ackSource ?? null,
      });
    }
  });
  run();
}
