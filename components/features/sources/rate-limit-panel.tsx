import { Download } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { API } from '@/components/features/shared/api-client';
import { formatTimestamp } from '@/components/features/shared/format';
import { Panel } from '@/components/features/shared/panel';
import { ScrollFadeRegion } from '@/components/features/image-check/scroll-fade-region';
import { TABLE_TH } from '@/components/features/image-check/image-check-table-classes';
import { buttonVariants } from '@/components/ui/button';
import { formatInteger } from '@/i18n/format-integer';
import { cn } from '@/lib/ui/cn';
import type { RateLimitEntry } from './rate-limit-log';

/** A translated column (`sources.rateLimits.columns.<key>`) or a response header name, shown as is. */
const COLUMNS = [{ key: 'time' }, { key: 'status' }, { key: 'url' }, { header: 'server' }, { header: 'cf-ray' }, { header: 'retry-after' }, { key: 'body' }] as const;
const TD = 'px-3 py-2';

/** Every HTTP 429 lovepop.com sent us (time, URL, Cloudflare headers): the evidence IT asks for. */
export function RateLimitPanel({ entries, total }: { entries: readonly RateLimitEntry[]; total: number }) {
  const t = useTranslations('sources.rateLimits');
  return (
    <Panel
      id="rate-limits"
      title={t('title')}
      hint={total ? t('hint', { n: total, shown: formatInteger(total), entries: formatInteger(entries.length) }) : undefined}
      actions={
        total ? (
          <a href={API.rateLimitLog} download className={cn(buttonVariants({ variant: 'secondary', size: 'sm' }))}>
            <Download aria-hidden="true" />
            {t('download')}
          </a>
        ) : null
      }
    >
      {entries.length ? (
        <ScrollFadeRegion label={t('region')}>
          <table className="w-full min-w-[56rem] border-collapse text-xs">
            <caption className="sr-only">{t('caption')}</caption>
            <thead>
              <tr>
                {COLUMNS.map((c) => (
                  <th key={'key' in c ? c.key : c.header} scope="col" className={`${TABLE_TH} text-left`}>{'key' in c ? t(`columns.${c.key}`) : c.header}</th>
                ))}
              </tr>
            </thead>
            <tbody lang="en">
              {entries.map((e) => (
                <tr key={`${e.time}|${e.url}|${e.cfRay}`} className="border-b border-border align-top last:border-b-0">
                  <td className={`num ${TD} whitespace-nowrap`}>{formatTimestamp(e.time)}</td>
                  <td className={`num ${TD}`}>{e.status}</td>
                  <td className={`num ${TD} min-w-48 wrap-anywhere`}>{e.url}</td>
                  <td className={TD}>{e.server}</td>
                  <td className={`num ${TD}`}>{e.cfRay}</td>
                  <td className={`num ${TD}`}>{e.retryAfter}</td>
                  <td className={`${TD} min-w-48 wrap-anywhere`}>{e.body}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollFadeRegion>
      ) : (
        <p className="text-sm text-foreground">{t('empty')}</p>
      )}
    </Panel>
  );
}
