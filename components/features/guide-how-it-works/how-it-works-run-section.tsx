import { Block, TEXT } from '@/components/features/guide-rule-file/rule-file-guide-layout';
import { Panel } from '@/components/features/shared/panel';
import { howItWorksText } from './how-it-works-guide-text';
import { HowItWorksOverviewDiagram } from './how-it-works-overview-diagram';

/** The steps of one check task, in the order the worker runs them (docs/spec/README.md §5, 01 §2.4). */
const STEPS = ['step1', 'step2', 'step3', 'step4', 'step5'] as const;

/** §2: what one check does from the button to the saved results, and what never regrades on its own. */
export async function HowItWorksRunSection() {
  const t = await howItWorksText();
  return (
    <Panel id="run" title={t.text('parts.run')}>
      <p className={TEXT}>{t.rich('run.intro')}</p>
      <HowItWorksOverviewDiagram />
      <ol className={`${TEXT} flex list-decimal flex-col gap-2 pl-5`}>
        {STEPS.map((step) => (
          <li key={step}>{t.rich(`run.${step}`)}</li>
        ))}
      </ol>
      <Block title={t.text('run.notAuto.title')}>
        <p className={TEXT}>{t.rich('run.notAuto.body')}</p>
      </Block>
    </Panel>
  );
}
