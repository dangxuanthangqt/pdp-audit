import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Panel } from '@/components/features/shared/panel';
import { guideScreenTitle } from './guide-screen-anchors';
import { GUIDE_SCREEN_PAGES } from './guide-screen-pages';
import type { GuideScreenSlug } from './guide-screen-spec-types';
import { GuideLink, GuideTargetLink } from './guide-target-link';

/**
 * "Xem thêm", generated from the flow order of phase 06 (never written in the texts): the guide pages before and after this
 * one, the real screen when it has no parameter, and the /guide overview. A description list: every row is a label + a link.
 * Under a 384px card (`@container`) the label sits above its link, so a long page name keeps the whole width; from 384px
 * label and link are two aligned columns (as "Khi gặp sự cố" on /guide).
 */
export async function GuideScreenRelatedLinks({ slug }: { slug: GuideScreenSlug }) {
  const t = await getTranslations('guide');
  const { previous, next, screen } = GUIDE_SCREEN_PAGES[slug];
  const rows: { id: string; label: string; link: ReactNode }[] = [];
  if (previous) rows.push({ id: 'previous', label: t('screenPage.related.previous'), link: <GuideLink href={`/guide/${previous}`} label={await guideScreenTitle(previous)} look="text" /> });
  if (next) rows.push({ id: 'next', label: t('screenPage.related.next'), link: <GuideLink href={`/guide/${next}`} label={await guideScreenTitle(next)} look="text" /> });
  if (screen) rows.push({ id: 'screen', label: t('screenPage.related.screen'), link: <GuideTargetLink to={screen} look="text" /> });
  rows.push({ id: 'overview', label: t('screenPage.related.overview'), link: <GuideLink href="/guide" label={t('title')} look="text" /> });
  return (
    <Panel id="related" title={t('screenPage.sections.related')}>
      <div className="@container">
        <dl className="flex flex-col gap-3 text-sm/6 @sm:grid @sm:grid-cols-[auto_minmax(0,1fr)] @sm:items-baseline @sm:gap-x-4 @sm:gap-y-2">
          {rows.map(({ id, label, link }) => (
            <div key={id} className="flex flex-col @sm:contents">
              <dt className="font-medium text-muted-foreground">{label}</dt>
              <dd>{link}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Panel>
  );
}
