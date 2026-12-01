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
} satisfies typeof vi;

export default messages;
