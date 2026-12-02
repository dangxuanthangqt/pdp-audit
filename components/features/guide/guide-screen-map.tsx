import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Panel } from '@/components/features/shared/panel';
import { GUIDE_SCREENS } from './guide-sections';
import { boldName } from './guide-target-link';

/**
 * (b) Screen map: one item per screen, "what it is for · when to go there". The screen's name (the `<b>` of the message) is
 * the link when the route has no parameter; pages opened from another page stay plain text.
 */
export async function GuideScreenMap() {
  const t = await getTranslations('guide');
  return (
    <Panel id="screens" title={t('toc.screens')}>
      {/* Two columns from lg: rows of the grid line up, so each row keeps one hairline across both cells. */}
      <ul className="grid lg:grid-cols-2 lg:gap-x-8">
        {GUIDE_SCREENS.map(({ id, href }) => {
          const name = href ? (chunks: ReactNode) => <Link href={href}>{boldName(chunks)}</Link> : boldName;
          return (
            <li key={id} className="max-w-[72ch] border-t border-border py-2.5 text-sm/6 text-pretty first:border-t-0 first:pt-0 lg:nth-2:border-t-0 lg:nth-2:pt-0">
              {t.rich(`screens.${id}`, { b: name })}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
