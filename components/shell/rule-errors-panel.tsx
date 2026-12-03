import { useTranslations } from 'next-intl';
import { cn } from '@/lib/ui/cn';
import { CopyTextButton } from './copy-text-button';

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
    <div className={cn('flex max-w-full flex-col gap-2', className)}>
      <pre
        lang="en"
        tabIndex={0}
        aria-label={t('detailsLabel')}
        className="max-w-full overflow-auto rounded-card border border-border bg-muted p-3 text-left font-mono text-xs whitespace-pre-wrap wrap-anywhere"
      >
        {lines.join('\n')}
      </pre>
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-left">
        <CopyTextButton text={lines.join('\n')} />
        <p className="min-w-0 flex-1 basis-60 text-sm text-pretty">{t('sendHint')}</p>
      </div>
    </div>
  );
}
