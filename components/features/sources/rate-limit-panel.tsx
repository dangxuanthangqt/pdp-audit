import { Download } from 'lucide-react';
import { API } from '@/components/features/shared/api-client';
import { formatTimestamp } from '@/components/features/shared/format';
import { Panel } from '@/components/features/shared/panel';
import { ScrollFadeRegion } from '@/components/features/image-check/scroll-fade-region';
import { TABLE_TH } from '@/components/features/image-check/image-check-table-classes';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/ui/cn';
import type { RateLimitEntry } from './rate-limit-log';

const COLUMNS = ['Lúc', 'Mã', 'URL', 'server', 'cf-ray', 'retry-after', 'Nội dung trả về'] as const;
const TD = 'px-3 py-2';

/** Every HTTP 429 lovepop.com sent us (time, URL, Cloudflare headers): the evidence IT asks for. */
export function RateLimitPanel({ entries, total }: { entries: readonly RateLimitEntry[]; total: number }) {
  return (
    <Panel
      id="rate-limits"
      title="Log chặn 429"
      hint={total ? `${total} lần, hiện ${entries.length} gần nhất` : undefined}
      actions={
        total ? (
          <a href={API.rateLimitLog} download className={cn(buttonVariants({ variant: 'secondary', size: 'sm' }))}>
            <Download aria-hidden="true" />
            Tải log để gửi IT
          </a>
        ) : null
      }
    >
      {entries.length ? (
        <ScrollFadeRegion label="Log 429 (cuộn ngang nếu thiếu chỗ)">
          <table className="w-full min-w-[56rem] border-collapse text-xs">
            <caption className="sr-only">Các lần bị chặn 429, mới nhất trước</caption>
            <thead>
              <tr>
                {COLUMNS.map((c) => (
                  <th key={c} scope="col" className={`${TABLE_TH} text-left`}>{c}</th>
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
        <p className="text-sm text-foreground">Chưa có lần bị chặn nào.</p>
      )}
    </Panel>
  );
}
