import { RuleErrorsPanel } from '@/components/shell/rule-errors-panel';
import { Banner } from '@/components/shell/banner';
import { RuleProblemNotice } from '@/components/features/shared/rule-status';
import { rulesImportBlock } from '@/lib/rules/import/rules-import-status';
import { RULES_EMPTY, RULES_STALE } from '@/lib/rules/rule-issue';
import { RULES_EMPTY_TITLE, RULES_STALE_TITLE } from './labels/rule-label-text-vi';
import type { RulesStateView } from './rules-page-state';

/**
 * The banner of the rules state on every Rules page (rules-page-state.ts): `stale` and `empty` show the sentence fixed
 * for Vi (rulesImportBlock, one source) with the technical lines to copy; `invalid` is the app's rule problem notice;
 * `ok` shows nothing. `stale` pages still show every rule of the last good reading under it.
 */
export function RulesStateBanner({ state }: { state: RulesStateView }) {
  if (state.state === 'ok') return null;
  if (state.state === 'invalid') return <RuleProblemNotice status={{ ok: false, lines: state.technical }} />;
  const stale = state.state === 'stale';
  return (
    <Banner variant={stale ? 'warning' : 'error'} title={stale ? RULES_STALE_TITLE : RULES_EMPTY_TITLE}>
      {rulesImportBlock(stale ? RULES_STALE : RULES_EMPTY, '').message}
      <RuleErrorsPanel lines={state.technical} className="mt-2" />
    </Banner>
  );
}
