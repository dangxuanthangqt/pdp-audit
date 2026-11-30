import { Download } from 'lucide-react';
import { API } from '@/components/features/shared/api-client';
import { formatTimestamp } from '@/components/features/shared/format';
import { Panel } from '@/components/features/shared/panel';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/ui/cn';
import type { RateLimitEntry } from './rate-limit-log';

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
        <div role="region" aria-label="Log 429 (cuộn ngang nếu thiếu chỗ)" tabIndex={0} className="relative overflow-x-auto">
          <table className="w-full min-w-[56rem] border-collapse text-xs">
            <caption className="sr-only">Các lần bị chặn 429, mới nhất trước</caption>
            <thead>
              <tr className="border-b border-border-strong text-left font-heading text-foreground">
                <th scope="col" className="px-2 py-2">Lúc</th>
                <th scope="col" className="px-2 py-2">Mã</th>
                <th scope="col" className="px-2 py-2">URL</th>
                <th scope="col" className="px-2 py-2">server</th>
                <th scope="col" className="px-2 py-2">cf-ray</th>
                <th scope="col" className="px-2 py-2">retry-after</th>
                <th scope="col" className="px-2 py-2">Nội dung trả về</th>
              </tr>
            </thead>
            <tbody lang="en">
              {entries.map((e) => (
                <tr key={`${e.time}|${e.url}|${e.cfRay}`} className="border-b border-border align-top">
                  <td className="num px-2 py-2">{formatTimestamp(e.time)}</td>
                  <td className="num px-2 py-2">{e.status}</td>
                  <td className="num px-2 py-2 wrap-anywhere">{e.url}</td>
                  <td className="px-2 py-2">{e.server}</td>
                  <td className="num px-2 py-2">{e.cfRay}</td>
                  <td className="num px-2 py-2">{e.retryAfter}</td>
                  <td className="px-2 py-2 wrap-anywhere">{e.body}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-foreground-body">Chưa có lần bị chặn nào.</p>
      )}
    </Panel>
  );
}
