import { TEXT } from '@/components/features/guide-rule-file/rule-file-guide-layout';
import { Panel } from '@/components/features/shared/panel';
import { HowItWorksGateDiagram } from './how-it-works-gate-diagram';
import { howItWorksText } from './how-it-works-guide-text';
import { HowItWorksTable } from './how-it-works-table';

/** The pre-checks in the order the checks ask them; the first that matches decides (docs/spec/02 §3). */
const GATES = ['notAudited', 'flashSale', 'notInOdoo'] as const;

/** §3: the three questions asked before any comparison, then how an unknown Flash Sale state lowers a bad price result. */
export async function HowItWorksGateSection() {
  const t = await howItWorksText();
  return (
    <Panel id="gate" title={t.text('parts.gate')}>
      <p className={TEXT}>{t.rich('gate.intro')}</p>
      <HowItWorksGateDiagram />
      <HowItWorksTable
        caption={t.text('gate.caption')}
        head={[t.text('gate.head.question'), t.text('gate.head.result')]}
        rows={GATES.map((gate) => ({ id: gate, cells: [t.rich(`gate.${gate}.question`), t.rich(`gate.${gate}.result`)] }))}
      />
      <p className={TEXT}>{t.rich('gate.flashUnknown')}</p>
    </Panel>
  );
}
