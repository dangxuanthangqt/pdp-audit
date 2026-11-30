import { Panel } from '@/components/features/shared/panel';
import { percent } from '@/components/features/shared/format';
import type { AccuracyRow } from '@/lib/image-check/feedback';

// Short labels of the six checks, in the order of lib/views/image-row.ts IMAGE_CHECK_LABELS (not imported: that module reads the database).
const CHECK_COLUMNS = [
  ['product_type_match', 'Product type'], ['subject_match', 'Subject'], ['cover_text_match', 'Cover text'],
  ['inside_text_match', 'Inside text'], ['feature_claims', 'Feature claims'], ['wrong_images', 'Wrong images'],
] as const;

/** How often the reviewer agreed with Claude Code, per prompt version (every Đúng/Sai ever given counts for the version it judged). */
export function AccuracyTable({ rows }: { rows: readonly AccuracyRow[] }) {
  return (
    <Panel title="Độ chính xác theo phiên bản prompt" hint="Từ các đánh giá Đúng/Sai trên trang sản phẩm" id="image-accuracy">
      {rows.length === 0 ? (
        <p className="text-sm text-foreground-body">Chưa có đánh giá Đúng/Sai nào. Mở một sản phẩm đã được kiểm tra ảnh và bấm Đúng hoặc Sai cho từng check.</p>
      ) : (
        <div role="region" aria-label="Độ chính xác theo phiên bản prompt (cuộn ngang nếu thiếu chỗ)" tabIndex={0} className="relative overflow-x-auto">
          <table className="w-full min-w-[56rem] border-collapse text-sm">
            <caption className="sr-only">Số đánh giá Đúng và Sai mỗi phiên bản prompt, và theo từng check (đúng/sai)</caption>
            <thead>
              <tr className="border-b border-border-strong text-left font-heading text-xs text-foreground">
                <th scope="col" className="px-2 py-2">Phiên bản prompt</th>
                <th scope="col" className="px-2 py-2">Đã đánh giá</th>
                <th scope="col" className="px-2 py-2">Đúng</th>
                <th scope="col" className="px-2 py-2">Sai</th>
                <th scope="col" className="px-2 py-2">Chính xác</th>
                {CHECK_COLUMNS.map(([key, label]) => <th key={key} scope="col" className="px-2 py-2"><span lang="en">{label}</span> (đúng/sai)</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.prompt_version ?? 'none'} className="border-b border-border align-top">
                  <th scope="row" className="px-2 py-2 text-left font-semibold text-foreground">
                    {r.prompt_version ? <code>{r.prompt_version}</code> : 'Không có phiên bản (kết quả nhập từ Python)'}
                  </th>
                  <td className="num px-2 py-2">{r.judged}</td>
                  <td className="num px-2 py-2">{r.correct}</td>
                  <td className="num px-2 py-2">{r.incorrect}</td>
                  <td className="num px-2 py-2 font-semibold">{percent(r.correct, r.judged)}%</td>
                  {CHECK_COLUMNS.map(([key]) => {
                    const c = r.by_check[key];
                    return <td key={key} className="num px-2 py-2">{c ? `${c.correct}/${c.incorrect}` : '–'}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
