// Module path → API, for every production module the 249 ported Python tests call, and the phase that owns it.
// The paths follow the module table of phase 02 and the "Related Code Files" of phases 03–09. A later phase that
// implements a module may switch the test from portedModule() to a static import (import path only, never an
// assertion) and must then match this contract or update it with the owner of phase 02.

import type * as C from './checks-contract';
import type * as F from './fetch-contract';
import type * as R from './review-views-contract';
import type * as S from './scan-contract';
import type * as Z from './season-contract';
import type * as W from './web-contract';

export interface PortedModules {
  'lib/checks/price/index.ts': C.PriceModule;
  'lib/checks/naming/index.ts': C.NamingModule;
  'lib/checks/spelling/py-spellchecker.ts': C.SpellingModule;
  'lib/checks/description.ts': C.DescriptionModule;
  'lib/checks/save-results.ts': S.SaveResultsModule;
  'lib/fetch/polite-client.ts': F.PoliteClientModule;
  'lib/fetch/storefront.ts': F.StorefrontModule;
  'lib/fetch/html-parse.ts': F.HtmlParseModule;
  'lib/fetch/description-parse.ts': F.DescriptionParseModule;
  'lib/fetch/product-normalize.ts': F.ProductNormalizeModule;
  'lib/sources/odoo-file.ts': F.OdooFileModule;
  'lib/sources/odoo-fields.ts': F.OdooFieldsModule;
  'lib/scan/product-store.ts': S.ProductStoreModule;
  'lib/scan/odoo-load.ts': S.OdooLoadModule;
  'lib/scan/catalog.ts': S.CatalogModule;
  'lib/scan/site-links.ts': S.SiteLinksModule;
  'lib/scan/bubbles.ts': S.BubblesModule;
  'lib/scan/members.ts': S.MembersModule;
  'lib/scan/members-offline.ts': S.MembersOfflineModule;
  'lib/scan/scan-collection.ts': S.ScanCollectionModule;
  'lib/scan/check-collection.ts': S.CheckCollectionModule;
  'lib/season/date-rules.ts': Z.DateRulesModule;
  'lib/season/holiday-providers.ts': Z.HolidayProvidersModule;
  'lib/season/holidays.ts': Z.HolidaysModule;
  'lib/season/seasons.ts': Z.SeasonsModule;
  'lib/season/panel.ts': Z.PanelModule;
  'lib/season/refresh-season.ts': Z.RefreshSeasonModule;
  'lib/signoff/snapshot.ts': R.SnapshotModule;
  'lib/signoff/diff.ts': R.DiffModule;
  'lib/signoff/done.ts': R.DoneModule;
  'lib/signoff/reviews.ts': R.ReviewsModule;
  'lib/views/product-view.ts': R.ProductViewModule;
  'lib/views/filters.ts': R.FiltersModule;
  'lib/views/collection-view.ts': R.CollectionViewModule;
  'lib/views/season-view.ts': R.SeasonViewModule;
  'lib/views/dashboard.ts': R.DashboardModule;
  'lib/views/image-row.ts': R.ImageRowModule;
  'lib/export/build-workbook.ts': R.ExportModule;
  'lib/image-check/results-schema.ts': R.ImageResultsSchemaModule;
  'lib/image-check/fingerprint.ts': R.ImageFingerprintModule;
  'lib/image-check/select.ts': R.ImageSelectModule;
  'lib/image-check/manifest.ts': R.ImageManifestModule;
  'lib/image-check/import.ts': R.ImageImportModule;
  'lib/image-check/status.ts': R.ImageStatusModule;
  'app/api/reviews/route.ts': W.ReviewsRoute;
  'app/api/reviews/bulk/route.ts': W.ReviewsBulkRoute;
  'app/api/signoffs/route.ts': W.SignoffsRoute;
  'app/api/collections/[handle]/done-all-pass/route.ts': W.DoneAllPassRoute;
  'app/api/export/route.ts': W.ExportRoute;
  'app/(pages)/open/route.ts': W.OpenRoute;
  'app/(pages)/page.tsx': W.DashboardPage;
  'app/(pages)/collections/[handle]/page.tsx': W.CollectionPage;
  'app/(pages)/season/[slug]/page.tsx': W.SeasonPage;
}

export type PortedModulePath = keyof PortedModules;

/** Owning phase per module folder (for the "not implemented yet" message). */
export const MODULE_OWNERS: readonly [prefix: string, phase: string][] = [
  ['lib/checks/', 'phase 04'],
  ['lib/fetch/', 'phase 03'],
  ['lib/sources/', 'phase 03'],
  ['lib/scan/', 'phase 05'],
  ['lib/season/', 'phase 05'],
  ['lib/signoff/', 'phase 06'],
  ['lib/views/', 'phase 06'],
  ['lib/export/', 'phase 06'],
  ['lib/image-check/', 'phase 09'],
  ['app/api/', 'phase 06'],
  ['app/(pages)/', 'phase 08'],
];
