import { useTranslations } from 'next-intl';
import { formatInteger } from '@/i18n/format-integer';
import { parseProgressDetail } from '@/lib/jobs/scan-progress-detail';

interface JobDetailLineProps {
  /** `jobs.progress_message`: a scan's JSON detail (lib/jobs/scan-progress-detail.ts) or the plain text every other job writes. */
  message: string | null;
  /** Items per minute (lib/ui/job-eta.ts speedPerMin); shown with a scan's detail only. */
  speed?: number | null;
}

/**
 * The line(s) under a running job's bar. Fixed size on purpose (the progress text used to make the page jump): the area is two
 * text lines high whatever it holds and every line is cut with an ellipsis instead of wrapping. A scan detail fills both
 * lines (product · SKU · name · source, then the counters and speed); a plain message fills the first.
 */
export function JobDetailLine({ message, speed = null }: JobDetailLineProps) {
  const t = useTranslations('common.job.detail');
  const detail = parseProgressDetail(message);
  const first = detail
    ? [
        detail.handle,
        detail.sku,
        detail.title,
        detail.source ? t(`source.${detail.source}`) : null,
        detail.outcome === 'ok' ? null : t(detail.outcome === 'html_error' ? 'outcome.htmlError' : 'outcome.flashSale'),
      ].filter(Boolean).join(' · ')
    : (message ?? '');
  const second = detail
    ? [
        t('done', { shown: formatInteger(detail.done) }),
        t('errors', { shown: formatInteger(detail.errors) }),
        t('flashSale', { shown: formatInteger(detail.flash_sale) }),
        t('notInOdoo', { shown: formatInteger(detail.not_in_odoo) }),
        speed === null ? null : t('speed', { n: Math.max(1, Math.round(speed)), shown: formatInteger(Math.max(1, Math.round(speed))) }),
      ].filter(Boolean).join(' · ')
    : '';
  return (
    // w-0 + min-w-full: the line takes the width of its container and never its text's length, so a new product name each
    // poll cannot resize the button above it (the column was sized to the longest text before).
    <div className="flex min-h-10 w-0 min-w-full flex-col text-sm/5 text-muted-foreground">
      <p className="truncate" title={first}>
        {first}
      </p>
      <p className="truncate tabular-nums" title={second}>
        {second}
      </p>
    </div>
  );
}
