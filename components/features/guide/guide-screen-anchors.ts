import { getTranslations } from 'next-intl/server';
import type { RulesTab } from '@/components/features/rules-reports/rules-section-tabs';
import { NAV_ITEMS } from '@/lib/ui/nav-items';
import type { GuideTarget } from './guide-sections';
import { GUIDE_SCREEN_PAGES } from './guide-screen-pages';
import { GUIDE_SECTION_IDS, type GuideHref, type GuidePart, type GuideScreenSlug, type GuideScreenSpec, type GuideSectionId } from './guide-screen-spec-types';
import { uiLabelText } from './guide-screen-ui-label';

/** One anchored heading of a guide page: its id (the `#anchor`) and the title the reader sees. */
export interface GuideAnchor {
  id: string;
  title: string;
}

/** What an anchored heading is: a section of the page, a part (tab), a section inside a part, or "Xem thêm". */
type AnchorEntry =
  | { id: string; section: GuideSectionId | 'related' }
  | { id: string; part: GuidePart; section?: GuideSectionId };

/**
 * The anchored headings of a sub-page in page order: sections 1–6 that have rows, the parts of a page with tabs (each with
 * its own `<part>-<section>` anchors) and "Xem thêm". Pure: the coverage test checks links against it.
 */
function anchorEntries(spec: GuideScreenSpec): AnchorEntry[] {
  const out: AnchorEntry[] = [];
  const add = (section: GuideSectionId) => {
    if (spec[section]?.length) out.push({ id: section, section });
  };
  if (!spec.parts) GUIDE_SECTION_IDS.forEach(add);
  else {
    add('purpose');
    for (const part of spec.parts) {
      out.push({ id: part.id, part });
      for (const section of GUIDE_SECTION_IDS) {
        if (section !== 'purpose' && part.sections[section]?.length) out.push({ id: `${part.id}-${section}`, part, section });
      }
    }
    add('states');
  }
  out.push({ id: 'related', section: 'related' });
  return out;
}

/** Ids of the anchored headings of a sub-page, in page order. */
export const guideAnchorIds = (spec: GuideScreenSpec): string[] => anchorEntries(spec).map((entry) => entry.id);

/** The anchored headings with the title the reader sees ("<tab> › <section>" inside a part): contents and link texts. */
export async function guideAnchors(spec: GuideScreenSpec): Promise<GuideAnchor[]> {
  const t = await getTranslations('guide.screenPage.sections');
  return Promise.all(
    anchorEntries(spec).map(async (entry) => {
      if (!('part' in entry)) return { id: entry.id, title: t(entry.section) };
      const tab = await uiLabelText(entry.part.label);
      return { id: entry.id, title: entry.section ? `${tab} › ${t(entry.section)}` : tab };
    }),
  );
}

/** Title of a guide page: "Hướng dẫn: <screen name>". */
export async function guideScreenTitle(slug: GuideScreenSlug): Promise<string> {
  const t = await getTranslations();
  return t('guide.screenPage.title', { screen: t(GUIDE_SCREEN_PAGES[slug].name) });
}

const RULES_TABS: Record<string, RulesTab> = { '/rules/catalog': 'catalog', '/rules/shared': 'shared', '/rules/history': 'history' };

/** A real page as the target of /guide's own links (its name in the menu, plus the Rules tab). */
export function appRouteTarget(href: string): GuideTarget {
  const path = href.split('#')[0] || '/';
  const first = `/${path.split('/')[1] ?? ''}`;
  const item = NAV_ITEMS.find((nav) => nav.href === first);
  if (!item) throw new Error(`guide link to an unknown page: ${href}`);
  return { href, section: item.key, tab: RULES_TABS[path] };
}

/** Text of an internal guide link: the section, the /guide part, or the sub-page (and section) it opens. */
export async function guideHrefLabel(href: GuideHref, here: GuideScreenSlug): Promise<string> {
  const [path = '', anchor] = href.split('#');
  const anchorTitle = async (slug: GuideScreenSlug) => {
    const found = (await guideAnchors(GUIDE_SCREEN_PAGES[slug].spec)).find((a) => a.id === anchor);
    if (!found) throw new Error(`guide link to a missing section: ${href} (from ${here})`);
    return found.title;
  };
  if (path === '') return anchorTitle(here);
  const t = await getTranslations('guide');
  if (path === '/guide') return `${t('title')} › ${t(`toc.${anchor as 'workflow' | 'screens' | 'glossary' | 'troubleshooting'}`)}`;
  const slug = path.slice('/guide/'.length) as GuideScreenSlug;
  const page = await guideScreenTitle(slug);
  return anchor ? `${page} › ${await anchorTitle(slug)}` : page;
}
