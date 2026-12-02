import { GuideLink } from '@/components/features/guide/guide-target-link';
import { RULES_IMPORT_ROUTE } from '@/components/features/rules-edit/rules-edit-routes';
import { Panel } from '@/components/features/shared/panel';
import { TEXT } from './rule-file-guide-layout';
import { guideRuleFileText } from './rule-file-guide-text';

const STEPS = ['step1', 'step2', 'step3', 'step4', 'step5', 'step6', 'step7'] as const;

/** §7: from a file to changed rules, in the order the screens come, with the names those screens really show. */
export async function RuleFileWorkflowSection() {
  const t = await guideRuleFileText();
  return (
    <Panel id="workflow" title={t.text('parts.workflow')}>
      <p className={TEXT}>{t.rich('workflow.intro')}</p>
      <ol className={`${TEXT} flex list-decimal flex-col gap-2 pl-5`}>
        {STEPS.map((step) => (
          <li key={step}>{t.rich(`workflow.${step}`)}</li>
        ))}
      </ol>
      <GuideLink href={RULES_IMPORT_ROUTE} label={t.app('rulesEdit.entry.import')} />
    </Panel>
  );
}
