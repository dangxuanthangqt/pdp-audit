'use client';

import { Check, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { HELP_TOKENS } from '@/components/features/guide-rule-file/field-meaning-keys';

const SYMBOLS = ['name', 'number', 'optional'] as const;

/**
 * The three symbols of a name pattern, each with what it stands for, a pattern that uses it, a title that matches and one that
 * does not (plan 261202-2229 phase 10). Shown in the ⓘ of the pattern field. The words and examples are static messages;
 * tests/unit/rules-meaning/name-pattern-examples.test.ts matches each one with the checker's own function.
 */
export function NamePatternSymbols() {
  // The keys are fixed above and proved by the test, so they are plain strings here.
  const t = useTranslations('guideRuleFile.fieldHelp.patterns.symbols') as unknown as (key: string, values?: Record<string, string>) => string;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-medium text-muted-foreground">{t('title')}</p>
      <ul className="flex flex-col gap-2.5">
        {SYMBOLS.map((symbol) => (
          <li key={symbol} className="flex flex-col gap-1 rounded-lg bg-muted p-2.5">
            <p className="text-pretty">
              <code className="rounded bg-white px-1 font-mono text-xs">{t(`${symbol}.symbol`, HELP_TOKENS)}</code> {t(`${symbol}.means`)}
            </p>
            <code className="font-mono text-xs wrap-break-word">{t(`${symbol}.pattern`, HELP_TOKENS)}</code>
            <Example ok label={t('yesLabel')} titles={symbol === 'optional' ? [t(`${symbol}.yes`), t(`${symbol}.yesAlso`)] : [t(`${symbol}.yes`)]} />
            <Example ok={false} label={t('noLabel')} titles={[t(`${symbol}.no`)]} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Example({ ok, label, titles }: { ok: boolean; label: string; titles: string[] }) {
  const Icon = ok ? Check : X;
  return (
    <p className="flex items-start gap-1.5 text-xs">
      <Icon aria-hidden="true" className={`mt-0.5 size-3.5 shrink-0 ${ok ? 'text-status-pass' : 'text-status-fail'}`} />
      <span>
        <span className="sr-only">{label}: </span>
        {titles.map((title, i) => (
          <span key={title}>
            {i > 0 ? ', ' : ''}
            &quot;{title}&quot;
          </span>
        ))}
      </span>
    </p>
  );
}
