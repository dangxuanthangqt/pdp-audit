import { CircleX, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/ui/cn';
import type { IssueView } from './rule-issue-view';

/**
 * Issues of a rule value, put under the cell they are about: icon + code + the check's English message. `withUnit` also
 * names the unit (a link to its page) for lists that mix units (the history page).
 */
export function RuleIssueLines({ issues, withUnit = false, className }: { issues: readonly IssueView[]; withUnit?: boolean; className?: string }) {
  if (!issues.length) return null;
  return (
    <ul className={cn('flex flex-col gap-1 text-xs', className)}>
      {issues.map((i, n) => {
        const Icon = i.severity === 'error' ? CircleX : TriangleAlert;
        const where = `${i.unit}${i.path ? ` › ${i.path}` : ''}`;
        return (
          <li key={`${i.code}-${i.path}-${n}`} className="flex items-start gap-1">
            <Icon aria-hidden="true" className={cn('mt-0.5 size-3.5 shrink-0', i.severity === 'error' ? 'text-status-fail' : 'text-status-manual')} />
            <span lang="en" className="min-w-0 wrap-anywhere">
              {withUnit ? (
                <>{i.href ? <Link href={i.href} className="font-mono underline underline-offset-4">{where}</Link> : <span className="font-mono">{where}</span>}{' — '}</>
              ) : (
                <code className="font-semibold">{i.code}</code>
              )}{' '}
              {i.message}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
