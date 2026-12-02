// Registry of the per-screen guide pages (/guide/<slug>): which spec, which texts, which real routes each explains, and the
// flow order behind "Xem thêm". Plain module: the route, the screen map and the coverage test read it.
import type { Messages } from 'next-intl';
import type { GuideTarget } from './guide-sections';
import type { GuideScreenSlug, GuideScreenSpec, UiKey } from './guide-screen-spec-types';
import { COLLECTION_DETAIL_GUIDE_SCREEN } from './screens/collection-detail-guide-screen';
import { COLLECTIONS_GUIDE_SCREEN } from './screens/collections-guide-screen';
import { DASHBOARD_GUIDE_SCREEN } from './screens/dashboard-guide-screen';
import { IMAGE_CHECK_GUIDE_SCREEN } from './screens/image-check-guide-screen';
import { MISMATCHES_GUIDE_SCREEN } from './screens/mismatches-guide-screen';
import { PRODUCT_DETAIL_GUIDE_SCREEN } from './screens/product-detail-guide-screen';
import { REPORTS_GUIDE_SCREEN } from './screens/reports-guide-screen';
import { RULES_GUIDE_SCREEN } from './screens/rules-guide-screen';
import { SEASON_DETAIL_GUIDE_SCREEN } from './screens/season-detail-guide-screen';
import { SEASON_GUIDE_SCREEN } from './screens/season-guide-screen';
import { SETTINGS_GUIDE_SCREEN } from './screens/settings-guide-screen';
import { SOURCES_GUIDE_SCREEN } from './screens/sources-guide-screen';

export type GuideScreenNamespace = Extract<keyof Messages, `guideScreen${string}`>;

export interface GuideScreenPage {
  spec: GuideScreenSpec;
  /** Texts: messages/{vi,en}/guide-screen-<slug>.json. */
  namespace: GuideScreenNamespace;
  /** The screen's name as the UI shows it (h1 "Hướng dẫn: <name>"); a detail screen has its own `name` in the guide texts. */
  name: UiKey;
  /** App routes (folders of app/(pages)/**\/page.tsx) the page explains; the coverage test needs every route in one page. */
  routes: readonly string[];
  /** The real page when it has no parameter: "Mở màn" in "Xem thêm" and in the /guide screen map. */
  screen?: GuideTarget;
  /** Neighbours in the flow of phase 06: sources → dashboard → collections → collection-detail → product-detail; side branches start from dashboard. */
  previous?: GuideScreenSlug;
  next?: GuideScreenSlug;
  /**
   * Where the screen's tables live in the UI texts: a namespace or a key prefix (`season.panel`). Every `columns` key under
   * them must be named by a row of this page or skipped with a reason (coverage test). Two pages can share a namespace
   * (`season`): each then lists its own prefix.
   */
  columnSources: readonly string[];
}

export const GUIDE_SCREEN_PAGES: Record<GuideScreenSlug, GuideScreenPage> = {
  dashboard: {
    spec: DASHBOARD_GUIDE_SCREEN, namespace: 'guideScreenDashboard', name: 'shell.sections.dashboard', routes: ['/'],
    screen: { href: '/', section: 'dashboard' }, previous: 'sources', next: 'collections', columnSources: ['dashboard'],
  },
  collections: {
    spec: COLLECTIONS_GUIDE_SCREEN, namespace: 'guideScreenCollections', name: 'shell.sections.collections', routes: ['/collections'],
    screen: { href: '/collections', section: 'collections' }, previous: 'dashboard', next: 'collection-detail', columnSources: ['collections'],
  },
  'collection-detail': {
    spec: COLLECTION_DETAIL_GUIDE_SCREEN, namespace: 'guideScreenCollectionDetail', name: 'guideScreenCollectionDetail.name',
    routes: ['/collections/[handle]'], previous: 'collections', next: 'product-detail', columnSources: ['collectionDetail', 'listing'],
  },
  'product-detail': {
    spec: PRODUCT_DETAIL_GUIDE_SCREEN, namespace: 'guideScreenProductDetail', name: 'guideScreenProductDetail.name',
    routes: ['/products/[handle]'], previous: 'collection-detail', columnSources: ['productDetail'],
  },
  season: {
    spec: SEASON_GUIDE_SCREEN, namespace: 'guideScreenSeason', name: 'shell.sections.season', routes: ['/season'],
    screen: { href: '/season', section: 'season' }, previous: 'dashboard', next: 'season-detail', columnSources: ['season.panel'],
  },
  'season-detail': {
    spec: SEASON_DETAIL_GUIDE_SCREEN, namespace: 'guideScreenSeasonDetail', name: 'guideScreenSeasonDetail.name',
    routes: ['/season/[slug]'], previous: 'season', columnSources: ['season.partA'],
  },
  mismatches: {
    spec: MISMATCHES_GUIDE_SCREEN, namespace: 'guideScreenMismatches', name: 'shell.sections.mismatches', routes: ['/mismatches'],
    screen: { href: '/mismatches', section: 'mismatches' }, previous: 'dashboard', columnSources: ['mismatches'],
  },
  'image-check': {
    spec: IMAGE_CHECK_GUIDE_SCREEN, namespace: 'guideScreenImageCheck', name: 'shell.sections.imageCheck', routes: ['/image-check'],
    screen: { href: '/image-check', section: 'imageCheck' }, previous: 'dashboard', columnSources: ['imageCheck'],
  },
  reports: {
    spec: REPORTS_GUIDE_SCREEN, namespace: 'guideScreenReports', name: 'shell.sections.reports', routes: ['/reports'],
    screen: { href: '/reports', section: 'reports' }, previous: 'dashboard', columnSources: ['reports'],
  },
  rules: {
    spec: RULES_GUIDE_SCREEN, namespace: 'guideScreenRules', name: 'shell.sections.rules',
    routes: ['/rules', '/rules/catalog', '/rules/shared', '/rules/history', '/rules/history/[id]/undo', '/rules/import', '/rules/product-types/[slug]/edit', '/rules/product-types/new', '/rules/shared/[unit]/edit'],
    screen: { href: '/rules', section: 'rules' }, previous: 'dashboard', columnSources: ['rules', 'odooValues', 'rulesEdit.impact'],
  },
  sources: {
    spec: SOURCES_GUIDE_SCREEN, namespace: 'guideScreenSources', name: 'shell.sections.sources', routes: ['/sources', '/sources/odoo', '/sources/odoo/[sku]', '/sources/catalog'],
    screen: { href: '/sources', section: 'sources' }, next: 'dashboard', columnSources: ['sources'],
  },
  settings: {
    spec: SETTINGS_GUIDE_SCREEN, namespace: 'guideScreenSettings', name: 'shell.sections.settings', routes: ['/settings'],
    screen: { href: '/settings', section: 'settings' }, previous: 'dashboard', columnSources: ['settings'],
  },
};

/** True for a URL segment that names a guide page (the route answers 404 for anything else). */
export function isGuideScreenSlug(value: string): value is GuideScreenSlug {
  return Object.hasOwn(GUIDE_SCREEN_PAGES, value);
}
