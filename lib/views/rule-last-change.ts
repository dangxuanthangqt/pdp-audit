// "Last edited by {who} · {when} · {why}" of one rule or one part of it, read from the history (plan 261202-2229 phase 05: the
// form no longer shows a Decision box, so who last settled a value is read from here and from the decision already stored).
// A change counts for `path` when it is at that path, below it (a word of the list, a field of the entry), or above it (the
// whole list, or the whole unit, which is path ''): the same reading as lib/rules/history/decisions-changed-since-cutover.ts.
// Read only; the path grammar is lib/rules/history/rule-path.ts.

import { and, desc, eq, sql } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { ruleChanges, ruleChangeSets } from '@/lib/db/schema/rules';

export interface LastRuleChange {
  changeSetId: number;
  at: string;
  actor: string;
  source: string;
  reason: string | null;
}

/** `outer` is a prefix of `inner` that ends where a path segment ends: `outer.`… or `outer[`…. */
const startsAtSegment = (inner: ReturnType<typeof sql>, outer: ReturnType<typeof sql>) =>
  sql`(substr(${inner}, 1, length(${outer}) + 1) = ${outer} || '.' OR substr(${inner}, 1, length(${outer}) + 1) = ${outer} || '[')`;

/**
 * The newest change set that touched `unit` at `path` (or below or above it); the whole unit when `path` is left out.
 * Null when nothing in the history touched it.
 */
export function lastChangeOf(h: Pick<DbHandle, 'db'>, unit: string, path: string = ''): LastRuleChange | null {
  const leaf = sql`${ruleChanges.path}`;
  const wanted = sql`${path}`;
  const covers = path === ''
    ? undefined
    : sql`(${ruleChanges.path} = '' OR ${ruleChanges.path} = ${wanted} OR ${startsAtSegment(leaf, wanted)} OR ${startsAtSegment(wanted, leaf)})`;
  const row = h.db
    .select({ changeSetId: ruleChangeSets.id, at: ruleChangeSets.at, actor: ruleChangeSets.actor, source: ruleChangeSets.source, reason: ruleChangeSets.reason })
    .from(ruleChanges)
    .innerJoin(ruleChangeSets, eq(ruleChangeSets.id, ruleChanges.changeSetId))
    .where(and(eq(ruleChanges.unit, unit), covers))
    .orderBy(desc(ruleChangeSets.id))
    .limit(1)
    .get();
  return row ?? null;
}
