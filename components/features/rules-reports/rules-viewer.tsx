import { CheckCircle2, ChevronRight, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { SUMMARY, SUMMARY_CHEVRON } from '@/components/features/listing/check-details';
import { formatTimestamp } from '@/components/features/shared/format';
import { RuleErrorsPanel } from '@/components/shell/rule-errors-panel';
import { cn } from '@/lib/ui/cn';
import type { RuleFileView } from './load-rules';

/**
 * Read-only view of the Python copies the rules are imported from (until the cutover): each file as stored, with its
 * edit time and whether it loads; a copy that does not load is open with its errors. Rules are never edited here.
 */
export function RulesViewer({ files }: { files: readonly RuleFileView[] }) {
  const t = useTranslations('rules');
  return (
    <ul className="flex flex-col divide-y divide-border">
      {files.map((f) => {
        const valid = f.errors.length === 0;
        const Icon = valid ? CheckCircle2 : XCircle;
        return (
          <li key={f.key} className="py-2 first:pt-0 last:pb-0">
            <details open={!valid}>
              <summary className={cn(SUMMARY, 'mx-0 flex-wrap gap-x-3 gap-y-1 px-0 text-foreground')}>
                <ChevronRight aria-hidden="true" className={SUMMARY_CHEVRON} />
                <span lang="en" className="font-mono font-semibold">{f.path}</span>
                <span className="font-normal text-pretty text-foreground/80">{t(`labels.sourceFilePurpose.${f.key}`)}</span>
                <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-foreground/5 ring-inset', valid ? 'bg-status-pass-bg text-status-pass' : 'bg-status-fail-bg text-status-fail')}>
                  <Icon aria-hidden="true" className="size-3.5" />
                  {valid ? t('sourceFiles.valid') : t('sourceFiles.invalid')}
                </span>
                <span className="text-xs font-normal text-muted-foreground">{t('sourceFiles.modified', { at: formatTimestamp(f.modified) || t('sourceFiles.modifiedUnknown') })}</span>
              </summary>
              <RuleErrorsPanel lines={f.errors} className="mt-2" />
              {f.text !== null ? (
                <pre lang="en" tabIndex={0} aria-label={t('sourceFiles.contentLabel', { path: f.path })} className="mt-2 max-h-96 overflow-auto rounded-xl bg-item-hover p-3 font-mono text-xs whitespace-pre-wrap wrap-anywhere">
                  {f.text}
                </pre>
              ) : null}
            </details>
          </li>
        );
      })}
    </ul>
  );
}
