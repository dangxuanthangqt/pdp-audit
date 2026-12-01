import { useTranslations } from 'next-intl';
import { cn } from '@/lib/ui/cn';

interface RuleErrorsPanelProps {
  /** `<file>: <key path>: <message>` lines (ruleErrorLines in lib/rules/load-all-rules.ts, or DataStatus.rules[].error). */
  lines: readonly string[];
  className?: string;
}

/** Error detail is English data (file name, YAML key, validator message), so it is marked lang="en" inside the Vietnamese page. */
export function RuleErrorsPanel({ lines, className }: RuleErrorsPanelProps) {
  const t = useTranslations('errors.rules');
  if (!lines.length) return null;
  return (
    <pre
      lang="en"
      tabIndex={0}
      aria-label={t('detailsLabel')}
      className={cn('max-w-full overflow-auto rounded-card border border-border bg-muted p-3 text-left font-mono text-xs whitespace-pre-wrap wrap-anywhere', className)}
    >
      {lines.join('\n')}
    </pre>
  );
}
