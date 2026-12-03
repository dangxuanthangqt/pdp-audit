import { ArrowRight, RotateCcw } from 'lucide-react';
import { GuideTargetLink } from '@/components/features/guide/guide-target-link';
import { TEXT } from '@/components/features/guide-rule-file/rule-file-guide-layout';
import { Panel } from '@/components/features/shared/panel';
import { howItWorksText } from './how-it-works-guide-text';

const POINTS = ['mark', 'changed', 'ruleWrong', 'done', 'reopen'] as const;
/** The forward path of a product (docs/spec/05 §7); the way back from Done is the last line under it. */
const LIFECYCLE = ['unchecked', 'checked', 'reviewed', 'done'] as const;
const STAGE = 'rounded-full bg-item-hover px-3 py-1 text-sm font-medium text-heading';

/** §8: the reviewer's own verdict next to the app's status, Done and its automatic reopening, and the lifecycle in one line. */
export async function HowItWorksReviewSection() {
  const t = await howItWorksText();
  return (
    <Panel id="review" title={t.text('parts.review')}>
      <p className={TEXT}>{t.rich('review.intro')}</p>
      <ul className={`${TEXT} flex list-disc flex-col gap-1.5 pl-5`}>
        {POINTS.map((point) => <li key={point}>{t.rich(`review.${point}`)}</li>)}
      </ul>
      <figure className="flex flex-col gap-2">
        <figcaption className="text-sm font-semibold text-heading">{t.text('review.lifecycle.label')}</figcaption>
        <ol className="flex flex-wrap items-center gap-2">
          {LIFECYCLE.map((stage, i) => (
            <li key={stage} className="flex items-center gap-2">
              {i > 0 ? <ArrowRight aria-hidden="true" className="size-4 text-muted-foreground" /> : null}
              <span className={STAGE}>{t.text(`review.lifecycle.${stage}`)}</span>
            </li>
          ))}
        </ol>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <RotateCcw aria-hidden="true" className="size-4 shrink-0" />
          {t.text('review.lifecycle.reopened')}
        </p>
      </figure>
      <GuideTargetLink to={{ href: '/collections', section: 'collections' }} />
    </Panel>
  );
}
