import { CheckCircle2, XCircle } from 'lucide-react';
import { formatTimestamp } from '@/components/features/shared/format';
import type { OdooImportItem } from './load-sources';

/** Upload history with the validation result: valid or rejected, row counts and every warning (English data from the validator). */
export function ImportHistory({ imports }: { imports: readonly OdooImportItem[] }) {
  if (!imports.length) return <p className="text-sm text-foreground-body">Chưa có file Odoo nào được tải lên qua trang này.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {imports.map((i) => {
        const valid = i.status === 'valid';
        const Icon = valid ? CheckCircle2 : XCircle;
        return (
          <li key={i.id} className="rounded-control border border-border p-3 text-sm">
            <p className="flex flex-wrap items-center gap-2">
              <span className={valid ? 'inline-flex items-center gap-1.5 font-semibold text-status-pass' : 'inline-flex items-center gap-1.5 font-semibold text-status-fail'}>
                <Icon aria-hidden="true" className="size-4" />
                {valid ? 'Hợp lệ' : 'Bị từ chối'}
              </span>
              <span className="num">{i.original_name ?? `import #${i.id}`}</span>
              <span className="text-xs text-foreground-muted">tải lúc {formatTimestamp(i.uploaded_at)}</span>
            </p>
            <p className="text-xs text-foreground-body">
              {i.row_count !== null ? `${i.row_count} dòng` : ''}
              {i.active_online_count !== null ? ` · ${i.active_online_count} đang bán online` : ''}
              {i.export_date ? ` · xuất ngày ${i.export_date.slice(0, 10)}` : ''}
              {i.loaded_at ? ` · đã nạp ${formatTimestamp(i.loaded_at)}` : valid ? ' · chưa nạp' : ''}
            </p>
            {i.warnings.length ? (
              <ul lang="en" className="mt-1 list-disc pl-5 text-xs text-status-manual">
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
