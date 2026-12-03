import { GuideTargetLink } from '@/components/features/guide/guide-target-link';
import { TEXT } from '@/components/features/guide-rule-file/rule-file-guide-layout';
import { Panel } from '@/components/features/shared/panel';
import { howItWorksText } from './how-it-works-guide-text';
import { HowItWorksLifecycleDiagram } from './how-it-works-lifecycle-diagram';

const POINTS = ['mark', 'changed', 'ruleWrong', 'done', 'reopen'] as const;

/** §8: the reviewer's own verdict next to the app's status, Done and its automatic reopening, and the lifecycle as a picture. */
export async function HowItWorksReviewSection() {
  const t = await howItWorksText();
  return (
    <Panel id="review" title={t.text('parts.review')}>
      <p className={TEXT}>{t.rich('review.intro')}</p>
      <ul className={`${TEXT} flex list-disc flex-col gap-1.5 pl-5`}>
        {POINTS.map((point) => <li key={point}>{t.rich(`review.${point}`)}</li>)}
      </ul>
      <HowItWorksLifecycleDiagram />
      <GuideTargetLink to={{ href: '/collections', section: 'collections' }} />
    </Panel>
  );
}
