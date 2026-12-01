import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { GroupTabsScroller } from '@/components/features/mismatches/group-tabs-scroller';
import { loadRuleShared } from '@/components/features/rules-reports/load-rule-standard';
import { RulesPageFrame, rulesTabClass } from '@/components/features/rules-reports/rules-section-tabs';
import { RulesStateBanner } from '@/components/features/rules-reports/rules-state-banner';
import { SharedUnitSection } from '@/components/features/rules-reports/shared-unit-section';
import { LoadProblem } from '@/components/features/shared/load-problem';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('rules');
  return { title: t('tabs.shared') };
}

/** /rules/shared: the 8 shared units in their fixed order, each a block with its keys anchored. */
export default async function RulesSharedPage() {
  const loaded = await loadRuleShared();
  if (loaded.state !== 'ok') return <RulesPageFrame current="shared"><LoadProblem problem={loaded} /></RulesPageFrame>;

  const { state, units } = loaded.data;
  const t = await getTranslations('rules');
  return (
    <RulesPageFrame current="shared">
      <RulesStateBanner state={state} />
      <GroupTabsScroller label={t('tabs.shared')}>
        {units.map((u) => (
          <Link key={u.name} href={`#${u.anchorId}`} className={rulesTabClass(false)}>{t(`labels.sharedUnit.${u.name}`)}</Link>
        ))}
      </GroupTabsScroller>
      {units.map((u) => <SharedUnitSection key={u.name} unit={u} />)}
    </RulesPageFrame>
  );
}
