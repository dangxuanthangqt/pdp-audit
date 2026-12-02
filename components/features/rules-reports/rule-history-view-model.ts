// /rules/history (plan 261201-1055 phase 07; UI phase 10 renders it): one page of change sets (each with its leaf
// count and the link that opens it), the leaves of the ONE opened set (`?set=<id>`), the filters as checked, the
// current problems of the rules grouped by code with links to their units, and the new Odoo values. Pure: the read
// models' results are passed in.

import type { RuleIssue } from '@/lib/rules/rule-issue';
import { type RuleChangeSource } from '@/lib/rules/history/write-rule-change-set';
import type { ChangeSetPage, ChangeSetRow, HistoryFilter, HistoryParamName, RuleChangeLeaf } from '@/lib/views/rule-history-read-model';
import type { UnknownOdooValues } from '@/lib/views/unknown-odoo-values-read-model';
import { groupIssuesByCode, type IssueGroupView } from './rule-issue-view';
import { historyFilterHref, historyHref, unitHref } from './rule-links';

export interface LeafView extends RuleChangeLeaf {
  /** The unit on its Rules page (null when the unit has no page). */
  unitHref: string | null;
}

export interface ChangeSetView extends ChangeSetRow {
  /** This page with the set opened (`?set=<id>`, the other filters kept). */
  openHref: string;
  /** It is the opened set. */
  open: boolean;
}

export interface OpenChangeSetView {
  set: ChangeSetRow;
  /** Its leaves in write order (only the filtered unit's when a unit filter is on). */
  leaves: LeafView[];
  /** This page with the set closed. */
  closeHref: string;
}

export interface HistoryUnitOption {
  unit: string;
  /** /rules/history filtered on it. */
  href: string;
}

/**
 * The order of the source filter: what people filter on first (a hand edit, an import, an undo), then what the app writes
 * itself (original rules, structure upgrade, sync). RULE_CHANGE_SOURCES keeps the order of the database enum.
 */
export const HISTORY_SOURCE_ORDER: readonly RuleChangeSource[] = ['ui', 'import', 'undo', 'seed', 'upgrade', 'python-sync'];

export interface RuleHistoryView {
  filter: HistoryFilter;
  /** Filters from the URL that were not valid (or a set that does not exist / match) and were dropped. */
  rejected: HistoryParamName[];
  /** Units the filter accepts (current units, then units only the history knows). */
  units: HistoryUnitOption[];
  sources: readonly RuleChangeSource[];
  /** The actors the "edited by" filter accepts. */
  actors: readonly string[];
  changeSets: Omit<ChangeSetPage, 'rows'> & { rows: ChangeSetView[] };
  /** The opened set with its leaves, or null. */
  openSet: OpenChangeSetView | null;
  /** Current blocking issues and warnings of the rules and the catalog, by code (with CONFIGURATION_WITHOUT_PROFILE). */
  issueGroups: IssueGroupView[];
  unknownOdooValues: UnknownOdooValues;
}

export interface RuleHistoryInput {
  filter: HistoryFilter;
  rejected: HistoryParamName[];
  units: readonly string[];
  actors: readonly string[];
  page: ChangeSetPage;
  /** The opened set (already checked to exist and match the filter) with its leaves, or null. */
  opened: { set: ChangeSetRow; leaves: readonly RuleChangeLeaf[] } | null;
  issues: readonly RuleIssue[];
  unknownOdooValues: UnknownOdooValues;
}

export function ruleHistoryView(input: RuleHistoryInput): RuleHistoryView {
  const { filter } = input;
  const here = { unit: filter.unit, source: filter.source, actor: filter.actor, page: input.page.page };
  const rows = input.page.rows.map((set) => ({ ...set, openHref: historyFilterHref({ ...here, set: set.id }), open: input.opened?.set.id === set.id }));
  const openSet = input.opened && {
    set: input.opened.set,
    leaves: input.opened.leaves.map((leaf) => ({ ...leaf, unitHref: unitHref(leaf.unit) })),
    closeHref: historyFilterHref(here),
  };
  return {
    filter, rejected: input.rejected, units: input.units.map((unit) => ({ unit, href: historyHref(unit) })),
    sources: HISTORY_SOURCE_ORDER, actors: input.actors, changeSets: { ...input.page, rows }, openSet, issueGroups: groupIssuesByCode(input.issues),
    unknownOdooValues: input.unknownOdooValues,
  };
}
