import { useTranslations } from 'next-intl';
import { durationParts, formatTimestamp, type DurationParts } from '@/components/features/shared/format';
import { JobResultBlock } from '@/components/jobs/job-result-block';
import { Panel } from '@/components/features/shared/panel';
import { ScrollFadeRegion } from '@/components/features/image-check/scroll-fade-region';
import { TABLE_TH } from '@/components/features/image-check/image-check-table-classes';
import { JobStatusBadge } from './job-status-badge';
import { formatInteger } from '@/i18n/format-integer';
import { isCancelledJob } from '@/lib/jobs/cancellable';
import { parseProgressDetail } from '@/lib/jobs/scan-progress-detail';
import type { JobItem } from './load-sources';

/** Job type -> its name `sources.jobTypes.<key>`; an unknown type is shown as stored. */
const JOB_TYPE_KEY = {
  catalog: 'catalog',
  check: 'check',
  scan: 'scan',
  season: 'season',
  holidays: 'holidays',
  'check-access': 'checkAccess',
  members: 'members',
  'odoo-validate': 'odooValidate',
  'odoo-load': 'odooLoad',
  'rules-impact': 'rulesImpact',
  'image-prepare': 'imagePrepare',
  'image-import': 'imageImport',
} as const;
const jobTypeKey = (type: string) => (Object.hasOwn(JOB_TYPE_KEY, type) ? JOB_TYPE_KEY[type as keyof typeof JOB_TYPE_KEY] : null);

/** The # column stays pinned while the table scrolls sideways (header above the pinned cells). */
const PIN_TH = `${TABLE_TH} sticky left-0 z-[2] text-right`;
const PIN_TD = 'num sticky left-0 z-[1] bg-surface px-3 py-2 text-right';
const TD = 'px-3 py-2';
const n = formatInteger;

/** Run time of a finished job, null while it has not started or ended. */
function duration(job: JobItem): DurationParts | null {
  if (!job.started_at || !job.finished_at) return null;
  const seconds = Math.round((new Date(job.finished_at).getTime() - new Date(job.started_at).getTime()) / 1000);
  return Number.isFinite(seconds) ? durationParts(seconds) : null;
}

export function JobHistory({ jobs }: { jobs: readonly JobItem[] }) {
  const t = useTranslations('sources');
  const tDetail = useTranslations('common.job.detail');
  const runTime = (job: JobItem) => {
    const parts = duration(job);
    return parts ? t(`duration.${parts.unit}`, parts.values) : '–';
  };
  /** A scan stopped or failed mid-loop leaves its JSON detail in progress_message: shown as "handle · Xong N", never raw. */
  const progressMessage = (message: string) => {
    const detail = parseProgressDetail(message);
    return detail
      ? <span className="block wrap-anywhere text-muted-foreground">{`${detail.handle} · ${tDetail('done', { shown: n(detail.done) })}`}</span>
      : <span lang="en" className="block wrap-anywhere text-muted-foreground">{message}</span>;
  };
  const typeName = (type: string) => {
    const key = jobTypeKey(type);
    return key ? t(`jobTypes.${key}`) : type;
  };
  return (
    <Panel title={t('history.title')} hint={t('history.count', { n: jobs.length, shown: formatInteger(jobs.length) })} id="job-history">
      {jobs.length ? (
        <ScrollFadeRegion label={t('history.region')}>
          <table className="w-full min-w-[57.5rem] border-collapse text-sm">
            <caption className="sr-only">{t('history.caption')}</caption>
            <thead>
              <tr>
                <th scope="col" className={PIN_TH}>#</th>
                {(['type', 'status', 'progress', 'createdAt', 'duration', 'result', 'error'] as const).map((c) => (
                  <th key={c} scope="col" className={`${TABLE_TH} text-left`}>{t(`history.columns.${c}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.id} className="border-b border-border align-top last:border-b-0">
                  <td className={PIN_TD}>{j.id}</td>
                  <td className={TD}>{typeName(j.type)}</td>
                  <td className={TD}><JobStatusBadge status={j.status} error={j.error} /></td>
                  <td className={`${TD} min-w-32 text-xs`}>
                    {j.progress_total ? <span className="num whitespace-nowrap">{n(j.progress_current)}/{n(j.progress_total)}</span> : null}
                    {j.progress_message ? progressMessage(j.progress_message) : null}
                  </td>
                  <td className={`num ${TD} text-xs whitespace-nowrap`}>{formatTimestamp(j.created_at)}</td>
                  <td className={`${TD} text-xs whitespace-nowrap`}>{runTime(j)}</td>
                  <td className={`${TD} max-w-xs min-w-44 text-xs`}><JobResultBlock result={j.result} collapsed /></td>
                  <td lang="en" className={`${TD} max-w-xs min-w-36 text-xs wrap-anywhere text-status-fail`}>{isCancelledJob(j) ? '' : (j.error ?? '')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollFadeRegion>
      ) : (
        <p className="text-sm text-pretty text-foreground">{t('history.empty')}</p>
      )}
    </Panel>
  );
}
