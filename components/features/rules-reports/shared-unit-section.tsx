import { Panel } from '@/components/features/shared/panel';
import { DecisionLabel } from './decision-label';
import { SHARED_UNIT_HINT, SHARED_UNIT_LABEL } from './labels/rule-label-text-vi';
import { RecentRuleChanges } from './recent-rule-changes';
import { RuleIssueLines } from './rule-issue-lines';
import type { SharedUnitView } from './shared-units-view-model';
import { SharedValue } from './shared-value';

/**
 * One shared unit (`id=shared-<unit>`): each of its keys under its own anchor (`shared-<unit>--<key>`, the target of the
 * catalog's params), the key name as written, then its value; the unit's latest changes close the block.
 */
export function SharedUnitSection({ unit }: { unit: SharedUnitView }) {
  return (
    <Panel id={unit.anchorId} className="scroll-mt-24" title={SHARED_UNIT_LABEL[unit.name]} hint={SHARED_UNIT_HINT[unit.name]}>
      <RuleIssueLines issues={unit.issues} />
      <DecisionLabel decision={unit.decision} />
      {unit.fields.map((f) => (
        <div key={f.key} id={f.anchorId} className="flex scroll-mt-24 flex-col gap-1.5">
          <h3 lang="en" className="font-mono text-sm font-semibold text-heading">{f.key}</h3>
          <RuleIssueLines issues={f.issues} />
          <SharedValue value={f.value} label={`${unit.name} ${f.key}`} />
        </div>
      ))}
      <div className="border-t border-border pt-3">
        <RecentRuleChanges changes={unit.recentChanges} historyHref={unit.historyHref} linkLabel="Xem lịch sử" />
      </div>
    </Panel>
  );
}
