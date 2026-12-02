import { Pencil } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { sharedUnitEditHref } from '@/components/features/rules-edit/rules-edit-routes';
import { Panel } from '@/components/features/shared/panel';
import { buttonVariants } from '@/components/ui/button';
import type { SharedUnitName } from '@/lib/rules/standard/schemas-shared';
import { DecisionLabel } from './decision-label';
import { RecentRuleChanges } from './recent-rule-changes';
import { RuleIssueLines } from './rule-issue-lines';
import type { SharedUnitView } from './shared-units-view-model';
import { SharedValue } from './shared-value';

/** Hint beside a shared unit's title: the purpose of the original rule file it came from, where there is one. */
const UNIT_SOURCE_FILE = {
  thresholds: 'settings',
  naming: 'namingRules',
  recipients: 'recipientAliases',
  'odoo-columns': 'odooColumns',
  seasons: 'seasons',
  'collection-children': 'collectionChildren',
} as const satisfies Partial<Record<SharedUnitName, string>>;

/**
 * One shared unit (`id=shared-<unit>`): each of its keys under its own anchor (`shared-<unit>--<key>`, the target of the
 * catalog's params), the key name as written, then its value; the unit's latest changes close the block.
 */
export function SharedUnitSection({ unit }: { unit: SharedUnitView }) {
  const t = useTranslations('rules');
  const tEdit = useTranslations('rulesSharedEdit.entry');
  const sourceFile = unit.name in UNIT_SOURCE_FILE ? UNIT_SOURCE_FILE[unit.name as keyof typeof UNIT_SOURCE_FILE] : null;
  const groupName = t(`labels.sharedUnit.${unit.name}`);
  const hint = sourceFile ? t(`labels.sourceFilePurpose.${sourceFile}`) : undefined;
  return (
    <Panel id={unit.anchorId} className="scroll-mt-24" title={groupName} hint={hint}
      actions={(
        <Link href={sharedUnitEditHref(unit.name)} className={buttonVariants({ variant: 'secondary', size: 'sm' })} aria-label={tEdit('editLabel', { name: groupName })}>
          <Pencil aria-hidden="true" />
          {tEdit('edit')}
        </Link>
      )}
    >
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
        <RecentRuleChanges changes={unit.recentChanges} historyHref={unit.historyHref} linkLabel={t('shared.historyLink')} />
      </div>
    </Panel>
  );
}
