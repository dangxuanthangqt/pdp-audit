// The one importer (until the cutover): the 9 Python copies + rules-sync/annotations.yaml → the standard model.
// Pure and deterministic (same files, same model), used by `npm run rules:sync`, by `ensureRulesCurrent` when the copies
// change, and as the default rule source of the tests. Strict: a shape outside the phase 02 survey, a configuration in
// two Cover/Inside lists, two configurations with one slug, or an annotation pointing at nothing is an error, and then
// `data` is null. Warnings (a configuration without a display group) leave `data` usable.

import { DUPLICATE_CONFIGURATION, productTypeUnitKey, type RuleIssue } from '../rule-issue';
import { parseStandardRuleData } from '../standard/parse-standard-units';
import { compareSlugs, productTypeSlug } from '../standard/product-type-slug';
import type { StandardRuleData } from '../standard/standard-rule-data';
import { copiedPrices, namingPatternSets, readConfigurationAnchors, type NamingPatternSets } from './anchor-pattern-sets';
import { applyAnnotations, type RawModel } from './apply-annotations';
import { hasErrors, importError, SOURCE_SHAPE_UNKNOWN } from './import-issues';
import { coverInsideOf, nameOf } from './python-to-standard-naming-description';
import { packListsOf, priceOf } from './python-to-standard-price';
import { sharedUnitsOf } from './python-to-standard-shared';
import { readAnnotations } from './read-annotations';
import { readPythonCopies, type PythonCopies } from './read-python-copies';

export interface ImportRulesResult {
  /** The model, product types in slug order; null when an issue is an error. */
  data: StandardRuleData | null;
  issues: RuleIssue[];
}

type Obj = Record<string, unknown>;
const NAMING_FILE = 'rules/naming_rules.yaml';
const RETAIL_FILE = 'rules/retail_prices.yaml';

function productTypesOf(c: PythonCopies, sets: NamingPatternSets, issues: RuleIssue[]): Obj[] {
  const retail = c.retail.configurations;
  const naming = c.naming.configurations;
  const copied = copiedPrices(readConfigurationAnchors(c.retailText, RETAIL_FILE, issues));
  const lists = packListsOf(c.bundle, retail, issues);
  const names = [...new Set([...Object.keys(retail), ...Object.keys(naming)])];
  const covers = coverInsideOf(c.description, new Set(names), issues);
  const slugs = new Map<string, string>();
  return names.flatMap((cfg) => {
    const slug = productTypeSlug(cfg);
    const other = slugs.get(slug);
    if (other !== undefined) {
      issues.push(importError(DUPLICATE_CONFIGURATION, productTypeUnitKey(slug), 'configuration', `${JSON.stringify(other)} and ${JSON.stringify(cfg)} have the same slug "${slug}": rename one in Odoo and Python`));
      return [];
    }
    slugs.set(slug, cfg);
    const r = retail[cfg];
    const n = naming[cfg];
    const audited = r?.method !== 'skip';
    if (audited !== (n?.rule !== 'skip')) {
      issues.push(importError(SOURCE_SHAPE_UNKNOWN, productTypeUnitKey(slug), 'audited', 'not audited in one of retail_prices.yaml and naming_rules.yaml only: skip it in both or in neither'));
    }
    const price = r && priceOf(cfg, r, lists, issues);
    const name = audited ? nameOf(cfg, n, sets.setOf.get(cfg), issues) : undefined;
    const cover = covers.get(cfg);
    const source = copied.get(cfg);
    return [{
      configuration: cfg,
      group: 'ungrouped',
      audited,
      ...(price && { price }),
      ...(name && { name }),
      ...(cover && { description: { cover_inside: cover } }),
      ...(source !== undefined && { notes: [`Same prices as ${source}: shared in the original rule file (YAML alias in retail_prices.yaml), copied here.`] }),
    }];
  });
}

export function importRulesFromPythonCopies(root: string): ImportRulesResult {
  const read = readPythonCopies(root);
  if ('issues' in read) return { data: null, issues: read.issues };
  const ann = readAnnotations(root);
  if ('issues' in ann) return { data: null, issues: ann.issues };
  const c = read.copies;
  const issues: RuleIssue[] = [];
  const sets = namingPatternSets(readConfigurationAnchors(c.namingText, NAMING_FILE, issues), c.naming, NAMING_FILE, issues);
  // Clone: the loaders' values are frozen and shared; the annotations write into this copy.
  const raw: RawModel = structuredClone({ productTypes: productTypesOf(c, sets, issues), shared: sharedUnitsOf(c, sets, issues) });
  if (hasErrors(issues)) return { data: null, issues }; // annotations on a refused model would only add echoes
  applyAnnotations(raw, ann.annotations, issues);
  if (hasErrors(issues)) return { data: null, issues };
  const parsed = parseStandardRuleData(raw);
  if ('issues' in parsed) return { data: null, issues: [...issues, ...parsed.issues] };
  const productTypes = [...parsed.value.productTypes].sort((a, b) => compareSlugs(productTypeSlug(a.configuration), productTypeSlug(b.configuration)));
  return { data: { productTypes, shared: parsed.value.shared }, issues };
}
