'use client';

import { Panel } from '@/components/features/shared/panel';
import { IssueRow } from '../review/issue-row';
import type { IssueView } from '../review/draft-api-types';

/**
 * Issues the form cannot show under a field (no field for them) or that belong to another unit (a profile that uses a pattern
 * set just deleted, a catalog rule that reads a key just removed): one block, the rows of the review's issue list, each with a
 * chip that opens that unit in a new tab. `id` makes the block a named region.
 */
export function SharedUnitIssueBlock({ id, title, issues, anchor = false }: { id: string; title: string; issues: IssueView[]; anchor?: boolean }) {
  return (
    <Panel id={id} title={title}>
      <ul role={issues.some((i) => i.severity === 'error') ? 'alert' : undefined} tabIndex={anchor ? -1 : undefined} data-orphan-anchor={anchor ? '' : undefined} className="m-0 flex list-none flex-col p-0 outline-hidden">
        {issues.map((issue, i) => <IssueRow key={`${issue.unit}-${issue.code}-${issue.path}-${i}`} issue={issue} />)}
      </ul>
    </Panel>
  );
}
