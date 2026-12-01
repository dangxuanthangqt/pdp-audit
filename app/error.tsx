'use client';

import { useTranslations } from 'next-intl';
import { RuleErrorsPanel } from '@/components/shell/rule-errors-panel';
import { Button } from '@/components/ui/button';

// A rule problem line, anchored at a line start so a stray ` › ` elsewhere is not one: `<unit> › <path>: <message>` or
// `<unit>: <message>` from the database rules (lib/rules/rule-issue.ts formatIssue; unit keys `rules`, `product-types/…`,
// `shared/…`, `catalog/…`, `compiled/…`), or the older `<file>.yaml: <key path>: <message>` from RuleFileError.
const RULE_ERROR = /^(?:(?:rules|(?:product-types|shared|catalog|compiled)\/[^\s›:]+)(?: › |: )|[\w./-]+\.ya?ml: )/m;

/**
 * Last-resort boundary for the whole app: shows the problem in the UI language plus the English detail, never a stack.
 * Next.js replaces the message of an error thrown while rendering a Server Component by a generic one in production
 * (only `digest` survives), so pages must not rely on throwing: they call `loadAllRules()` and render the returned
 * errors with RuleErrorsPanel. This boundary still catches everything else and the dev-mode message.
 */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('errors');
  const detail = error.message.trim();
  const isRuleError = RULE_ERROR.test(detail);
  return (
    // evon error-pages.md: inside the shell, no card, no big red icon (nothing for the user to fix by colour), centred text.
    // The detail panel keeps the wider column so the rule lines stay readable.
    <div role="alert" className="mx-auto flex w-full max-w-3xl flex-col items-center gap-3 pt-16 pb-16 text-center sm:pt-24">
      <h1 className="text-xl font-semibold text-heading">
        {isRuleError ? t('rules.noticeTitle') : t('app.title')}
      </h1>
      <p className="max-w-md text-sm text-pretty text-muted-foreground">
        {isRuleError ? t('app.rulesBody') : t('app.body')}
      </p>
      <RuleErrorsPanel lines={detail ? detail.split('\n') : []} className="w-full" />
      {error.digest ? (
        <p className="text-xs text-muted-foreground">{t.rich('app.digest', { digest: error.digest, num: (chunks) => <span className="num">{chunks}</span> })}</p>
      ) : null}
      <Button onClick={reset}>{t('app.retry')}</Button>
    </div>
  );
}
