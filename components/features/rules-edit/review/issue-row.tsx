'use client';

import { ArrowUpRight, Copy, CircleX, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { unitHref } from '@/components/features/rules-reports/rule-links';
import { Button } from '@/components/ui/button';
import { LINK_CHIP, LINK_CHIP_EXTERNAL } from '@/components/ui/link-chip-classes';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/ui/cn';
import type { IssueView } from './draft-api-types';

/** Icon + word + tone: the severity is never colour alone. */
export function SeverityPill({ severity }: { severity: IssueView['severity'] }) {
  const t = useTranslations('rules.labels.issueSeverity');
  const error = severity === 'error';
  const Icon = error ? CircleX : TriangleAlert;
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-foreground/5 ring-inset',
        error ? 'bg-status-fail-bg text-status-fail' : 'bg-status-manual-bg text-status-manual',
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {t(severity)}
    </span>
  );
}

/**
 * The sentence of an issue (a full message key from the API, e.g. `ruleIssues.zod.required`, with its values), in the UI
 * language. A client-side translator for any key: the server chose the key, the catalogs hold the words.
 */
export function useIssueSentence(): (issue: Pick<IssueView, 'sentence'>) => string {
  const t = useTranslations();
  return (issue) => (t as unknown as (key: string, values: Record<string, string>) => string)(issue.sentence.key, issue.sentence.params);
}

/**
 * One issue: its sentence in the app's language, where it is (`unit › path` in English, and the place in the file to find
 * in a text editor), and the technical line with a copy button. The link to the unit's Rules page opens in a new tab: the
 * same tab would lose the file being checked.
 */
export function IssueRow({ issue }: { issue: IssueView }) {
  const t = useTranslations('rulesEdit.issue');
  const { toast } = useToast();
  const sentence = useIssueSentence();
  const href = unitHref(issue.unit);
  const { display, filePointer, technical } = issue.location;

  async function copy() {
    try {
      await navigator.clipboard.writeText(technical);
      toast({ title: t('copied'), description: technical, variant: 'success' });
    } catch {
      toast({ title: t('copyFailed'), description: technical, variant: 'error' });
    }
  }

  return (
    <li className="flex min-w-0 flex-col gap-1.5 border-b border-border py-3 first:pt-1 last:border-b-0 last:pb-1">
      <p className="flex items-start gap-2 text-sm text-pretty text-foreground">
        <SeverityPill severity={issue.severity} />
        <span className="min-w-0">{sentence(issue)}</span>
      </p>
      <p className="text-xs wrap-anywhere text-muted-foreground">
        <span lang="en" className="font-mono">{display}</span>
        {filePointer ? <> · {t('inFile', { pointer: filePointer })}</> : null}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <p lang="en" className="min-w-0 flex-[1_1_16rem] font-mono text-xs wrap-anywhere text-muted-foreground">{technical}</p>
        <Button variant="secondary" size="sm" onClick={() => void copy()} aria-label={t('copyLabel', { where: display })}>
          <Copy aria-hidden="true" />
          {t('copy')}
        </Button>
        {href ? (
          <Link href={href} target="_blank" rel="noreferrer" className={cn(LINK_CHIP, LINK_CHIP_EXTERNAL)}>
            {t('open')}
            <ArrowUpRight aria-hidden="true" className="size-3" />
          </Link>
        ) : null}
      </div>
    </li>
  );
}
