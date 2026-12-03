// Structure of the /guide page: which item links where. The words live in messages/{vi,en}/guide.json under the same ids,
// so a page can be renamed or moved here without touching the text. Plain module (no 'use client'): server components import it.
import { RULE_FILE_GUIDE_ROUTE } from '@/components/features/rules-edit/rules-edit-routes';
import type { RulesTab } from '@/components/features/rules-reports/rules-section-tabs';
import type { CheckStatus, ReviewStatus } from '@/lib/checks/model';
import type { NavKey } from '@/lib/ui/nav-items';
import type { GuideScreenSlug } from './guide-screen-spec-types';

/**
 * A page the guide sends the reader to. The link text is the page's own name in the UI (`shell.sections.<section>`, plus
 * the Rules tab), never new wording. Only routes without parameters: a collection or product page has no shared address.
 */
export interface GuideTarget {
  href: string;
  section: NavKey;
  /** A tab of the Rules pages; its label is `rules.tabs.<tab>`. */
  tab?: RulesTab;
}

const SOURCES: GuideTarget = { href: '/sources', section: 'sources' };
const ODOO_UPLOAD: GuideTarget = { href: '/sources#odoo-upload', section: 'sources' };
const COLLECTIONS: GuideTarget = { href: '/collections', section: 'collections' };
const RULES_HISTORY: GuideTarget = { href: '/rules/history', section: 'rules', tab: 'history' };

/** /how-it-works: how the app compares a product and grades it (a menu page of its own, linked from /guide). */
export const HOW_IT_WORKS_GUIDE_ROUTE = '/how-it-works';

/** The four parts of the page, in order; the id is both the anchor and the key under `guide.toc`. */
export const GUIDE_PARTS = ['workflow', 'screens', 'glossary', 'troubleshooting'] as const;

/**
 * Daily workflow, steps 1 to 5. `note` is the small follow-up line under a step. Each step has exactly one link (review and
 * Done happen inside a collection, which is opened from Collections). How the app is started is not described: it will move
 * to a server (user decision 02/12).
 */
export const GUIDE_STEPS: readonly {
  id: 'step1' | 'step2' | 'step3' | 'step4' | 'step5';
  note?: 'step1b' | 'step3b' | 'step4b';
  to: GuideTarget;
}[] = [
  { id: 'step1', note: 'step1b', to: ODOO_UPLOAD },
  { id: 'step2', to: COLLECTIONS },
  { id: 'step3', note: 'step3b', to: COLLECTIONS },
  { id: 'step4', note: 'step4b', to: COLLECTIONS },
  { id: 'step5', to: COLLECTIONS },
];

/**
 * Side flows (`guide.workflow.side.<id>`), each with the page it happens on. Two are guide pages, not pages of the app; their
 * link text is a message key of any namespace (`linkLabel`): the rules-file guide is worded as the button that leads there
 * from /rules/import, the how-it-works guide by its own title.
 */
export const GUIDE_SIDE_FLOWS: readonly (
  | { id: 'season' | 'imageCheck' | 'mismatches' | 'reports' | 'rules' | 'backup'; to: GuideTarget }
  | { id: 'howItWorks' | 'ruleFile'; guidePage: string; linkLabel: 'guideHowItWorks.title' | 'rulesEdit.entry.ruleFile' }
)[] = [
  { id: 'howItWorks', guidePage: HOW_IT_WORKS_GUIDE_ROUTE, linkLabel: 'guideHowItWorks.title' },
  { id: 'season', to: { href: '/season', section: 'season' } },
  { id: 'imageCheck', to: { href: '/image-check', section: 'imageCheck' } },
  { id: 'mismatches', to: { href: '/mismatches', section: 'mismatches' } },
  { id: 'reports', to: { href: '/reports', section: 'reports' } },
  { id: 'rules', to: { href: '/rules', section: 'rules' } },
  { id: 'ruleFile', guidePage: RULE_FILE_GUIDE_ROUTE, linkLabel: 'rulesEdit.entry.ruleFile' },
  { id: 'backup', to: { href: '/settings#settings-backup', section: 'settings' } },
];

type ScreenId =
  | 'dashboard' | 'collections' | 'collectionDetail' | 'productDetail' | 'season' | 'seasonDetail' | 'mismatches'
  | 'imageCheck' | 'reports' | 'rulesProductTypes' | 'rulesCatalog' | 'rulesShared' | 'rulesHistory' | 'sources' | 'settings';

