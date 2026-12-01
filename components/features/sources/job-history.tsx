import { formatDuration, formatTimestamp } from '@/components/features/shared/format';
import { JobResultBlock } from '@/components/jobs/job-result-block';
import { Panel } from '@/components/features/shared/panel';
import { ScrollFadeRegion } from '@/components/features/image-check/scroll-fade-region';
import { TABLE_TH } from '@/components/features/image-check/image-check-table-classes';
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

/** The # column stays pinned while the table scrolls sideways (header above the pinned cells). */
const PIN_TH = `${TABLE_TH} sticky left-0 z-[2] text-right`;
const PIN_TD = 'num sticky left-0 z-[1] bg-surface px-3 py-2 text-right';
const TD = 'px-3 py-2';
const n = (value: number) => value.toLocaleString('en-US');

function duration(job: JobItem): string {
  if (!job.started_at || !job.finished_at) return '–';
  const seconds = Math.round((new Date(job.finished_at).getTime() - new Date(job.started_at).getTime()) / 1000);
  return Number.isFinite(seconds) ? formatDuration(seconds) : '–';
}

export function JobHistory({ jobs }: { jobs: readonly JobItem[] }) {
  return (
    <Panel title="Lịch sử job" hint={`${jobs.length} job gần nhất`} id="job-history">
      {jobs.length ? (
        <ScrollFadeRegion label="Lịch sử job (cuộn ngang nếu thiếu chỗ)">
          <table className="w-full min-w-[57.5rem] border-collapse text-sm">
            <caption className="sr-only">Các job gần nhất, mới nhất trước</caption>
            <thead>
              <tr>
                <th scope="col" className={PIN_TH}>#</th>
                <th scope="col" className={`${TABLE_TH} text-left`}>Loại</th>
                <th scope="col" className={`${TABLE_TH} text-left`}>Trạng thái</th>
                <th scope="col" className={`${TABLE_TH} text-left`}>Tiến độ</th>
                <th scope="col" className={`${TABLE_TH} text-left`}>Tạo lúc</th>
                <th scope="col" className={`${TABLE_TH} text-left`}>Thời gian chạy</th>
                <th scope="col" className={`${TABLE_TH} text-left`}>Kết quả</th>
                <th scope="col" className={`${TABLE_TH} text-left`}>Lỗi</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.id} className="border-b border-border align-top last:border-b-0">
                  <td className={PIN_TD}>{j.id}</td>
                  <td className={TD}>{JOB_LABEL[j.type] ?? j.type}</td>
                  <td className={TD}><JobStatusBadge status={j.status} /></td>
                  <td className={`${TD} min-w-32 text-xs`}>
                    {j.progress_total ? <span className="num whitespace-nowrap">{n(j.progress_current)}/{n(j.progress_total)}</span> : null}
                    {j.progress_message ? <span lang="en" className="block wrap-anywhere text-muted-foreground">{j.progress_message}</span> : null}
                  </td>
                  <td className={`num ${TD} text-xs whitespace-nowrap`}>{formatTimestamp(j.created_at)}</td>
                  <td className={`${TD} text-xs whitespace-nowrap`}>{duration(j)}</td>
                  <td className={`${TD} max-w-xs min-w-44 text-xs`}><JobResultBlock result={j.result} collapsed /></td>
                  <td lang="en" className={`${TD} max-w-xs min-w-36 text-xs wrap-anywhere text-status-fail`}>{j.error ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollFadeRegion>
      ) : (
        <p className="text-sm text-pretty text-foreground">Chưa có job nào. Bấm một nút ở trên để bắt đầu.</p>
      )}
    </Panel>
  );
}
