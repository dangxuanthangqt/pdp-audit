// The filters of /rules/history as they come from the URL (plan 261201-1055 phase 07): checked against fixed lists
// before any of them reaches a query. A value that is not valid is dropped and named in `rejected`, never guessed.
//   unit    one of the given unit keys (current units + units the history knows)
//   source  one of RULE_CHANGE_SOURCES
//   actor   one of the given actors (the DISTINCT `actor` of the change sets; none given = no actor is valid)
//   page    1-based page number
//   set     id of the change set to open (its leaves are loaded for it alone); the loader also requires the set to
//           exist and to match the unit/source filter, else it is rejected there

import { RULE_CHANGE_SOURCES, type RuleChangeSource } from '@/lib/rules/history/write-rule-change-set';

/** A URL search parameter (Next gives a string, a list for a repeated key, or nothing). */
export type SearchParam = string | string[] | undefined;

export interface HistoryFilter {
  unit: string | null;
  source: RuleChangeSource | null;
  actor: string | null;
  /** 1-based. */
  page: number;
  /** The opened change set, or null. */
  set: number | null;
}

export type HistoryParamName = 'unit' | 'source' | 'actor' | 'page' | 'set';
export type HistoryParams = Partial<Record<HistoryParamName, SearchParam>>;

const single = (v: SearchParam): string | undefined => (Array.isArray(v) ? v[0] : v);
const POSITIVE_INT = /^[1-9]\d{0,8}$/;

/** Search params → filter; what is not valid is dropped and named in `rejected`. */
export function parseHistoryFilter(
  params: HistoryParams,
  units: ReadonlySet<string>,
  actors: ReadonlySet<string> = new Set(),
): { filter: HistoryFilter; rejected: HistoryParamName[] } {
  const rejected: HistoryParamName[] = [];
  const unit = single(params.unit);
  const source = single(params.source);
  const actor = single(params.actor);
  const page = single(params.page);
  const set = single(params.set);
  const okUnit = unit !== undefined && units.has(unit) ? unit : null;
  const okActor = actor !== undefined && actors.has(actor) ? actor : null;
  const okSource = (RULE_CHANGE_SOURCES as readonly string[]).find((s) => s === source) as RuleChangeSource | undefined;
  const okPage = page !== undefined && POSITIVE_INT.test(page) ? Number(page) : null;
  const okSet = set !== undefined && POSITIVE_INT.test(set) ? Number(set) : null;
  if (unit !== undefined && okUnit === null) rejected.push('unit');
  if (source !== undefined && okSource === undefined) rejected.push('source');
  if (actor !== undefined && okActor === null) rejected.push('actor');
  if (page !== undefined && okPage === null) rejected.push('page');
  if (set !== undefined && okSet === null) rejected.push('set');
  return { filter: { unit: okUnit, source: okSource ?? null, actor: okActor, page: okPage ?? 1, set: okSet }, rejected };
}
