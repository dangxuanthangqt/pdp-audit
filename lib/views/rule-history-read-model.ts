// History of the rules for the Rules pages (plan 261201-1055 phase 07): change sets newest first, 50 per page, with how
// many leaves each one changed; the leaves of ONE set, the opened one (never of the whole page); the latest changes of
// every unit. Filters come from the URL and are checked first (rule-history-filter.ts); queries are parameterised.

import { and, count, desc, eq, sql, type SQL } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { ruleChanges, ruleChangeSets } from '@/lib/db/schema/rules';
import type { HistoryFilter } from './rule-history-filter';

export { parseHistoryFilter, type HistoryFilter, type HistoryParamName, type HistoryParams, type SearchParam } from './rule-history-filter';

export const HISTORY_PAGE_SIZE = 50;
/** How many of a unit's latest changes a Rules page shows. */
export const RECENT_UNIT_CHANGES = 5;

type Db = Pick<DbHandle, 'db'>;

export interface ChangeSetSummary {
  id: number;
  at: string;
  actor: string;
  source: string;
  reason: string | null;
  sourceRef: string | null;
  /** Leaves (rule_changes rows) of the whole set. */
  changeCount: number;
}

export interface ChangeSetPage {
  rows: ChangeSetSummary[];
  /** Sets matching the filter. */
  total: number;
  /** The page shown (clamped to the last one). */
  page: number;
  pageCount: number;
  pageSize: number;
}

/** Units that appear in the history (a unit removed since keeps its history). */
export function historyUnits(h: Db): string[] {
  return h.db.selectDistinct({ unit: ruleChanges.unit }).from(ruleChanges).orderBy(ruleChanges.unit).all().map((r) => r.unit);
}

function setWhere(filter: Pick<HistoryFilter, 'unit' | 'source'>): SQL | undefined {
  const parts: SQL[] = [];
  if (filter.unit !== null) {
    // Qualified by hand: Drizzle leaves the table name out of a column of a one-table query.
    parts.push(sql`${ruleChangeSets}.id IN (SELECT rc.change_set_id FROM ${ruleChanges} rc WHERE rc.unit = ${filter.unit})`);
  }
  if (filter.source !== null) parts.push(eq(ruleChangeSets.source, filter.source));
  return parts.length ? and(...parts) : undefined;
}

const SUMMARY = {
  id: ruleChangeSets.id, at: ruleChangeSets.at, actor: ruleChangeSets.actor, source: ruleChangeSets.source,
  reason: ruleChangeSets.reason, sourceRef: ruleChangeSets.sourceRef,
  changeCount: sql<number>`(SELECT COUNT(*) FROM ${ruleChanges} rc WHERE rc.change_set_id = ${ruleChangeSets}.id)`,
};

/** One page of change sets, newest first. */
export function readChangeSets(h: Db, filter: Pick<HistoryFilter, 'unit' | 'source' | 'page'>): ChangeSetPage {
  const where = setWhere(filter);
  const total = h.db.select({ n: count() }).from(ruleChangeSets).where(where).get()?.n ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / HISTORY_PAGE_SIZE));
  const page = Math.min(Math.max(1, filter.page), pageCount);
  const rows = h.db.select(SUMMARY).from(ruleChangeSets).where(where).orderBy(desc(ruleChangeSets.id))
    .limit(HISTORY_PAGE_SIZE).offset((page - 1) * HISTORY_PAGE_SIZE).all();
  return { rows, total, page, pageCount, pageSize: HISTORY_PAGE_SIZE };
}

/** One change set, only when it exists AND matches the unit/source filter (the allow-list of `?set=`); else null. */
export function readChangeSet(h: Db, id: number, filter: Pick<HistoryFilter, 'unit' | 'source'>): ChangeSetSummary | null {
  return h.db.select(SUMMARY).from(ruleChangeSets).where(and(eq(ruleChangeSets.id, id), setWhere(filter))).get() ?? null;
}

export interface RuleChangeLeaf {
  id: number;
  changeSetId: number;
  unit: string;
  /** rule-path.ts grammar; '' = the whole unit. */
  path: string;
  /** JSON as stored; null = absent (added). */
  oldJson: string | null;
  /** JSON as stored; null = absent (removed). */
  newJson: string | null;
  oldSchemaVersion: number | null;
  newSchemaVersion: number | null;
  oldPosition: number | null;
  newPosition: number | null;
}

const LEAF = {
  id: ruleChanges.id, changeSetId: ruleChanges.changeSetId, unit: ruleChanges.unit, path: ruleChanges.path,
  oldJson: ruleChanges.oldJson, newJson: ruleChanges.newJson, oldSchemaVersion: ruleChanges.oldSchemaVersion,
  newSchemaVersion: ruleChanges.newSchemaVersion, oldPosition: ruleChanges.oldPosition, newPosition: ruleChanges.newPosition,
};

/** The leaves of one set in write order (only one unit's when `unit` is given). */
export function readChangeSetLeaves(h: Db, changeSetId: number, unit: string | null = null): RuleChangeLeaf[] {
  const where = and(eq(ruleChanges.changeSetId, changeSetId), unit === null ? undefined : eq(ruleChanges.unit, unit));
  return h.db.select(LEAF).from(ruleChanges).where(where).orderBy(ruleChanges.id).all();
}

export interface RecentUnitChange extends RuleChangeLeaf {
  at: string;
  actor: string;
  source: string;
  reason: string | null;
}

/**
 * The latest `limit` leaves of every unit, newest first, in one query. Ranked on rule_changes alone by (unit, id): ids
 * grow with the change sets, so `id DESC` is the newest-set-first order, and the existing index on `unit` serves the
 * partition (no new index: that would need a migration). Only the ranked rows are joined back to their sets.
 */
export function recentChangesByUnit(h: Db, limit: number = RECENT_UNIT_CHANGES): Map<string, RecentUnitChange[]> {
  const ranked = h.db.$with('ranked').as(
    h.db.select({ rankedId: sql<number>`${ruleChanges.id}`.as('ranked_id'), rank: sql<number>`ROW_NUMBER() OVER (PARTITION BY ${ruleChanges.unit} ORDER BY ${ruleChanges.id} DESC)`.as('rank') })
      .from(ruleChanges),
  );
  const rows = h.db.with(ranked).select({ ...LEAF, at: ruleChangeSets.at, actor: ruleChangeSets.actor, source: ruleChangeSets.source, reason: ruleChangeSets.reason })
    .from(ranked).innerJoin(ruleChanges, eq(ruleChanges.id, ranked.rankedId)).innerJoin(ruleChangeSets, eq(ruleChangeSets.id, ruleChanges.changeSetId))
    .where(sql`${ranked.rank} <= ${limit}`).orderBy(ruleChanges.unit, desc(ruleChanges.id)).all();
  const out = new Map<string, RecentUnitChange[]>();
  for (const row of rows) {
    const list = out.get(row.unit);
    if (list) list.push(row);
    else out.set(row.unit, [row]);
  }
  return out;
}