/**
 * Screen map (`guide.screens.<id>`). `guide` is the screen's guide page (a Rules tab: its part of /guide/rules); `href` is
 * the real page when it has no parameter (a page with a parameter is opened from another page, the text says which).
 */
export const GUIDE_SCREENS: readonly { id: ScreenId; guide: `/guide/${GuideScreenSlug}${'' | `#${string}`}`; href?: string }[] = [
  { id: 'dashboard', guide: '/guide/dashboard', href: '/' },
  { id: 'collections', guide: '/guide/collections', href: '/collections' },
  { id: 'collectionDetail', guide: '/guide/collection-detail' },
  { id: 'productDetail', guide: '/guide/product-detail' },
  { id: 'season', guide: '/guide/season', href: '/season' },
  { id: 'seasonDetail', guide: '/guide/season-detail' },
  { id: 'mismatches', guide: '/guide/mismatches', href: '/mismatches' },
  { id: 'imageCheck', guide: '/guide/image-check', href: '/image-check' },
  { id: 'reports', guide: '/guide/reports', href: '/reports' },
  { id: 'rulesProductTypes', guide: '/guide/rules#product-types', href: '/rules' },
  { id: 'rulesCatalog', guide: '/guide/rules#catalog', href: '/rules/catalog' },
  { id: 'rulesShared', guide: '/guide/rules#shared', href: '/rules/shared' },
  { id: 'rulesHistory', guide: '/guide/rules#history', href: '/rules/history' },
  { id: 'sources', guide: '/guide/sources', href: '/sources' },
  { id: 'settings', guide: '/guide/settings', href: '/settings' },
];

/** Result labels in the order a reader meets them (`guide.glossary.status.<status>`; the label itself is `common.status`). */
export const GUIDE_STATUSES: readonly { status: CheckStatus; to?: GuideTarget }[] = [
  { status: 'PASS' },
  { status: 'FAIL' },
  { status: 'MANUAL' },
  { status: 'NO_REFERENCE', to: SOURCES },
  { status: 'SKIPPED' },
  { status: 'PENDING' },
];

/** Review labels (`guide.glossary.review.<key>`); `none` = not reviewed yet. */
export const GUIDE_REVIEWS: readonly ('none' | ReviewStatus)[] = ['none', 'OK', 'NEEDS_FIX', 'FIXED'];

/** Other labels the app shows (`guide.glossary.<id>`), after the review labels. */
export const GUIDE_OTHER_LABELS: readonly {
  id: 'resultChanged' | 'fixedStillFailing' | 'ruleWrong' | 'done' | 'reopened' | 'freshnessMissing' | 'freshnessStale' | 'scanAge' | 'jobStatus' | 'jobStrip' | 'english';
  to?: GuideTarget;
}[] = [
  { id: 'resultChanged' },
  { id: 'fixedStillFailing' },
  { id: 'ruleWrong', to: { href: '/reports', section: 'reports' } },
  { id: 'done' },
  { id: 'reopened' },
  { id: 'freshnessMissing' },
  { id: 'freshnessStale', to: { href: '/', section: 'dashboard' } },
  { id: 'scanAge' },
  { id: 'jobStatus', to: SOURCES },
  { id: 'jobStrip', to: SOURCES },
  { id: 'english' },
];

/** Problems seen in the app (`guide.problems.<id>.{seen,action}`) and the page where they are handled. */
export const GUIDE_PROBLEMS: readonly {
  id: 'blocked' | 'jobQueued' | 'offline' | 'jobFailed' | 'rulesInvalid' | 'rulesStale' | 'odooRefused' | 'odooNewValues' | 'staleData' | 'imageImportRefused' | 'saveFailed' | 'loadProblem' | 'notFound';
  to?: GuideTarget;
}[] = [
  { id: 'blocked', to: { href: '/sources#rate-limits', section: 'sources' } },
  { id: 'jobQueued' },
  { id: 'offline' },
  { id: 'jobFailed', to: SOURCES },
  { id: 'rulesInvalid', to: RULES_HISTORY },
  { id: 'rulesStale', to: { href: '/rules', section: 'rules' } },
  { id: 'odooRefused', to: ODOO_UPLOAD },
  { id: 'odooNewValues', to: RULES_HISTORY },
  { id: 'staleData', to: SOURCES },
  { id: 'imageImportRefused', to: { href: '/image-check', section: 'imageCheck' } },
  { id: 'saveFailed' },
  { id: 'loadProblem' },
  { id: 'notFound' },
];
