import { useTranslations } from 'next-intl';
import { diffValueText } from './diff-view-model';

/** Past this many characters a value overflows its max-h-40 box, so only then the box takes Tab (to scroll by keyboard). */
const SCROLLS_AT = 400;

/** One side of a changed value, as written (`JSON.stringify`) in a scrollable box; an absent value says so in words. */
export function DiffValueCell({ value, label }: { value: unknown; label: string }) {
  const t = useTranslations('rules.history');
  const text = diffValueText(value);
  if (text === null) return <span className="text-sm text-muted-foreground">{t('noValue')}</span>;
  return (
    <pre
      lang="en"
      tabIndex={text.length > SCROLLS_AT ? 0 : undefined}
      aria-label={label}
      className="max-h-40 overflow-auto rounded-lg bg-item-hover p-2 font-mono text-xs whitespace-pre-wrap wrap-anywhere"
    >
      {text}
    </pre>
  );
}
