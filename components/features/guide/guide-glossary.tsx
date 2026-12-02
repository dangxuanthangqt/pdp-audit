import { getTranslations } from 'next-intl/server';
import { Panel } from '@/components/features/shared/panel';
import { ReviewBadge } from '@/components/status/review-badge';
import { StatusBadge } from '@/components/status/status-badge';
import { GUIDE_OTHER_LABELS, GUIDE_REVIEWS, GUIDE_STATUSES } from './guide-sections';
import { boldName, GuideTargetLink } from './guide-target-link';

// One row rhythm for the three lists. Badge rows: the badge column fits the widest label ("Thiếu tham chiếu"), stacked on
// phones. A row whose name sits inside its sentence ("Có vấn đề") is one full-width line.
const LIST = 'flex flex-col divide-y divide-border';
const ROW = 'grid gap-1.5 py-2.5 first:pt-0 last:pb-0 sm:grid-cols-[9.5rem_minmax(0,1fr)] sm:gap-4';
const EXPLANATION = 'flex max-w-[72ch] flex-col items-start gap-1 text-sm/6 text-pretty';

/**
 * (c) What the labels mean. Result and review labels are the app's own badges (same icon, colour and text as in the tables);
 * the guide only adds the explanation. Other labels are named in bold inside their sentence. Plain lists (not <dl>): the
 * "Có vấn đề" row has its name inside the sentence, so it cannot be split into a term and a definition.
 */
export async function GuideGlossary() {
  const t = await getTranslations('guide');
  return (
    <Panel id="glossary" title={t('toc.glossary')}>
      <ul className={LIST}>
        {GUIDE_STATUSES.map(({ status, to }) => (
          <li key={status} className={ROW}>
            <span><StatusBadge status={status} size="sm" /></span>
            <span className={EXPLANATION}>
              <span>{t.rich(`glossary.status.${status}`, { b: boldName })}</span>
              {to ? <GuideTargetLink to={to} look="text" /> : null}
            </span>
          </li>
        ))}
        <li className="max-w-[72ch] py-2.5 text-sm/6 text-pretty last:pb-0">{t.rich('glossary.issues', { b: boldName })}</li>
      </ul>
      <ul className={`${LIST} border-t border-border pt-3`}>
        {GUIDE_REVIEWS.map((review) => (
          <li key={review} className={ROW}>
            <span><ReviewBadge status={review === 'none' ? null : review} /></span>
            <span className={EXPLANATION}>{t(`glossary.review.${review}`)}</span>
          </li>
        ))}
      </ul>
      <ul className={`${LIST} border-t border-border pt-3`}>
        {GUIDE_OTHER_LABELS.map(({ id, to }) => (
          <li key={id} className={`${EXPLANATION} py-2.5 first:pt-0 last:pb-0`}>
            <span>{t.rich(`glossary.${id}`, { b: boldName })}</span>
            {to ? <GuideTargetLink to={to} look="text" /> : null}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
