import { Panel } from '@/components/features/shared/panel';
import { percent } from '@/components/features/shared/format';
import type { AccuracyRow } from '@/lib/image-check/feedback';
import { TABLE_NUM_TD, TABLE_ROW_TH, TABLE_TH } from './image-check-table-classes';
import { ScrollFadeRegion } from './scroll-fade-region';

// Short labels of the six checks, in the order of lib/views/image-row.ts IMAGE_CHECK_LABELS (not imported: that module reads the database).
const CHECK_COLUMNS = [
  ['product_type_match', 'Product type'], ['subject_match', 'Subject'], ['cover_text_match', 'Cover text'],
  ['inside_text_match', 'Inside text'], ['feature_claims', 'Feature claims'], ['wrong_images', 'Wrong images'],
] as const;

const n = (value: number) => value.toLocaleString('en-US');

/** How often the reviewer agreed with Claude Code, per prompt version (every Đúng/Sai ever given counts for the version it judged). */
export function AccuracyTable({ rows }: { rows: readonly AccuracyRow[] }) {
  return (
    <Panel title="Độ chính xác theo phiên bản prompt" hint="Từ các đánh giá Đúng/Sai trên trang sản phẩm" id="image-accuracy">
      {rows.length === 0 ? (
        <p className="text-sm text-pretty text-muted-foreground">Chưa có đánh giá Đúng/Sai nào. Mở một sản phẩm đã được kiểm tra ảnh và bấm Đúng hoặc Sai cho từng check.</p>
      ) : (
        <ScrollFadeRegion label="Độ chính xác theo phiên bản prompt (cuộn ngang nếu thiếu chỗ)">
          <table className="w-full min-w-4xl border-collapse text-sm">
            <caption className="sr-only">Số đánh giá Đúng và Sai mỗi phiên bản prompt, và theo từng check (đúng/sai)</caption>
            <thead>
              <tr>
                <th scope="col" className={`${TABLE_TH} sticky left-0 z-[2] text-left`}>Phiên bản prompt</th>
                <th scope="col" className={`${TABLE_TH} text-right`}>Đã đánh giá</th>
                <th scope="col" className={`${TABLE_TH} text-right`}>Đúng</th>
                <th scope="col" className={`${TABLE_TH} text-right`}>Sai</th>
                <th scope="col" className={`${TABLE_TH} text-right`}>Chính xác</th>
                {CHECK_COLUMNS.map(([key, label]) => <th key={key} scope="col" className={`${TABLE_TH} text-right`}><span lang="en">{label}</span> (đúng/sai)</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.prompt_version ?? 'none'} className="border-b border-border align-top last:border-b-0">
                  <th scope="row" className={`${TABLE_ROW_TH} max-w-[min(14rem,40vw)] text-pretty`}>
                    {r.prompt_version ? <code>{r.prompt_version}</code> : 'Không có phiên bản (kết quả nhập từ Python)'}
                  </th>
                  <td className={TABLE_NUM_TD}>{n(r.judged)}</td>
                  <td className={TABLE_NUM_TD}>{n(r.correct)}</td>
                  <td className={TABLE_NUM_TD}>{n(r.incorrect)}</td>
                  <td className={`${TABLE_NUM_TD} font-semibold`}>{percent(r.correct, r.judged)}%</td>
                  {CHECK_COLUMNS.map(([key]) => {
                    const c = r.by_check[key];
                    return <td key={key} className={TABLE_NUM_TD}>{c ? `${n(c.correct)}/${n(c.incorrect)}` : '–'}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollFadeRegion>
      )}
    </Panel>
  );
}
