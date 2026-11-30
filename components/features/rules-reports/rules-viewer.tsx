import { CheckCircle2, XCircle } from 'lucide-react';
import { formatTimestamp } from '@/components/features/shared/format';
import { RuleErrorsPanel } from '@/components/shell/rule-errors-panel';
import type { RuleFileView } from './load-rules';

const PURPOSE: Record<RuleFileView['key'], string> = {
  retailPrices: 'Giá bán chuẩn theo configuration, kích thước, license',
  bundlePrices: 'Giá bundle / sentiment set',
  namingRules: 'Quy tắc đặt tên sản phẩm',
  descriptionRules: 'Quy tắc mô tả (Cover / Inside)',
  settings: 'Ngưỡng chung (SKU cũ, wreath mới)',
  recipientAliases: 'Tên gọi khác của người nhận',
  odooColumns: 'Cột trong file Odoo',
  seasons: 'Dịp, từ khóa collection, nguồn ngày lễ',
  collectionChildren: 'Bubble nhập tay khi chưa đọc được trang',
};

/** Read-only view of each YAML as stored, with its edit time and schema result. Rules are changed in the files, not here. */
export function RulesViewer({ files }: { files: readonly RuleFileView[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {files.map((f) => {
        const valid = f.errors.length === 0;
        const Icon = valid ? CheckCircle2 : XCircle;
        return (
          <li key={f.key} className="rounded-card border border-border bg-card p-4">
            <details open={!valid}>
              <summary className="flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1">
                <span className="num font-semibold text-foreground">{f.path}</span>
                <span className="text-sm">{PURPOSE[f.key]}</span>
                <span className={valid ? 'inline-flex items-center gap-1 text-sm font-semibold text-status-pass' : 'inline-flex items-center gap-1 text-sm font-semibold text-status-fail'}>
                  <Icon aria-hidden="true" className="size-4" />
                  {valid ? 'Hợp lệ' : 'Sai định dạng'}
                </span>
                <span className="text-xs text-foreground-muted">sửa lần cuối {formatTimestamp(f.modified) || 'không rõ'}</span>
              </summary>
              <RuleErrorsPanel lines={f.errors} className="mt-2" />
              {f.text !== null ? (
                <pre lang="en" tabIndex={0} aria-label={`Nội dung ${f.path} (chỉ đọc)`} className="mt-2 max-h-96 overflow-auto rounded-card border border-border bg-muted p-3 font-mono text-xs whitespace-pre-wrap wrap-anywhere">
                  {f.text}
                </pre>
              ) : null}
            </details>
          </li>
        );
      })}
    </ul>
  );
}
