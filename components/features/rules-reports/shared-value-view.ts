// One value of a shared unit as something a page lays out as a table, not as YAML (plan 261201-1055 phase 07): a
// scalar, a list kept in STORED order (word lists, name patterns, a date range), or a table (keyed lists such as
// occasions or columns, maps such as pattern sets) whose cells are values again. Every list item and table row carries
// its rule path (history grammar, keyedIssuePath), its decision and the issues under its path; labels are keys.

import { textValue, type Decision, type TextItem } from '@/lib/rules/decision-schema';
import { keyedIssuePath } from '@/lib/rules/history/keyed-issue-path';
import { KEYED_LISTS } from '@/lib/rules/history/rule-value-diff';
import type { IssuePlacer, IssueView } from './rule-issue-view';

export type Scalar = string | number | boolean | null;

export interface ListItemView {
  value: Scalar;
  path: string;
  decision: Decision | null;
  issues: IssueView[];
}

export interface TableColumnView {
  key: string;
  /** `shared.<unit>.<list>.<column>`: the UI's label for the column. */
  labelKey: string;
}

export interface TableRowView {
  /** The row's key as written: the map key, or the natural key fields of a keyed list (`size=3`, `Kwanzaa`). */
  key: string;
  path: string;
  cells: Record<string, SharedValueView>;
  decision: Decision | null;
  issues: IssueView[];
}

export type SharedValueView =
  | { kind: 'absent' }
  | { kind: 'scalar'; value: Scalar }
  | { kind: 'list'; items: ListItemView[] }
  | { kind: 'table'; columns: TableColumnView[]; rows: TableRowView[] };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);
/** `{value, decision}`: one word of a word list with its decision (decision-schema.ts TextItem). */
const isTextItem = (v: unknown): v is Exclude<TextItem, string> => isObj(v) && typeof v.value === 'string' && isObj(v.decision) && Object.keys(v).length === 2;
const decisionOf = (v: Obj): Decision | null => (isObj(v.decision) ? (v.decision as Decision) : null);

export interface WalkContext {
  /** The unit value the paths are relative to. */
  root: unknown;
  /** `shared.<unit>`. */
  labelPrefix: string;
  place: IssuePlacer;
}

function rowKey(listName: string, el: Obj, index: number): string {
  const fields = KEYED_LISTS[listName] ?? [];
  const parts = fields.filter((f) => el[f] !== undefined).map((f) => String(el[f]));
  return parts.length ? parts.join(' · ') : String(index);
}

function tableView(ctx: WalkContext, at: PropertyKey[], listName: string, entries: [PropertyKey, Obj, string][]): SharedValueView {
  const columns: string[] = [];
  for (const [, el] of entries) for (const k of Object.keys(el)) if (k !== 'decision' && !columns.includes(k)) columns.push(k);
  const rows = entries.map(([step, el, key]): TableRowView => {
    const cells = Object.fromEntries(columns.map((c) => [c, valueView(ctx, [...at, step, c], el[c])]));
    const path = keyedIssuePath(ctx.root, [...at, step]);
    return { key, path, cells, decision: decisionOf(el), issues: ctx.place.take(path) };
  });
  return { kind: 'table', columns: columns.map((key) => ({ key, labelKey: `${ctx.labelPrefix}.${listName}.${key}` })), rows };
}

/** The view of the value at `at` (structured steps from the unit root). Cells and items take their issues first. */
export function valueView(ctx: WalkContext, at: PropertyKey[], value: unknown): SharedValueView {
  if (value === undefined) return { kind: 'absent' };
  const listName = String(at[at.length - 1] ?? '');
  if (Array.isArray(value)) {
    if (value.length && value.every((el) => isObj(el) && !isTextItem(el))) {
      return tableView(ctx, at, listName, value.map((el: Obj, i) => [i, el, rowKey(listName, el, i)]));
    }
    const items = value.map((el, i): ListItemView => {
      const path = keyedIssuePath(ctx.root, [...at, i]);
      const word = isTextItem(el) ? textValue(el) : (el as Scalar);
      return { value: isObj(word) || Array.isArray(word) ? JSON.stringify(word) : word, path, decision: isTextItem(el) ? el.decision : null, issues: ctx.place.take(path) };
    });
    return { kind: 'list', items };
  }
  if (isObj(value)) {
    const entries = Object.entries(value).filter(([k]) => k !== 'decision');
    const asRows = entries.map(([k, v]): [PropertyKey, Obj, string] => [k, isObj(v) ? v : { value: v }, k]);
    return tableView(ctx, at, listName, asRows);
  }
  return { kind: 'scalar', value: value as Scalar };
}
