import { JobLauncher } from '@/components/features/shared/job-launcher';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { Panel } from '@/components/features/shared/panel';
import { jobDisabledReason, readRuleStatus, RuleProblemNotice } from '@/components/features/shared/rule-status';
import { ActiveJobs } from '@/components/features/sources/active-jobs';
import { ImportHistory } from '@/components/features/sources/import-history';
import { JobHistory } from '@/components/features/sources/job-history';
import { loadSources } from '@/components/features/sources/load-sources';
import { OdooUploadForm } from '@/components/features/sources/odoo-upload-form';
import { RateLimitPanel } from '@/components/features/sources/rate-limit-panel';
import { ScanJobForm } from '@/components/features/sources/scan-job-form';
import { Banner } from '@/components/shell/banner';
import { PageHeader } from '@/components/shell/page-header';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Nguồn dữ liệu · Jobs' };

export default async function SourcesPage() {
  const loaded = await loadSources();
  const rules = readRuleStatus();
  const header = <PageHeader title="Nguồn dữ liệu · Jobs" description="Nạp file Odoo, làm mới catalog, quét collection và theo dõi các job." />;
  if (loaded.state !== 'ok') return <>{header}<RuleProblemNotice status={rules} /><LoadProblem problem={loaded} /></>;

  const { jobs, imports, rateLimits, rateLimitTotal } = loaded.data;
  const reason = jobDisabledReason(rules);
  const active = jobs.filter((j) => j.status === 'queued' || j.status === 'running').map((j) => j.id);
  return (
    <>
      {header}
      <RuleProblemNotice status={rules} />
      {rateLimitTotal ? (
        <Banner variant="warning" title={`lovepop.com đã chặn ${rateLimitTotal} lần (HTTP 429)`}>
          Lần gần nhất: <span className="num">{rateLimits[0]?.time.slice(0, 16).replace('T', ' ')}</span>. Xem log bên dưới và gửi cho IT.
        </Banner>
      ) : null}
      <ActiveJobs ids={active} />
      <Panel title="File Odoo" id="odoo-upload">
        <OdooUploadForm />
        <h3 className="mt-2 text-sm font-semibold text-heading">Lịch sử tải lên và kết quả kiểm tra</h3>
        <ImportHistory imports={imports} />
      </Panel>
      <Panel title="Chạy job" id="job-actions">
        {/* One column, three equal columns from xl (narrower, "Kiểm tra truy cập lovepop.com" would wrap inside its button): each launcher keeps its progress panel under its own button. */}
        <div className="grid grid-cols-1 items-start gap-3 xl:grid-cols-3">
          <JobLauncher type="catalog" label="Làm mới catalog" icon="catalog" variant="secondary" disabledReason={reason} />
          <JobLauncher type="holidays" label="Làm mới lịch lễ" icon="calendar" variant="secondary" disabledReason={reason} />
          <JobLauncher type="check-access" label="Kiểm tra truy cập lovepop.com" icon="access" variant="secondary" />
        </div>
        <ScanJobForm disabledReason={reason} />
      </Panel>
      <JobHistory jobs={jobs} />
      <RateLimitPanel entries={rateLimits} total={rateLimitTotal} />
    </>
  );
}
