// Message catalog (en): one JSON file per namespace, so each phase edits only its own file (docs/i18n.md).
import common from './common.json';
import shell from './shell.json';
import errors from './errors.json';
import dashboard from './dashboard.json';
import collections from './collections.json';
import collectionDetail from './collection-detail.json';
import listing from './listing.json';
import productDetail from './product-detail.json';
import season from './season.json';
import mismatches from './mismatches.json';
import imageCheck from './image-check.json';
import sources from './sources.json';
import settings from './settings.json';
import rules from './rules.json';
import reports from './reports.json';
import odooValues from './odoo-values.json';
import guide from './guide.json';
import ruleIssues from './rule-issues.json';
import rulesEdit from './rules-edit.json';
import rulesProfileEdit from './rules-profile-edit.json';
import rulesSharedEdit from './rules-shared-edit.json';
import rulesOdooNotes from './rules-odoo-notes.json';
import rulesUndo from './rules-undo.json';
import rulesPreview from './rules-preview.json';
import rulesTry from './rules-try.json';
import ruleLinks from './rule-links.json';
import guideRuleFile from './guide-rule-file.json';
import guideHowItWorks from './guide-how-it-works.json';
import guideScreenDashboard from './guide-screen-dashboard.json';
import guideScreenCollections from './guide-screen-collections.json';
import guideScreenCollectionDetail from './guide-screen-collection-detail.json';
import guideScreenProductDetail from './guide-screen-product-detail.json';
import guideScreenSeason from './guide-screen-season.json';
import guideScreenSeasonDetail from './guide-screen-season-detail.json';
import guideScreenMismatches from './guide-screen-mismatches.json';
import guideScreenImageCheck from './guide-screen-image-check.json';
import guideScreenReports from './guide-screen-reports.json';
import guideScreenRules from './guide-screen-rules.json';
import guideScreenSources from './guide-screen-sources.json';
import guideScreenSettings from './guide-screen-settings.json';
import type vi from '../vi/index.ts';

const messages = {
  common,
  shell,
  errors,
  dashboard,
  collections,
  collectionDetail,
  listing,
  productDetail,
  season,
  mismatches,
  imageCheck,
  sources,
  settings,
  rules,
  reports,
  odooValues,
  guide,
  ruleIssues,
  rulesEdit,
  rulesProfileEdit,
  rulesSharedEdit,
  rulesOdooNotes,
  rulesUndo,
  rulesPreview,
  rulesTry,
  ruleLinks,
  guideRuleFile,
  guideHowItWorks,
  guideScreenDashboard,
  guideScreenCollections,
  guideScreenCollectionDetail,
  guideScreenProductDetail,
  guideScreenSeason,
  guideScreenSeasonDetail,
  guideScreenMismatches,
  guideScreenImageCheck,
  guideScreenReports,
  guideScreenRules,
  guideScreenSources,
  guideScreenSettings,
} satisfies typeof vi;

export default messages;
