import { useTranslations } from 'next-intl';
import { formatInteger } from '@/i18n/format-integer';
import { jobResultView, type OdooValueWords } from '@/lib/ui/job-result';

/**
 * A finished job's result: the message, then the report lines in a preformatted block (the check-access report keeps
 * its columns; a line longer than the block wraps instead of scrolling sideways, R10). `collapsed` puts the lines behind a "Chi tiết" disclosure (job history table). Renders nothing when the
 * result says nothing.
 */
export function JobResultBlock({ result, collapsed = false }: { result: unknown; collapsed?: boolean }) {
  const t = useTranslations('common.jobResult');
  const odooWords: OdooValueWords = {
    heading: (total) => t('odooValues.heading', { shown: formatInteger(total) }),
    value: (v) => t('odooValues.value', { field: v.field, value: v.value, shown: formatInteger(v.products) }),
    more: (rest) => t('odooValues.more', { shown: formatInteger(rest) }),
  };
  const { message, lines } = jobResultView(result, odooWords);
  if (!message && !lines.length) return null;
  const pre = lines.length ? (
    <pre lang="en" className="max-h-80 overflow-y-auto rounded-xl bg-muted p-2 font-mono text-xs whitespace-pre-wrap text-foreground [overflow-wrap:anywhere]">{lines.join('\n')}</pre>
  ) : null;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      {message ? <p lang="en" className="wrap-anywhere text-foreground-body">{message}</p> : null}
      {pre && collapsed ? (
        <details>
          <summary className="min-h-11 cursor-pointer py-3 text-xs font-medium text-foreground hover:underline md:min-h-8 md:py-2">{t('details', { n: lines.length, shown: formatInteger(lines.length) })}</summary>
          {pre}
        </details>
      ) : pre}
    </div>
  );
}
