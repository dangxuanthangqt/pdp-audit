import { Loader2 } from 'lucide-react';
import { Panel } from '@/components/features/shared/panel';
import { ProgressBar } from '@/components/features/shared/progress-bar';
import { Fact } from './step-panel';
import type { ImageCheckStatusState } from './use-image-check-status';

/** Image-check progress of the collection and each bubble: checked, still pending, and how many pending are sentiment sets. */
export function ProgressPanel({ status }: { status: ImageCheckStatusState }) {
  const { data, loading, error, reload } = status;
  const s = data?.status;
  return (
    <Panel title="Tiến độ kiểm tra ảnh" hint={s ? `${s.checked}/${s.products} sản phẩm đã check` : undefined} id="image-progress">
      {error ? (
        <p role="alert" className="text-sm font-semibold text-status-fail">
          Không đọc được tiến độ: {error}{' '}
          <button type="button" onClick={reload} className="inline-flex min-h-6 items-center underline">Thử lại</button>
        </p>
      ) : null}
      {!s && loading ? (
        <p role="status" className="flex items-center gap-2 text-sm text-foreground-muted">
          <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
          Đang đọc tiến độ…
        </p>
      ) : null}
      {s ? (
        <>
          <dl aria-label="Tổng tiến độ" className="flex flex-wrap gap-2">
            <Fact label="Đã check" value={s.checked} />
            <Fact label="Chờ check" value={s.pending} />
            <Fact label="Chờ check · sentiment" value={s.pending_sentiment} />
            <Fact label="Chờ check · khác" value={s.pending_other} />
          </dl>
          <div role="region" aria-label="Tiến độ theo collection (cuộn ngang nếu thiếu chỗ)" tabIndex={0} className="relative overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse text-sm">
              <caption className="sr-only">Tiến độ kiểm tra ảnh của collection và các bubble</caption>
              <thead>
                <tr className="border-b border-border-strong text-left font-heading text-xs text-foreground">
                  <th scope="col" className="px-2 py-2">Collection</th>
                  <th scope="col" className="px-2 py-2">Sản phẩm</th>
                  <th scope="col" className="px-2 py-2">Chờ check</th>
                  <th scope="col" className="px-2 py-2">Đã check</th>
                </tr>
              </thead>
              <tbody>
                {s.collections.map((c) => (
                  <tr key={c.handle} className="border-b border-border align-top">
                    <th scope="row" className="px-2 py-2 text-left font-semibold text-foreground">
                      {c.handle === s.collection ? 'Trang chính' : (c.label ?? c.handle)}
                      <span className="block font-normal text-foreground-muted"><code>{c.handle}</code></span>
                    </th>
                    {c.scanned ? (
                      <>
                        <td className="num px-2 py-2">{c.products}</td>
                        <td className="num px-2 py-2">{c.pending}</td>
                        <td className="px-2 py-2"><ProgressBar done={c.products - c.pending} total={c.products} label={`Đã check ảnh trong ${c.handle}`} /></td>
                      </>
                    ) : (
                      <td colSpan={3} className="px-2 py-2 text-foreground-muted">Chưa quét collection này, chưa biết có bao nhiêu sản phẩm.</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </Panel>
  );
}
