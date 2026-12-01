import { useTranslations } from 'next-intl';
import { RULE_CHANGE_SOURCES, type RuleChangeSource } from '@/lib/rules/history/write-rule-change-set';

const isChangeSource = (s: string): s is RuleChangeSource => (RULE_CHANGE_SOURCES as readonly string[]).includes(s);

/** Words for a change set's source (`rules.labels.changeSource.*`); a source this build does not know is shown as written. */
export function useChangeSourceLabel(): (source: string) => string {
  const t = useTranslations('rules.labels.changeSource');
  return (source) => (isChangeSource(source) ? t(source) : source);
}
