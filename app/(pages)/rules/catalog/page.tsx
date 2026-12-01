import Link from 'next/link';
import { GroupTabsScroller } from '@/components/features/mismatches/group-tabs-scroller';
import { CATALOG_AREA_LABEL, RULES_TAB_LABEL } from '@/components/features/rules-reports/labels/rule-label-text-vi';
import { loadRuleCatalog } from '@/components/features/rules-reports/load-rule-standard';
import { RuleCatalogRuleCard } from '@/components/features/rules-reports/rule-catalog-rule-card';
import { RuleIssueLines } from '@/components/features/rules-reports/rule-issue-lines';
import { RulesPageFrame, rulesTabClass } from '@/components/features/rules-reports/rules-section-tabs';
import { RulesStateBanner } from '@/components/features/rules-reports/rules-state-banner';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { Panel } from '@/components/features/shared/panel';

export const dynamic = 'force-dynamic';
export const metadata = { title: RULES_TAB_LABEL.catalog };

const areaAnchor = (area: string) => `area-${area}`;

/** /rules/catalog: every catalog rule by area, anchored on its code; params link to their shared key. */
export default async function RulesCatalogPage() {
  const loaded = await loadRuleCatalog();
  if (loaded.state !== 'ok') return <RulesPageFrame current="catalog"><LoadProblem problem={loaded} /></RulesPageFrame>;

  const { state, areas, issues } = loaded.data;
  const shown = areas.filter((a) => a.rules.length > 0);
  return (
    <RulesPageFrame current="catalog">
      <RulesStateBanner state={state} />
      <GroupTabsScroller label={RULES_TAB_LABEL.catalog}>
        {shown.map((a) => (
          <Link key={a.area} href={`#${areaAnchor(a.area)}`} className={rulesTabClass(false)}>
            {CATALOG_AREA_LABEL[a.area]} <span className="num text-foreground/70">({a.rules.length})</span>
          </Link>
        ))}
      </GroupTabsScroller>
      <RuleIssueLines issues={issues} withUnit />
      {shown.map((a) => (
        <Panel key={a.area} id={areaAnchor(a.area)} className="scroll-mt-24" title={CATALOG_AREA_LABEL[a.area]} hint={`${a.rules.length} quy tắc`}>
          <div className="flex flex-col">
            {a.rules.map((r) => <RuleCatalogRuleCard key={r.id} rule={r} />)}
          </div>
        </Panel>
      ))}
    </RulesPageFrame>
  );
}
