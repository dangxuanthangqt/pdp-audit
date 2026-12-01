import Link from 'next/link';
import { GroupTabsScroller } from '@/components/features/mismatches/group-tabs-scroller';
import { RULES_TAB_LABEL, SHARED_UNIT_LABEL } from '@/components/features/rules-reports/labels/rule-label-text-vi';
import { loadRuleShared } from '@/components/features/rules-reports/load-rule-standard';
import { RulesPageFrame, rulesTabClass } from '@/components/features/rules-reports/rules-section-tabs';
import { RulesStateBanner } from '@/components/features/rules-reports/rules-state-banner';
import { SharedUnitSection } from '@/components/features/rules-reports/shared-unit-section';
import { LoadProblem } from '@/components/features/shared/load-problem';

export const dynamic = 'force-dynamic';
export const metadata = { title: RULES_TAB_LABEL.shared };

/** /rules/shared: the 8 shared units in their fixed order, each a block with its keys anchored. */
export default async function RulesSharedPage() {
  const loaded = await loadRuleShared();
  if (loaded.state !== 'ok') return <RulesPageFrame current="shared"><LoadProblem problem={loaded} /></RulesPageFrame>;

  const { state, units } = loaded.data;
  return (
    <RulesPageFrame current="shared">
      <RulesStateBanner state={state} />
      <GroupTabsScroller label={RULES_TAB_LABEL.shared}>
        {units.map((u) => (
          <Link key={u.name} href={`#${u.anchorId}`} className={rulesTabClass(false)}>{SHARED_UNIT_LABEL[u.name]}</Link>
        ))}
      </GroupTabsScroller>
      {units.map((u) => <SharedUnitSection key={u.name} unit={u} />)}
    </RulesPageFrame>
  );
}
