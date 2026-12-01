import { CheckCircle2, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { formatTimestamp } from '@/components/features/shared/format';
import { formatInteger } from '@/i18n/format-integer';
import type { OdooImportItem } from './load-sources';

const counted = (n: number) => ({ n, shown: formatInteger(n) });

/**
 * Upload history with the validation result: valid or rejected, row counts and every warning (English data from the
 * validator). One list split by hairlines (F3), not a framed box per upload; the verdict keeps icon + word.
 */
export function ImportHistory({ imports }: { imports: readonly OdooImportItem[] }) {
  const t = useTranslations('sources.imports');
  if (!imports.length) return <p className="text-sm text-pretty text-foreground">{t('empty')}</p>;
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
                {t(valid ? 'valid' : 'rejected')}
              </span>
              <span className="num font-medium wrap-anywhere text-foreground">{i.original_name ?? `import #${i.id}`}</span>
              <span className="num text-xs text-muted-foreground">{t('uploadedAt', { at: formatTimestamp(i.uploaded_at) })}</span>
            </p>
            <p className="text-xs text-muted-foreground">
              {i.row_count !== null ? t('rows', counted(i.row_count)) : ''}
              {i.active_online_count !== null ? ` · ${t('activeOnline', counted(i.active_online_count))}` : ''}
              {i.export_date ? ` · ${t('exportedOn', { day: i.export_date.slice(0, 10) })}` : ''}
              {i.loaded_at ? ` · ${t('loadedAt', { at: formatTimestamp(i.loaded_at) })}` : valid ? ` · ${t('notLoaded')}` : ''}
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
