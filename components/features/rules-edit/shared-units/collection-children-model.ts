// `shared/collection-children` as data: the parent collections and, under each, its bubbles in page order. A parent's list of
// bubbles may be `null` in the rules; it stays `null` until a bubble is added. A bubble's label may be absent, `null` or a text.

import type { SharedParams } from '@/lib/rules/standard/schemas-shared';
import { decisionToForm, emptyDecision, rowsOf, withDecision, type DecisionForm, type Row } from '../profile/form-primitives';
import type { RowIndex } from '../profile/issue-field-map';
import { listOut, presenceOf, type Presence } from './shared-form-parts';

export interface ChildRow extends Row {
  handle: string;
  label: string;
  /** How the label was: no key, `null`, or a text (an emptied text stays `""`). */
  labelBase: Presence;
  decision: DecisionForm;
}
export interface ParentRow extends Row {
  parent: string;
  children: ChildRow[];
  childrenBase: Presence;
  decision: DecisionForm;
}
export interface CollectionChildrenForm {
  parents: ParentRow[];
  decision: DecisionForm;
}

export const emptyChild = (rid: string): ChildRow => ({ rid, handle: '', label: '', labelBase: 'absent', decision: emptyDecision() });
export const emptyParent = (rid: string): ParentRow => ({ rid, parent: '', children: [], childrenBase: 'value', decision: emptyDecision() });

export const collectionChildrenToForm = (v: SharedParams['collection-children']): CollectionChildrenForm => ({
  parents: rowsOf(v.parents, (p, rid) => ({
    parent: p.parent,
    children: rowsOf(p.children ?? undefined, (c) => ({ handle: c.handle, label: c.label ?? '', labelBase: presenceOf(c.label), decision: decisionToForm(c.decision) }), rid),
    childrenBase: presenceOf(p.children),
    decision: decisionToForm(p.decision),
  })),
  decision: decisionToForm(v.decision),
});

/** A label typed is the text; none typed is what it was (`null`, or `""`) or no key. */
const labelOut = (c: ChildRow): string | null | undefined => (c.label !== '' ? c.label : c.labelBase === 'null' ? null : c.labelBase === 'value' ? '' : undefined);

export const collectionChildrenToValue = (f: CollectionChildrenForm): Record<string, unknown> => ({
  parents: f.parents.map((p) => ({
    parent: p.parent,
    children: listOut(p.children, p.childrenBase, (c) => ({ handle: c.handle, ...(labelOut(c) !== undefined && { label: labelOut(c) }), ...withDecision(c.decision) })),
    ...withDecision(p.decision),
  })),
  ...withDecision(f.decision),
});

export const collectionChildrenRows = (f: CollectionChildrenForm): RowIndex => ({
  lists: {
    parents: f.parents.map((p) => p.rid),
    ...Object.fromEntries(f.parents.map((p) => [`parents[].children#${p.rid}`, p.children.map((c) => c.rid)])),
  },
  maps: {},
});
