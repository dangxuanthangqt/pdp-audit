import { ChevronRight, CircleX, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { SUMMARY, SUMMARY_CHEVRON } from '@/components/features/listing/check-details';
import { Panel } from '@/components/features/shared/panel';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/lib/ui/cn';
import type { IssueGroupView } from './rule-issue-view';
import { RuleIssueLines } from './rule-issue-lines';

/** Current blocking issues and warnings of the rules, one closed group per code (blocking first), each line linked to its unit. */
export function RuleIssuesPanel({ groups }: { groups: readonly IssueGroupView[] }) {
  const t = useTranslations('rules');
  const total = groups.reduce((n, g) => n + g.issues.length, 0);
  return (
    <Panel id="rule-issues" title={t('history.issuesTitle')} hint={String(total)}>
      {groups.length ? (
        <ul className="flex flex-col gap-2">
          {groups.map((g) => {
            const error = g.severity === 'error';
            const Icon = error ? CircleX : TriangleAlert;
            return (
              <li key={g.code} className="rounded-xl border border-border px-3 py-2">
                <details>
                  <summary className={cn(SUMMARY, 'flex-wrap text-foreground')}>
                    <ChevronRight aria-hidden="true" className={SUMMARY_CHEVRON} />
                    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-foreground/5 ring-inset', error ? 'bg-status-fail-bg text-status-fail' : 'bg-status-manual-bg text-status-manual')}>
                      <Icon aria-hidden="true" className="size-3.5" />
                      {t(`labels.issueSeverity.${g.severity}`)}
                    </span>
                    <code className="text-xs font-semibold">{g.code}</code>
                    <span className="num text-muted-foreground">{g.issues.length}</span>
                  </summary>
                  <RuleIssueLines issues={g.issues} withUnit className="mt-2 pl-5" />
                </details>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title={t('history.issuesEmpty')} />
      )}
    </Panel>
  );
}
