import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { JobLauncher } from '@/components/features/shared/job-launcher';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { Panel } from '@/components/features/shared/panel';
import { jobDisabledReason, readRuleStatus, RuleProblemNotice } from '@/components/features/shared/rule-status';
import { loadOdooPreview } from '@/components/features/odoo-data/load-odoo-data';
import { OdooDataPreview } from '@/components/features/odoo-data/odoo-data-preview';
import { ActiveJobs } from '@/components/features/sources/active-jobs';
import { ImportHistory } from '@/components/features/sources/import-history';
import { JobHistory } from '@/components/features/sources/job-history';
import { loadSources } from '@/components/features/sources/load-sources';
import { OdooUploadForm } from '@/components/features/sources/odoo-upload-form';
import { RateLimitPanel } from '@/components/features/sources/rate-limit-panel';
import { ScanJobForm } from '@/components/features/sources/scan-job-form';
import { Banner } from '@/components/shell/banner';
import { PageHeader } from '@/components/shell/page-header';
import { formatInteger } from '@/i18n/format-integer';

/** Products listed under the upload history; the rest is one click away on /sources/odoo. */
const PREVIEW_ROWS = 8;

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('sources');
  return { title: t('title') };
}

export default async function SourcesPage() {
  const [loaded, preview] = await Promise.all([loadSources(), loadOdooPreview(PREVIEW_ROWS)]);
  const rules = readRuleStatus();
  const t = await getTranslations('sources');
  const header = <PageHeader title={t('title')} description={t('description')} />;
  if (loaded.state !== 'ok') return <>{header}<RuleProblemNotice status={rules} /><LoadProblem problem={loaded} /></>;

  const { jobs, imports, rateLimits, rateLimitTotal } = loaded.data;
  const reason = jobDisabledReason(rules);
  const active = jobs.filter((j) => j.status === 'queued' || j.status === 'running').map((j) => j.id);
  return (
    <>
      {header}
      <RuleProblemNotice status={rules} />
      {rateLimitTotal ? (
        <Banner variant="warning" title={t('blocked.title', { n: rateLimitTotal, shown: formatInteger(rateLimitTotal) })}>
          {t.rich('blocked.body', {
            at: rateLimits[0]?.time.slice(0, 16).replace('T', ' ') ?? '',
            num: (chunks) => <span className="num">{chunks}</span>,
          })}
        </Banner>
      ) : null}
      <ActiveJobs ids={active} />
      <Panel title={t('odoo.title')} id="odoo-upload">
        <OdooUploadForm />
        <h3 className="mt-2 text-sm font-semibold text-heading">{t('odoo.historyTitle')}</h3>
        <ImportHistory imports={imports} />
        <h3 id="odoo-data" className="mt-2 scroll-mt-20 text-sm font-semibold text-heading">{t('odooData.preview.title')}</h3>
        {preview.state === 'ok' ? <OdooDataPreview preview={preview.data} /> : <LoadProblem problem={preview} />}
      </Panel>
      <Panel title={t('jobs.title')} id="job-actions">
        {/* One column, three equal columns from xl (narrower, "Kiểm tra truy cập lovepop.com" would wrap inside its button): each launcher keeps its progress panel under its own button. */}
        <div className="grid grid-cols-1 items-start gap-3 xl:grid-cols-3">
          <JobLauncher type="catalog" label={t('jobs.refreshCatalog')} hint={t('jobs.hint.catalog')} icon="catalog" variant="secondary" disabledReason={reason} />
          <JobLauncher type="holidays" label={t('jobs.refreshHolidays')} hint={t('jobs.hint.holidays')} icon="calendar" variant="secondary" disabledReason={reason} />
          <JobLauncher type="check-access" label={t('jobs.checkAccess')} hint={t('jobs.hint.access')} icon="access" variant="secondary" />
        </div>
        <ScanJobForm disabledReason={reason} />
      </Panel>
      <JobHistory jobs={jobs} />
      <RateLimitPanel entries={rateLimits} total={rateLimitTotal} />
    </>
  );
}
