import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Panel } from '@/components/features/shared/panel';
import { appRouteTarget } from './guide-screen-anchors';
import { GUIDE_SCREENS } from './guide-sections';
import { boldName } from './guide-target-link';

const OPEN_SCREEN =
  'ml-2 inline-flex min-h-6 items-center gap-1 align-baseline font-medium whitespace-nowrap text-foreground underline decoration-foreground/40 underline-offset-4 transition-colors hover:decoration-foreground [&_svg]:size-3.5';

/**
 * (b) Screen map: one item per screen, "what it is for · when to go there". The screen's name (the `<b>` of the message)
 * opens the screen's guide page; a screen without a parameter also gets a small "Mở màn" link to the real page (user
 * decision 4, 02/12). Its accessible name adds the screen's menu name, so 13 "Mở màn" links stay distinct.
 */
export async function GuideScreenMap() {
  const t = await getTranslations('guide');
  const sections = await getTranslations('shell.sections');
  const tabs = await getTranslations('rules.tabs');
  return (
    <Panel id="screens" title={t('toc.screens')}>
      {/* Two columns from lg; rows apart by spacing, no hairline (same rhythm as every list of the guide). */}
      <ul className="grid gap-y-3 lg:grid-cols-2 lg:gap-x-8">
        {GUIDE_SCREENS.map(({ id, guide, href }) => {
          const target = href ? appRouteTarget(href) : null;
          const screenName = target ? (target.tab ? `${sections(target.section)} › ${tabs(target.tab)}` : sections(target.section)) : '';
          return (
            <li key={id} className="max-w-[72ch] text-sm/6 text-pretty">
              {t.rich(`screens.${id}`, { b: (chunks: ReactNode) => <Link href={guide}>{boldName(chunks)}</Link> })}
              {href ? (
                <Link href={href} aria-label={`${t('openScreen')}: ${screenName}`} className={OPEN_SCREEN}>
                  {t('openScreen')}
                  <ArrowRight aria-hidden="true" />
                </Link>
              ) : null}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
