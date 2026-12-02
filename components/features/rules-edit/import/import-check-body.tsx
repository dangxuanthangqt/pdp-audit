'use client';

import { Download, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { Ref } from 'react';
import { Banner } from '@/components/shell/banner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatInteger } from '@/i18n/format-integer';
import type { CheckResult } from '../review/draft-api-types';
import { IssueList } from '../review/issue-list';
import { useIssueSentence } from '../review/issue-row';
import { buildIssueReport, localTimestamp, reportFileStem, saveTextFile } from '../review/issue-report-download';
import type { FlowPhase } from './import-flow-state';

/** The "Download error report" button: the report is built here from what the server answered and saved from memory. */
function ReportButton({ result, fileName }: { result: CheckResult; fileName: string }) {
  const t = useTranslations('rulesEdit.report');
  const tSeverity = useTranslations('rules.labels.issueSeverity');
  const sentence = useIssueSentence();

  function download() {
    const all = [...result.blocking, ...result.warnings];
    const text = buildIssueReport({
      title: t('title'),
      file: t('file', { name: fileName }),
      sha: result.file?.sha256 ? t('sha', { sha: result.file.sha256 }) : null,
      at: t('at', { time: localTimestamp(new Date()) }),
      totals: t('totals', {
        errors: result.blocking.length, errorsShown: formatInteger(result.blocking.length),
        warnings: result.warnings.length, warningsShown: formatInteger(result.warnings.length),
      }),
      issues: all.map((issue) => ({
        severityLabel: tSeverity(issue.severity),
        sentence: sentence(issue),
        whereLine: t('where', { where: issue.location.display }),
        technicalLine: t('technical', { line: issue.location.technical }),
      })),
    });
    saveTextFile(t('fileName', { name: reportFileStem(fileName) }), text);
  }

  return (
    <div>
      <Button variant="secondary" onClick={download}>
        <Download aria-hidden="true" />
        {t('download')}
      </Button>
    </div>
  );
}

interface ImportCheckBodyProps {
  phase: FlowPhase;
  result: CheckResult | null;
  fileName: string;
  /** The line the focus lands on once the check ends (errors found, or nothing to change). */
  focusRef: Ref<HTMLParagraphElement>;
}

/**
 * Step 2 while it matters: a skeleton while checking; with errors, the sentence "the file has N errors, nothing was
 * imported", the report button and the errors grouped by unit; with nothing to change, a calm notice. A valid file folds the
 * step to its pill (only warnings, which do not block, stay open).
 */
export function ImportCheckBody({ phase, result, fileName, focusRef }: ImportCheckBodyProps) {
  const t = useTranslations('rulesEdit');
  if (phase === 'checking') {
    return (
      <div className="flex flex-col gap-3">
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
          {t('picker.checking')}
        </p>
        <Skeleton className="h-16" />
      </div>
    );
  }
  if (!result) return null;
  if (phase === 'nothing') {
    return (
      <Banner variant="success" title={t('state.nothing')}>
        <p ref={focusRef} tabIndex={-1} className="outline-hidden">{t('check.nothing')}</p>
      </Banner>
    );
  }
  if (phase === 'invalid') {
    return (
      <div className="flex flex-col gap-3">
        <p ref={focusRef} tabIndex={-1} className="text-sm font-medium text-pretty text-heading outline-hidden">
          {t('check.errors', { n: result.blocking.length, shown: formatInteger(result.blocking.length) })}
        </p>
        {result.draftId !== null ? <p className="text-sm text-pretty text-muted-foreground">{t('check.rulesMoved')}</p> : null}
        <ReportButton result={result} fileName={fileName} />
        <IssueList errors={result.blocking} warnings={result.warnings} />
      </div>
    );
  }
  return result.warnings.length > 0 ? <IssueList errors={[]} warnings={result.warnings} /> : null;
}
