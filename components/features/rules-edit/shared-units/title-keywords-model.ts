// `shared/title-keywords` as data: the title keywords that make a product an edge case (their order is kept), each with a status,
// a reason and a decision of its own.

import { decisionToForm, emptyDecision, rowsOf, withDecision, type DecisionForm, type Row } from '../profile/form-primitives';
import type { RowIndex } from '../profile/issue-field-map';
import type { SharedParams } from '@/lib/rules/standard/schemas-shared';
import { entry, listOut, presenceOf, textEntry, type Presence } from './shared-form-parts';

export interface TitleKeywordRow extends Row {
  keyword: string;
  /** '' = no status (the checks decide). */
  status: string;
  reason: string;
  decision: DecisionForm;
}
export interface TitleKeywordsForm {
  rows: TitleKeywordRow[];
  base: Presence;
  decision: DecisionForm;
}

export const emptyTitleKeyword = (rid: string): TitleKeywordRow => ({ rid, keyword: '', status: '', reason: '', decision: emptyDecision() });

export const titleKeywordsToForm = (v: SharedParams['title-keywords']): TitleKeywordsForm => ({
  base: presenceOf(v.title_edge_cases),
  rows: rowsOf(v.title_edge_cases, (k) => ({ keyword: k.keyword, status: k.status ?? '', reason: k.reason, decision: decisionToForm(k.decision) })),
  decision: decisionToForm(v.decision),
});

export const titleKeywordsToValue = (f: TitleKeywordsForm): Record<string, unknown> => ({
  ...entry('title_edge_cases', listOut(f.rows, f.base, (r) => ({ keyword: r.keyword, ...textEntry('status', r.status), reason: r.reason, ...withDecision(r.decision) }))),
  ...withDecision(f.decision),
});

export const titleKeywordsRows = (f: TitleKeywordsForm): RowIndex => ({ lists: { title_edge_cases: f.rows.map((r) => r.rid) }, maps: {} });
