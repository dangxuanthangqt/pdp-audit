import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { GroupTabsScroller } from '@/components/features/mismatches/group-tabs-scroller';
import { loadRuleCatalog } from '@/components/features/rules-reports/load-rule-standard';
import { RuleCatalogRuleCard } from '@/components/features/rules-reports/rule-catalog-rule-card';
import { RuleIssueLines } from '@/components/features/rules-reports/rule-issue-lines';
import { RulesPageFrame, rulesTabClass } from '@/components/features/rules-reports/rules-section-tabs';
import { RulesStateBanner } from '@/components/features/rules-reports/rules-state-banner';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { Panel } from '@/components/features/shared/panel';
import { formatInteger } from '@/i18n/format-integer';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('rules');
  return { title: t('tabs.catalog') };
}

const areaAnchor = (area: string) => `area-${area}`;

/** /rules/catalog: every catalog rule by area, anchored on its code; params link to their shared key. */
export default async function RulesCatalogPage() {
  const loaded = await loadRuleCatalog();
  if (loaded.state !== 'ok') return <RulesPageFrame current="catalog"><LoadProblem problem={loaded} /></RulesPageFrame>;

  const { state, areas, issues, notesUnreadable, actor, today } = loaded.data;
  const shown = areas.filter((a) => a.rules.length > 0);
  const t = await getTranslations('rules');
  const num = (chunks: ReactNode) => <span className="num text-foreground/70">{chunks}</span>;
  return (
    <RulesPageFrame current="catalog">
      <RulesStateBanner state={state} />
      <GroupTabsScroller label={t('tabs.catalog')}>
        {shown.map((a) => (
          <Link key={a.area} href={`#${areaAnchor(a.area)}`} className={rulesTabClass(false)}>
            {t.rich('tabCount', { label: t(`labels.catalogArea.${a.area}`), shown: formatInteger(a.rules.length), num })}
          </Link>
        ))}
      </GroupTabsScroller>
      <RuleIssueLines issues={issues} withUnit />
      {shown.map((a) => (
        <Panel key={a.area} id={areaAnchor(a.area)} className="scroll-mt-24" title={t(`labels.catalogArea.${a.area}`)} hint={t('catalog.hint', { n: a.rules.length, shown: formatInteger(a.rules.length) })}>
          <div className="flex flex-col">
            {a.rules.map((r) => <RuleCatalogRuleCard key={r.id} rule={r} notesUnreadable={notesUnreadable} actor={actor} today={today} />)}
          </div>
        </Panel>
      ))}
    </RulesPageFrame>
  );
}
