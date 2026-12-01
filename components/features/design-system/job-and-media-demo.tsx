'use client';

import { JobProgress } from '@/components/jobs/job-progress';
import { JobResultBlock } from '@/components/jobs/job-result-block';
import { ProgressBar } from '@/components/features/shared/progress-bar';
import { ProductGallery } from '@/components/features/product-detail/product-gallery';
import type { JobFetcher, JobSnapshot } from '@/lib/ui/job-snapshot';
import { DemoCard, StateExample } from './design-system-section';

// Real JobProgress fed by a local fetcher (no request leaves the page): queued, running with a total, running without one.
// Finished jobs are shown through JobResultBlock directly, because a finished JobProgress also raises its toast.

const SNAPSHOTS: Record<string, JobSnapshot> = {
  queued: { id: 41, status: 'queued', progress_current: 0, progress_total: null, progress_message: null, error: null },
  counted: { id: 42, status: 'running', progress_current: 18, progress_total: 63, progress_message: null, error: null },
  open: { id: 43, status: 'running', progress_current: 0, progress_total: null, progress_message: null, error: null },
};
const fetchDemoJob: JobFetcher = async (jobId) => SNAPSHOTS[String(jobId)]!;
const RESULT = { summary: { htmlErrors: ['/products/traditions-of-christmas', '/products/classic-christmas-pack'] } };

// Product images of "12 Days of Christmas Pack" from the dev data (cdn.shopify.com, allowed by next.config.ts).
const IMAGES = [
  'https://cdn.shopify.com/s/files/1/0367/6021/files/VB18501.jpg?v=1794015826',
  'https://cdn.shopify.com/s/files/1/0367/6021/files/LP4279_Woodland_White_Christma_Cover_Overview_a33eb74c-1446-4ed2-896b-771fd020fd2f.jpg?v=1794015951',
  'https://cdn.shopify.com/s/files/1/0367/6021/files/LP4107_New_Classic_Truck_CoverOverview_13da667b-038d-4be9-b0fa-545fec09c862.jpg?v=1794015964',
];

export function JobProgressDemo() {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <DemoCard title="Job đang chờ và đang chạy">
        <StateExample label="Đang chờ worker" className="items-stretch">
          <JobProgress jobId="queued" fetchJob={fetchDemoJob} />
        </StateExample>
        <StateExample label="Đang chạy, biết tổng" className="items-stretch">
          <JobProgress jobId="counted" fetchJob={fetchDemoJob} />
        </StateExample>
        <StateExample label="Đang chạy, chưa biết tổng" className="items-stretch">
          <JobProgress jobId="open" fetchJob={fetchDemoJob} />
        </StateExample>
      </DemoCard>
      <DemoCard title="Kết quả job và thanh Done">
        <StateExample label="Kết quả, đầy đủ" className="items-stretch">
          <JobResultBlock result={RESULT} />
        </StateExample>
        <StateExample label="Kết quả, gập trong bảng lịch sử job" className="items-stretch">
          <JobResultBlock result={RESULT} collapsed />
        </StateExample>
        <StateExample label="Thanh Done của collection">
          <ProgressBar done={62} total={63} label="Tiến độ Done của Christmas" />
        </StateExample>
      </DemoCard>
    </div>
  );
}

export function LightboxDemo() {
  return (
    <DemoCard title="Ảnh sản phẩm: bấm một ảnh để mở ảnh lớn (Esc đóng, mũi tên trái phải chuyển ảnh)">
      <ProductGallery title="12 Days of Christmas Pack" images={IMAGES} thumbs={IMAGES} />
    </DemoCard>
  );
}
