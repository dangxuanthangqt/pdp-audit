import { GuideTargetLink } from '@/components/features/guide/guide-target-link';
import { Block, TEXT } from '@/components/features/guide-rule-file/rule-file-guide-layout';
import { Panel } from '@/components/features/shared/panel';
import { howItWorksText } from './how-it-works-guide-text';

/** D1–D3 in the order the checks run them (docs/spec/04 §2–4). */
const ROWS = ['present', 'coverInside', 'spelling'] as const;

/** §6: the three description rows, then the image row graded outside the app's own checks. */
export async function HowItWorksDescriptionSection() {
  const t = await howItWorksText();
  return (
    <Panel id="description" title={t.text('parts.description')}>
      <p className={TEXT}>{t.rich('descriptionChecks.intro')}</p>
      <ul className={`${TEXT} flex list-disc flex-col gap-1.5 pl-5`}>
        {ROWS.map((row) => <li key={row}>{t.rich(`descriptionChecks.${row}`)}</li>)}
      </ul>
      <Block title={t.text('descriptionChecks.image.title')}>
        <p className={TEXT}>{t.rich('descriptionChecks.image.body')}</p>
      </Block>
      <GuideTargetLink to={{ href: '/image-check', section: 'imageCheck' }} />
    </Panel>
  );
}
