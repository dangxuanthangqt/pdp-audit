import { useTranslations } from 'next-intl';
import { formatInteger } from '@/i18n/format-integer';
import { percent } from './format';

interface ProgressBarProps {
  done: number;
  total: number;
  /** Accessible name, e.g. "Tiến độ Done của Christmas". */
  label: string;
}

/** Done / total with the numbers in text, so the bar is never the only signal. */
export function ProgressBar({ done, total, label }: ProgressBarProps) {
  const t = useTranslations('common.progress');
  const pct = percent(done, total);
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-valuetext={t('valueText', { done: formatInteger(done), total: formatInteger(total) })}
        className="h-2 w-20 overflow-hidden rounded-full bg-muted"
      >
        <span className="block h-full bg-status-pass" style={{ width: `${pct}%` }} />
      </span>
      <span className="num text-xs">
        {formatInteger(done)}/{formatInteger(total)}
      </span>
    </span>
  );
}
