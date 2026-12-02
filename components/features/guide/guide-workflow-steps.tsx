import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Panel } from '@/components/features/shared/panel';
import { GUIDE_SIDE_FLOWS, GUIDE_STEPS } from './guide-sections';
import { boldName, GuideLink, GuideTargetLink } from './guide-target-link';

/**
 * Rich-text tags for a step: the message opens with `<b>Bước N · …</b>`, which becomes the step's h3; every later `<b>` is a
 * UI name. next-intl calls the tag functions in message order, so the first call is the title.
 */
function stepTags() {
  let first = true;
  return {
    b: (chunks: ReactNode) => {
      if (!first) return boldName(chunks);
      first = false;
      return <h3 className="mb-1 block text-base font-semibold text-heading">{chunks}</h3>;
    },
  };
}

// One rhythm for steps and side flows; text-pretty keeps a lone last word from hanging on its own line (T10).
const ITEM = 'flex flex-col gap-3';
const TEXT = 'max-w-[72ch] text-sm/6 text-pretty';

/** (a) Daily workflow: an ordered list of steps 1–5, then the side flows. */
export async function GuideWorkflowSteps() {
  const t = await getTranslations('guide');
  const entry = await getTranslations('rulesEdit.entry');
  return (
    <Panel id="workflow" title={t('toc.workflow')}>
      <ol className="flex flex-col gap-6">
        {GUIDE_STEPS.map((step) => (
          <li key={step.id} data-step={step.id} className={ITEM}>
            <div className="flex flex-col gap-1">
              <div className={TEXT}>{t.rich(`workflow.${step.id}`, stepTags())}</div>
              {step.note ? <p className={`${TEXT} text-muted-foreground`}>{t.rich(`workflow.${step.note}`, { b: boldName })}</p> : null}
            </div>
            <GuideTargetLink to={step.to} />
          </li>
        ))}
      </ol>
      <h3 className="mt-4 text-base font-semibold text-heading">{t('workflow.sideTitle')}</h3>
      <ul className="flex flex-col gap-6">
        {GUIDE_SIDE_FLOWS.map((flow) => (
          <li key={flow.id} className={ITEM}>
            <p className={TEXT}>{t.rich(`workflow.side.${flow.id}`, { b: boldName })}</p>
            {'guidePage' in flow ? <GuideLink href={flow.guidePage} label={entry('ruleFile')} /> : <GuideTargetLink to={flow.to} />}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
