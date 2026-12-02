'use client';

import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { SUMMARY, SUMMARY_CHEVRON } from '@/components/features/listing/check-details';
import { Button } from '@/components/ui/button';
import { formatInteger } from '@/i18n/format-integer';
import { cn } from '@/lib/ui/cn';
import type { IssueView } from './draft-api-types';
import { IssueRow } from './issue-row';

/** Past this many errors the list shows its first ones and asks before drawing the rest. */
export const ISSUES_SHOWN = 50;

const mono = (chunks: ReactNode) => <span lang="en" className="font-mono text-xs">{chunks}</span>;
const num = (chunks: ReactNode) => <span className="num font-normal text-muted-foreground">{chunks}</span>;

/** Issues grouped by unit, in the order the server sent them (a unit's first appearance). */
function groupByUnit(issues: readonly IssueView[]): [string, IssueView[]][] {
  const groups = new Map<string, IssueView[]>();
  for (const issue of issues) groups.set(issue.unit, [...(groups.get(issue.unit) ?? []), issue]);
  return [...groups];
}

/**
 * The errors of a refused file, one `<details>` per unit (the first open), each error a row. More than 50 shows the first
 * 50 and "Show N more errors". Warnings (they do not block) are a closed `<details>` under the errors.
 */
export function IssueList({ errors, warnings }: { errors: readonly IssueView[]; warnings: readonly IssueView[] }) {
  const t = useTranslations('rulesEdit.issue');
  const [all, setAll] = useState(false);
  const shown = all ? errors : errors.slice(0, ISSUES_SHOWN);
  const hidden = errors.length - shown.length;
  return (
    <div className="flex flex-col gap-3">
      {groupByUnit(shown).map(([unit, issues], index) => (
        <details key={unit} open={index === 0} className="rounded-xl border border-border px-3 py-2">
          <summary className={cn(SUMMARY, 'flex-wrap text-foreground')}>
            <ChevronRight aria-hidden="true" className={SUMMARY_CHEVRON} />
            <span>{t.rich('group', { unit, mono, shown: formatInteger(issues.length), num })}</span>
          </summary>
          <ul className="mt-2 flex flex-col">
            {issues.map((issue, i) => <IssueRow key={`${issue.code}-${issue.path}-${i}`} issue={issue} />)}
          </ul>
        </details>
      ))}
      {hidden > 0 ? (
        <Button variant="secondary" size="sm" className="w-fit" onClick={() => setAll(true)}>
          {t('more', { n: hidden, shown: formatInteger(hidden) })}
        </Button>
      ) : null}
      {warnings.length > 0 ? (
        <details className="rounded-xl border border-border px-3 py-2">
          <summary className={cn(SUMMARY, 'flex-wrap text-foreground')}>
            <ChevronRight aria-hidden="true" className={SUMMARY_CHEVRON} />
            {t('warnings', { n: warnings.length, shown: formatInteger(warnings.length) })}
          </summary>
          <ul className="mt-2 flex flex-col">
            {warnings.map((issue, i) => <IssueRow key={`${issue.code}-${issue.path}-${i}`} issue={issue} />)}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
