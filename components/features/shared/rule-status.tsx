import { useTranslations } from 'next-intl';
import { Banner } from '@/components/shell/banner';
import { RuleErrorsPanel } from '@/components/shell/rule-errors-panel';
import { loadAllRules, ruleErrorLines } from '@/lib/rules/load-all-rules';
import { RULES_INVALID_REASON } from './rules-invalid-reason';

/** Rule files are valid, or the `<file>: <key path>: <message>` lines that say what is wrong (never thrown). */
export type RuleStatus = { ok: true } | { ok: false; lines: string[] };

export function readRuleStatus(): RuleStatus {
  const result = loadAllRules();
  return result.ok ? { ok: true } : { ok: false, lines: ruleErrorLines(result.errors) };
}

/** The same status from `DataStatus.rules[].error` (the read model already ran `loadAllRules()`), one line per problem. */
export function ruleStatusFromData(rules: readonly { error?: string }[]): RuleStatus {
  const lines = rules.flatMap((r) => (r.error ? r.error.split('\n') : []));
  return lines.length ? { ok: false, lines } : { ok: true };
}

/** Why scan and check buttons are off while a rule file is invalid (scan/check jobs refuse to run anyway). */
export const jobDisabledReason = (status: RuleStatus): string | undefined => (status.ok ? undefined : RULES_INVALID_REASON);

/** Banner + the exact rule problems (one line per unit and key), shown instead of crashing the page. */
export function RuleProblemNotice({ status }: { status: RuleStatus }) {
  const t = useTranslations('errors.rules');
  if (status.ok) return null;
  return (
    <Banner variant="error" title={t('noticeTitle')}>
      {t('noticeBody')}
      <RuleErrorsPanel lines={status.lines} className="mt-2" />
    </Banner>
  );
}
