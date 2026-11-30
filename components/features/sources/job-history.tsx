import { formatTimestamp } from '@/components/features/shared/format';
import { JobResultBlock } from '@/components/jobs/job-result-block';
import { Panel } from '@/components/features/shared/panel';
import { JobStatusBadge } from './job-status-badge';
import type { JobItem } from './load-sources';

const JOB_LABEL: Record<string, string> = {
  catalog: 'Làm mới catalog',
  check: 'Check lại collection',
  scan: 'Quét collection',
  season: 'Làm mới mùa',
  holidays: 'Làm mới lịch lễ',
  'check-access': 'Kiểm tra truy cập',
  'odoo-validate': 'Kiểm tra file Odoo',
  'odoo-load': 'Nạp file Odoo',
  'image-prepare': 'Chuẩn bị kiểm tra ảnh',
  'image-import': 'Nhập kết quả kiểm tra ảnh',
};

function duration(job: JobItem): string {
  if (!job.started_at || !job.finished_at) return '–';
  const seconds = Math.round((new Date(job.finished_at).getTime() - new Date(job.started_at).getTime()) / 1000);
  return Number.isFinite(seconds) ? `${seconds} giây` : '–';
}

export function JobHistory({ jobs }: { jobs: readonly JobItem[] }) {
  return (
    <Panel title="Lịch sử job" hint={`${jobs.length} job gần nhất`} id="job-history">
      {jobs.length ? (
        <div role="region" aria-label="Lịch sử job (cuộn ngang nếu thiếu chỗ)" tabIndex={0} className="relative overflow-x-auto">
          <table className="w-full min-w-[64rem] border-collapse text-sm">
            <caption className="sr-only">Các job gần nhất, mới nhất trước</caption>
            <thead>
              <tr className="border-b border-border-strong text-left font-heading text-xs text-foreground">
                <th scope="col" className="px-2 py-2">#</th>
                <th scope="col" className="px-2 py-2">Loại</th>
                <th scope="col" className="px-2 py-2">Trạng thái</th>
                <th scope="col" className="px-2 py-2">Tiến độ</th>
                <th scope="col" className="px-2 py-2">Tạo lúc</th>
                <th scope="col" className="px-2 py-2">Thời gian chạy</th>
                <th scope="col" className="px-2 py-2">Kết quả</th>
                <th scope="col" className="px-2 py-2">Lỗi</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.id} className="border-b border-border align-top">
                  <td className="num px-2 py-2">{j.id}</td>
                  <td className="px-2 py-2">{JOB_LABEL[j.type] ?? j.type}</td>
                  <td className="px-2 py-2"><JobStatusBadge status={j.status} /></td>
                  <td className="px-2 py-2 text-xs">
                    {j.progress_total ? <span className="num">{j.progress_current}/{j.progress_total}</span> : null}
                    {j.progress_message ? <span lang="en" className="block wrap-anywhere text-foreground-muted">{j.progress_message}</span> : null}
                  </td>
                  <td className="num px-2 py-2 text-xs">{formatTimestamp(j.created_at)}</td>
                  <td className="px-2 py-2 text-xs">{duration(j)}</td>
                  <td className="max-w-md px-2 py-2 text-xs"><JobResultBlock result={j.result} collapsed /></td>
                  <td lang="en" className="px-2 py-2 text-xs wrap-anywhere text-status-fail">{j.error ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-foreground-body">Chưa có job nào. Bấm một nút ở trên để bắt đầu.</p>
      )}
    </Panel>
  );
}
