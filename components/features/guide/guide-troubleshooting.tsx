import { getTranslations } from 'next-intl/server';
import { Panel } from '@/components/features/shared/panel';
import { GUIDE_PROBLEMS } from './guide-sections';
import { boldName, GuideTargetLink } from './guide-target-link';

// Run-in label under a 384px card, its own aligned column from 384px (see below).
const LABEL = 'float-left clear-left mr-1.5 font-medium text-muted-foreground @sm:float-none @sm:mr-0';

/**
 * (d) Problems the reader can see in the app: "what you see" → "what to do", with a link to the page where it is handled.
 * A description list per problem. The label ("Thấy" / "Làm") is short, so it never gets a column of its own in a narrow
 * card: under a 384px card (description-list.md, @container) it runs in before its text, which wraps under it; from 384px
 * label and text are two aligned columns.
 */
export async function GuideTroubleshooting() {
  const t = await getTranslations('guide.problems');
  const toc = await getTranslations('guide.toc');
  return (
    <Panel id="troubleshooting" title={toc('troubleshooting')}>
      <ul className="flex flex-col divide-y divide-border">
        {GUIDE_PROBLEMS.map(({ id, to }) => (
          <li key={id} className="@container py-3 first:pt-0 last:pb-0">
            <dl className="max-w-[80ch] text-sm/6 text-pretty @sm:grid @sm:grid-cols-[auto_minmax(0,1fr)] @sm:gap-x-3 @sm:gap-y-1">
              <dt className={LABEL}>{t('seen')}</dt>
              <dd className="mb-1 @sm:mb-0">{t.rich(`${id}.seen`, { b: boldName })}</dd>
              <dt className={LABEL}>{t('action')}</dt>
              <dd>
                {t.rich(`${id}.action`, { b: boldName })}
                {to ? <div className="mt-1"><GuideTargetLink to={to} look="text" /></div> : null}
              </dd>
            </dl>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
