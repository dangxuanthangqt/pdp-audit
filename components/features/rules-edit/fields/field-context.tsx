'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { IssueView } from '../review/draft-api-types';
import { fieldAddress } from '../profile/issue-field-map';

// What the fields of a form read without props: the issues of the last answer by field address (profile/issue-field-map.ts),
// which templates are required (from the schema's descriptors), and the id of the row a field sits in.
const EMPTY: ReadonlyMap<string, readonly IssueView[]> = new Map();
const IssuesContext = createContext<ReadonlyMap<string, readonly IssueView[]>>(EMPTY);
const RequiredContext = createContext<ReadonlySet<string>>(new Set());
const RowContext = createContext<string | null>(null);

interface Props {
  issues: ReadonlyMap<string, readonly IssueView[]>;
  required: ReadonlySet<string>;
  children: ReactNode;
}

export function FieldContext({ issues, required, children }: Props) {
  return (
    <IssuesContext.Provider value={issues}>
      <RequiredContext.Provider value={required}>{children}</RequiredContext.Provider>
    </IssuesContext.Provider>
  );
}

/** Everything inside belongs to the list row `rid`: its fields look their issues up under that row. */
export function RowScope({ rid, children }: { rid: string; children: ReactNode }) {
  return <RowContext.Provider value={rid}>{children}</RowContext.Provider>;
}

/** The issues of the field `template` (in the current row, if any). */
export function useFieldIssues(template: string): readonly IssueView[] {
  const issues = useContext(IssuesContext);
  const rid = useContext(RowContext);
  return issues.get(fieldAddress(template, template.includes('[]') || template.includes('.*') ? rid : null)) ?? [];
}

/** Does the schema require this field (`descriptor.required`)? */
export const useIsRequired = (template: string): boolean => useContext(RequiredContext).has(template);

/**
 * Does the row `rid` (or a row nested inside it, `rid.<…>`) have an issue under any of its fields? A long list shows such a row
 * whatever the search says and opens it when it is folded.
 */
export function useRowHasIssue(rid: string): boolean {
  const issues = useContext(IssuesContext);
  for (const address of issues.keys()) {
    const at = address.indexOf('#');
    if (at < 0) continue;
    const owner = address.slice(at + 1);
    if (owner === rid || owner.startsWith(`${rid}.`)) return true;
  }
  return false;
}

/**
 * Does any field whose template starts with one of `prefixes` have an issue (a part or a row of a list included)? A folded
 * "Advanced" block opens when it does, so an error is never hidden behind it.
 */
export function useHasIssueUnder(prefixes: readonly string[]): boolean {
  const issues = useContext(IssuesContext);
  for (const address of issues.keys()) {
    const template = address.split('#')[0]!;
    if (prefixes.some((p) => template === p || template.startsWith(`${p}.`) || template.startsWith(`${p}[`))) return true;
  }
  return false;
}
