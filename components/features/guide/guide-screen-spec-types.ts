// Shape of a per-screen guide page (/guide/<slug>, plan 261201-2156 phase 06). Structure lives here in TypeScript, the
// words in messages/{vi,en}/guide-screen-<slug>.json: an item's text is `guideScreen<Slug>.[<part>.]<section>.<id>`.
import type { MessageKeys, Messages, NestedKeyOf } from 'next-intl';
import type { GUIDE_PARTS } from './guide-sections';

/** The 12 sub-pages, in the order of the screen map. The slug is the last part of the URL. */
export const GUIDE_SCREEN_SLUGS = [
  'dashboard', 'collections', 'collection-detail', 'product-detail', 'season', 'season-detail', 'mismatches',
  'image-check', 'reports', 'rules', 'sources', 'settings',
] as const;
export type GuideScreenSlug = (typeof GUIDE_SCREEN_SLUGS)[number];

/** Any message key of the app (typed by next-intl): renaming or deleting the UI text breaks `typecheck`. */
export type UiKey = MessageKeys<Messages, NestedKeyOf<Messages>>;

/**
 * A name as it appears on the screen, rendered from the screen's own message (never copied into the guide), so a renamed
 * button renames itself in the guide. `values` fill ICU arguments with a sample ("Done mọi sản phẩm PASS (9)"); a plural needs
 * `n` (number) and `shown`. A sample that is itself a UI word ("Ổn" in "Review: Ổn (5 dòng)") is `{ key }`, so it follows
 * the language too.
 */
export interface UiLabel {
  key: UiKey;
  values?: Record<string, string | number | { key: UiKey }>;
}

/** Pages without a parameter (a link to them always works). */
type AppRoute =
  | '/' | '/collections' | '/season' | '/mismatches' | '/sources' | '/sources/odoo' | '/sources/catalog' | '/image-check' | '/rules' | '/rules/catalog'
  | '/rules/shared' | '/rules/history' | '/rules/import' | '/rules/product-types/new' | '/reports' | '/settings';

/**
 * Where an item points: a section of this page (`#states`), a part of /guide (`/guide#troubleshooting`), another
 * sub-page (`/guide/collection-detail#columns`) or a real page (`/sources#odoo-upload`). The link text is derived from it.
 */
export type GuideHref =
  | `#${string}`
  | `/guide#${(typeof GUIDE_PARTS)[number]}`
  | `/guide/${GuideScreenSlug}`
  | `/guide/${GuideScreenSlug}#${string}`
  | AppRoute
  | `${AppRoute}#${string}`;

/** One row: the UI name (when the thing has one) followed by its explanation, and an optional link. */
export interface GuideItem {
  /** camelCase, unique within the page (or within a part); the message key's last segment. */
  id: string;
  label?: UiLabel;
  to?: GuideHref;
}

/**
 * One table of the screen (an h3 under "Các cột trong bảng"). Heading: `title` when the table has a name on screen, else the
 * message `<section path>.tables.<id>` when it exists, else none (a page with a single unnamed table).
 */
export interface GuideTable {
  id: string;
  title?: UiLabel;
  items: readonly GuideItem[];
}

/** Sections 1–6 of phase 06, in this fixed order; a section left out is not rendered. */
export const GUIDE_SECTION_IDS = ['purpose', 'blocks', 'columns', 'controls', 'numbers', 'states'] as const;
export type GuideSectionId = (typeof GUIDE_SECTION_IDS)[number];

export interface GuideSections {
  purpose?: readonly GuideItem[];
  blocks?: readonly GuideItem[];
  columns?: readonly GuideTable[];
  controls?: readonly GuideItem[];
  numbers?: readonly GuideItem[];
  states?: readonly GuideItem[];
}

/**
 * A part of a page with tabs (only /guide/rules: one part per Rules tab). The part is an h2 (anchor `id`), its sections h3
 * (anchor `<id>-<section>`); its texts sit under the message key `messageKey`.
 */
export interface GuidePart {
  id: string;
  messageKey: string;
  label: UiLabel;
  sections: Omit<GuideSections, 'purpose'>;
}

/**
 * A whole sub-page. Without parts: sections 1–6 as h2. With parts: `purpose` (h2), one h2 per part, then `states` (h2, the
 * situations shared by every part); `blocks`…`numbers` only inside parts.
 */
export type GuideScreenSpec = GuideSections & { parts?: readonly GuidePart[] };
