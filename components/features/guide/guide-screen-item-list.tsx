import { getTranslations } from 'next-intl/server';
import { appRouteTarget, guideHrefLabel } from './guide-screen-anchors';
import type { GuideHref, GuideItem, GuideScreenSlug } from './guide-screen-spec-types';
import { guideTextKey, uiLabelNode } from './guide-screen-ui-label';
import { boldName, GuideLink, GuideTargetLink } from './guide-target-link';

/** Where the rows of a list live: the page, and the message path of their section (`controls`, `catalog.columns`…). */
export interface GuideListContext {
  slug: GuideScreenSlug;
  namespace: string;
  path: string;
}

/** The "go there" link of a row: a real page keeps its menu name (as on /guide); a guide section or page is named by title. */
async function GuideItemLink({ to, slug }: { to: GuideHref; slug: GuideScreenSlug }) {
  if (to.startsWith('#') || to.startsWith('/guide')) return <GuideLink href={to} label={await guideHrefLabel(to, slug)} look="text" />;
  return <GuideTargetLink to={appRouteTarget(to)} look="text" />;
}

/** One row: the UI name (from the screen's own message, so it is always the name on screen), the explanation, the link. */
async function GuideScreenItemRow({ item, context }: { item: GuideItem; context: GuideListContext }) {
  const t = await getTranslations();
  return (
    <li className="flex max-w-[72ch] flex-col items-start gap-1 text-sm/6 text-pretty">
      {item.label ? <span className="font-semibold text-heading">{await uiLabelNode(item.label)}</span> : null}
      <span>{t.rich(guideTextKey(context.namespace, `${context.path}.${item.id}`), { b: boldName })}</span>
      {item.to ? <GuideItemLink to={item.to} slug={context.slug} /> : null}
    </li>
  );
}

/**
 * The rows of one section, apart by spacing (no hairline between rows, as every list of /guide). A plain list, as the glossary of /guide: rows without a name of their own (a line of text, a
 * figure) sit in the same list, which a description list (term + definition) cannot hold.
 */
export function GuideScreenItemList({ items, context }: { items: readonly GuideItem[]; context: GuideListContext }) {
  return (
    <ul className="flex flex-col gap-5">
      {items.map((item) => <GuideScreenItemRow key={item.id} item={item} context={context} />)}
    </ul>
  );
}
