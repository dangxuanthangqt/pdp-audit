// The standard model → exactly the 9 objects the old loaders return today (`RuleSet`, lib/rules/load-all-rules.ts), so
// the checkers keep working unchanged. Pure: reads no file or database. Decisions never reach the output.
//
// Entry points, each re-parsing its result with the OLD schema of its file (COMPILED_SHAPE_INVALID at the source) and
// deep-freezing it like the loaders' values; each returns `{value} | {issues}`:
//   compileProductTypeFiles  product types (+ 4 shared units) → retail, bundle, naming, description rules
//   compileSettingsFile, compileRecipientAliasesFile, compileOdooColumnsFile, compileSeasonsFile,
//   compileCollectionChildrenFile (compile-description-and-shared.ts) → one old file from one shared unit
// so a page or job needing one file (phase 06) does not fail on another unit. `compileStandardRules` builds the whole
// `RuleSet` and throws StandardRuleCompileError with every issue.
//
// The caller validates the model first (phase 05); the compiler still refuses what it cannot compile without losing
// data (an unknown pattern set, a configuration or a list key repeated), with the same codes as phase 05.

import { deepFreeze } from '../deep-freeze';
import type { RuleSet } from '../load-all-rules';
import { DUPLICATE_CONFIGURATION, formatIssue, productTypeUnitKey, type RuleIssue } from '../rule-issue';
import { DescriptionRulesFile } from '../schemas-description';
import { NamingRulesFile } from '../schemas-naming';
import { BundlePricesFile, RetailPricesFile } from '../schemas-price';
import {
  compileCollectionChildrenFile,
  compileDescriptionRules,
  compileOdooColumnsFile,
  compileRecipientAliasesFile,
  compileSeasonsFile,
  compileSettingsFile,
} from './compile-description-and-shared';
import { compileIssue } from './compile-keyed-entries';
import { reparseLegacy, toCompileResult, type CompileResult } from './compile-legacy-file-result';
import { compileNamingRules } from './compile-naming-rules';
import { compileBundlePrices, compileRetailPrices, type CompileProductType } from './compile-price-rules';
import { compareSlugs, productTypeSlug } from './product-type-slug';
import type { ProductType } from './schemas-product-type';
import type { SharedParams } from './schemas-shared';
import type { StandardRuleData } from './standard-rule-data';

/** What the old loaders return; the compiler output IS this type (no copy that could drift). */
export type LegacyRuleFiles = RuleSet;
export type ProductTypeFiles = Pick<RuleSet, 'retailPrices' | 'bundlePrices' | 'namingRules' | 'descriptionRules'>;

export class StandardRuleCompileError extends Error {
  constructor(readonly issues: readonly RuleIssue[]) {
    super(`The rules cannot be compiled:\n${issues.map(formatIssue).join('\n')}`);
    this.name = 'StandardRuleCompileError';
  }
}

/** Product types in slug order (code units) with their unit key; a configuration or slug used twice is reported. */
function inSlugOrder(list: readonly ProductType[], issues: RuleIssue[]): CompileProductType[] {
  const sorted = list.map((product) => ({ product, slug: productTypeSlug(product.configuration) })).sort((a, b) => compareSlugs(a.slug, b.slug));
  const configurations = new Set<string>();
  const slugs = new Map<string, string>();
  const out: CompileProductType[] = [];
  for (const { product, slug } of sorted) {
    const unit = productTypeUnitKey(slug);
    const cfg = product.configuration;
    const other = slugs.get(slug);
    const duplicate = (message: string) => issues.push(compileIssue(unit, 'configuration', message, DUPLICATE_CONFIGURATION));
    if (configurations.has(cfg)) duplicate(`${JSON.stringify(cfg)} is defined twice`);
    else if (other !== undefined) duplicate(`slug "${slug}" is used by ${JSON.stringify(other)} and ${JSON.stringify(cfg)}`);
    else {
      configurations.add(cfg);
      slugs.set(slug, cfg);
      out.push({ product, unit });
    }
  }
  return out;
}

/** Old retail, bundle, naming and description rules: everything the product types feed. */
export function compileProductTypeFiles(
  productTypes: readonly ProductType[],
  shared: Pick<SharedParams, 'title-keywords' | 'naming' | 'spelling' | 'thresholds'>,
): CompileResult<ProductTypeFiles> {
  const issues: RuleIssue[] = [];
  const profiles = inSlugOrder(productTypes, issues);
  const retailPrices = reparseLegacy('retailPrices', RetailPricesFile, compileRetailPrices(profiles, shared['title-keywords'], issues), issues);
  const bundlePrices = reparseLegacy('bundlePrices', BundlePricesFile, compileBundlePrices(profiles), issues);
  const namingRules = reparseLegacy('namingRules', NamingRulesFile, compileNamingRules(profiles, shared.naming, shared.spelling, issues), issues);
  const descriptionRules = reparseLegacy('descriptionRules', DescriptionRulesFile, compileDescriptionRules(profiles, shared.thresholds, shared.spelling), issues);
  return toCompileResult(issues, () => ({ retailPrices, bundlePrices, namingRules, descriptionRules }));
}

/** The whole `RuleSet`, or StandardRuleCompileError listing every issue of every file. */
export function compileStandardRules(data: StandardRuleData): LegacyRuleFiles {
  const { shared } = data;
  const issues: RuleIssue[] = [];
  const take = <T>(res: CompileResult<T>): T | undefined => {
    if ('issues' in res) issues.push(...res.issues);
    return 'value' in res ? res.value : undefined;
  };
  const pt = take(compileProductTypeFiles(data.productTypes, shared));
  const recipientAliases = take(compileRecipientAliasesFile(shared.recipients));
  const settings = take(compileSettingsFile(shared.thresholds));
  const odooColumns = take(compileOdooColumnsFile(shared['odoo-columns']));
  const seasons = take(compileSeasonsFile(shared.seasons));
  const collectionChildren = take(compileCollectionChildrenFile(shared['collection-children']));
  if (issues.length || !pt || !recipientAliases || !settings || !odooColumns || !seasons || !collectionChildren) {
    throw new StandardRuleCompileError(issues);
  }
  const { retailPrices, bundlePrices, namingRules, descriptionRules } = pt;
  return deepFreeze({ retailPrices, bundlePrices, namingRules, recipientAliases, descriptionRules, settings, odooColumns, seasons, collectionChildren });
}
