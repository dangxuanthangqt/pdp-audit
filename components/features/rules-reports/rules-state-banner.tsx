import { useTranslations } from 'next-intl';
import { RuleErrorsPanel } from '@/components/shell/rule-errors-panel';
import { Banner } from '@/components/shell/banner';
import { RuleProblemNotice } from '@/components/features/shared/rule-status';
import { RULES_EMPTY, RULES_STALE } from '@/lib/rules/rule-issue';
import type { RulesStateView } from './rules-page-state';

/**
 * The banner of the rules state on every Rules page (rules-page-state.ts): `stale` and `empty` show the sentence fixed
 * for Vi (`rules.state.message.<code>`; the Vietnamese one equals rulesImportBlock's, the page test compares them) with the
 * technical lines to copy; `invalid` is the app's rule problem notice;
 * `ok` shows nothing. `stale` pages still show every rule of the last good reading under it.
 */
export function RulesStateBanner({ state }: { state: RulesStateView }) {
  const t = useTranslations('rules.state');
  if (state.state === 'ok') return null;
  if (state.state === 'invalid') return <RuleProblemNotice status={{ ok: false, lines: state.technical }} />;
  const stale = state.state === 'stale';
  return (
    <Banner variant={stale ? 'warning' : 'error'} title={stale ? t('staleTitle') : t('emptyTitle')}>
      {t(`message.${stale ? RULES_STALE : RULES_EMPTY}`)}
      <RuleErrorsPanel lines={state.technical} className="mt-2" />
    </Banner>
  );
}
