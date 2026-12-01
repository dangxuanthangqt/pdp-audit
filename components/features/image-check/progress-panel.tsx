import { Loader2 } from 'lucide-react';
import { Panel } from '@/components/features/shared/panel';
import { ProgressBar } from '@/components/features/shared/progress-bar';
import { TABLE_NUM_TD, TABLE_ROW_TH, TABLE_TH } from './image-check-table-classes';
import { ScrollFadeRegion } from './scroll-fade-region';
import { FACTS_CLASS, Fact } from './step-panel';
import type { ImageCheckStatusState } from './use-image-check-status';

const n = (value: number) => value.toLocaleString('en-US');

/** Image-check progress of the collection and each bubble: checked, still pending, and how many pending are sentiment sets. */
export function ProgressPanel({ status }: { status: ImageCheckStatusState }) {
  const { data, loading, error, reload } = status;
  const s = data?.status;
  return (
    <Panel title="Tiến độ kiểm tra ảnh" hint={s ? `${n(s.checked)}/${n(s.products)} sản phẩm đã check` : undefined} id="image-progress">
      {error ? (
        <p role="alert" className="text-sm font-semibold text-status-fail">
          Không đọc được tiến độ: {error}{' '}
          <button type="button" onClick={reload} className="inline-flex min-h-6 cursor-pointer items-center underline">Thử lại</button>
        </p>
      ) : null}
      {!s && loading ? (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
          Đang đọc tiến độ…
        </p>
      ) : null}
      {s ? (
        <>
          <dl aria-label="Tổng tiến độ" className={FACTS_CLASS}>
            <Fact label="Đã check" value={s.checked} />
            <Fact label="Chờ check" value={s.pending} />
            <Fact label="Chờ check · sentiment" value={s.pending_sentiment} />
            <Fact label="Chờ check · khác" value={s.pending_other} />
          </dl>
          <ScrollFadeRegion label="Tiến độ theo collection (cuộn ngang nếu thiếu chỗ)">
            <table className="w-full min-w-120 border-collapse text-sm">
              <caption className="sr-only">Tiến độ kiểm tra ảnh của collection và các bubble</caption>
              <thead>
                <tr>
                  <th scope="col" className={`${TABLE_TH} sticky left-0 z-[2] text-left`}>Collection</th>
                  <th scope="col" className={`${TABLE_TH} text-right`}>Sản phẩm</th>
                  <th scope="col" className={`${TABLE_TH} text-right`}>Chờ check</th>
                  <th scope="col" className={`${TABLE_TH} text-left`}>Đã check</th>
                </tr>
              </thead>
              <tbody>
                {s.collections.map((c) => (
                  <tr key={c.handle} className="border-b border-border align-top last:border-b-0">
                    <th scope="row" className={`${TABLE_ROW_TH} max-w-[min(18rem,45vw)] text-pretty`}>
                      {c.handle === s.collection ? 'Trang chính' : (c.label ?? c.handle)}
                      <span className="num block text-xs font-normal wrap-anywhere text-muted-foreground">{c.handle}</span>
                    </th>
                    {c.scanned ? (
                      <>
                        <td className={TABLE_NUM_TD}>{n(c.products)}</td>
                        <td className={TABLE_NUM_TD}>{n(c.pending)}</td>
                        <td className="px-3 py-2"><ProgressBar done={c.products - c.pending} total={c.products} label={`Đã check ảnh trong ${c.handle}`} /></td>
                      </>
                    ) : (
                      <td colSpan={3} className="px-3 py-2 text-pretty text-muted-foreground">Chưa quét collection này, chưa biết có bao nhiêu sản phẩm.</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollFadeRegion>
        </>
      ) : null}
    </Panel>
  );
}
