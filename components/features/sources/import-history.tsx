import { CheckCircle2, XCircle } from 'lucide-react';
import { formatTimestamp } from '@/components/features/shared/format';
import type { OdooImportItem } from './load-sources';

/**
 * Upload history with the validation result: valid or rejected, row counts and every warning (English data from the
 * validator). One list split by hairlines (F3), not a framed box per upload; the verdict keeps icon + word.
 */
export function ImportHistory({ imports }: { imports: readonly OdooImportItem[] }) {
  if (!imports.length) return <p className="text-sm text-pretty text-foreground">Chưa có file Odoo nào được tải lên qua trang này.</p>;
  return (
    <ul className="flex flex-col divide-y divide-border">
      {imports.map((i) => {
        const valid = i.status === 'valid';
        const Icon = valid ? CheckCircle2 : XCircle;
        return (
          <li key={i.id} className="flex flex-col gap-1 py-3 text-sm first:pt-0 last:pb-0">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className={valid ? 'inline-flex items-center gap-1.5 font-medium text-status-pass' : 'inline-flex items-center gap-1.5 font-medium text-status-fail'}>
                <Icon aria-hidden="true" className="size-4" />
                {valid ? 'Hợp lệ' : 'Bị từ chối'}
              </span>
              <span className="num font-medium wrap-anywhere text-foreground">{i.original_name ?? `import #${i.id}`}</span>
              <span className="num text-xs text-muted-foreground">tải lúc {formatTimestamp(i.uploaded_at)}</span>
            </p>
            <p className="text-xs text-muted-foreground">
              {i.row_count !== null ? `${i.row_count.toLocaleString('en-US')} dòng` : ''}
              {i.active_online_count !== null ? ` · ${i.active_online_count.toLocaleString('en-US')} đang bán online` : ''}
              {i.export_date ? ` · xuất ngày ${i.export_date.slice(0, 10)}` : ''}
              {i.loaded_at ? ` · đã nạp ${formatTimestamp(i.loaded_at)}` : valid ? ' · chưa nạp' : ''}
            </p>
            {i.warnings.length ? (
              <ul lang="en" className="list-disc pl-5 text-xs text-status-manual">
                {i.warnings.map((w) => (
                  <li key={w} className="wrap-anywhere">{w}</li>
                ))}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
