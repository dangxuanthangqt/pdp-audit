import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { SUMMARY, SUMMARY_CHEVRON } from '@/components/features/listing/check-details';
import { formatInteger } from '@/i18n/format-integer';
import { cn } from '@/lib/ui/cn';
import { jobResultParts, type OdooValueWords } from '@/lib/ui/job-result';

/**
 * A finished job's result: the message, then the report lines in a preformatted block (the check-access report keeps
 * its columns; a line longer than the block wraps instead of scrolling sideways, R10). `collapsed` puts the lines behind a
 * "Chi tiết" disclosure with the rotating chevron (job history table). Renders nothing when the result says nothing.
 */
export function JobResultBlock({ result, collapsed = false }: { result: unknown; collapsed?: boolean }) {
  const t = useTranslations('common.jobResult');
  const odooWords: OdooValueWords = {
    heading: (total) => t('odooValues.heading', { shown: formatInteger(total) }),
    value: (v) => t('odooValues.value', { field: v.field, value: v.value, shown: formatInteger(v.products) }),
    more: (rest) => t('odooValues.more', { shown: formatInteger(rest) }),
  };
  const { message, reportLines, localLines } = jobResultParts(result, odooWords);
  const count = reportLines.length + localLines.length;
  if (!message && !count) return null;
  // Only the worker's report lines are English; the new-Odoo-values block is in the UI language, so it is not tagged.
  const pre = count ? (
    <pre className="max-h-80 overflow-y-auto rounded-xl bg-muted p-2 font-mono text-xs whitespace-pre-wrap text-foreground [overflow-wrap:anywhere]">
      {reportLines.length ? <span lang="en">{reportLines.join('\n')}</span> : null}
      {reportLines.length && localLines.length ? '\n' : null}
      {localLines.length ? <span>{localLines.join('\n')}</span> : null}
    </pre>
  ) : null;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      {message ? <p lang="en" className="wrap-anywhere text-foreground">{message}</p> : null}
      {pre && collapsed ? (
        // Same disclosure as the other "Chi tiết" toggles (check-details.tsx): chevron that turns while open.
        <details>
          <summary className={cn(SUMMARY, 'my-1 min-h-11 text-xs md:min-h-8')}>
            <ChevronRight aria-hidden="true" className={SUMMARY_CHEVRON} />
            {t('details', { n: count, shown: formatInteger(count) })}
          </summary>
          {pre}
        </details>
      ) : pre}
    </div>
  );
}
