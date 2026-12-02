// The checks of a whole rule set (phase 05): the catalog (repo) with the rules data (database). Pure: no file, no
// database. Used before the seed is written (lib/rules/import/validate-before-write.ts),
// by loadAllRules (phase 06), the rules page (phase 07) and validateUnitChange. Rerunning it all is cheap (72 product
// types). Every issue names its unit and the field; a check across units lists the other units in `related`.
//
// What blocks is decided by the severity table (issue-severity.ts) for the given source of truth. The compiler runs
// here too: its refusals (an unknown pattern set, a repeated configuration or list key, a compiled shape the old
// schemas refuse) are blocking issues of the same codes. A `compiled/<file>` issue lists in `related` the units that
// old file is built from (the 4 checker files: every product type too).

import type { CatalogRule } from '../catalog/catalog-schema';
import { productTypeUnitKey, sharedUnitKey, UNKNOWN_PATTERN_SET, type RuleIssue } from '../rule-issue';
import {
  compileCollectionChildrenFile,
  compileOdooColumnsFile,
  compileRecipientAliasesFile,
  compileSeasonsFile,
  compileSettingsFile,
} from './compile-description-and-shared';
import type { CompileResult, LegacyFileKey } from './compile-legacy-file-result';
import type { CompileProductType } from './compile-price-rules';
import { compileProductTypeFiles } from './compile-standard-rules';
import { withSeverity, type RulesSourceOfTruth } from './issue-severity';
import { compareSlugs, productTypeSlug } from './product-type-slug';
import type { ProductType } from './schemas-product-type';
import { SHARED_UNIT_NAMES, type SharedUnitName } from './schemas-shared';
import type { StandardRuleData } from './standard-rule-data';
import { validateCardBouquets, validatePriceEntries } from './validate-price-entries';
import { validateNamePatterns } from './validate-name-patterns';
import { validateProfile } from './validate-profiles';
import { validateReferences } from './validate-references';
import { validateSharedUnits } from './validate-shared-units';
import { validateWordListsAndDecisions } from './validate-word-lists-and-decisions';

/** The model every check takes: the catalog of the repo and the rules data. */
export interface StandardRuleSet {
  readonly catalog: readonly CatalogRule[];
  readonly data: StandardRuleData;
}

export interface ValidateOptions {
  /** Default RULES_SOURCE_OF_TRUTH; 'app' gives the severities after the cutover. */
  readonly sourceOfTruth?: RulesSourceOfTruth;
}

const COMPILED = 'compiled/';
/** Old file → the shared units it is built from; `true`: every product type feeds it too. */
const COMPILED_FROM: Readonly<Record<LegacyFileKey, readonly [readonly SharedUnitName[], boolean]>> = {
  retailPrices: [['title-keywords'], true],
  bundlePrices: [[], true],
  namingRules: [['naming', 'spelling'], true],
  descriptionRules: [['thresholds', 'spelling'], true],
  recipientAliases: [['recipients'], false],
  settings: [['thresholds'], false],
  odooColumns: [['odoo-columns'], false],
  seasons: [['seasons'], false],
  collectionChildren: [['collection-children'], false],
};

/** The other units of a compiler refusal: a pattern set lives in shared/naming; an old file is built from its units. */
function compileRelated(issue: RuleIssue, profiles: readonly CompileProductType[]): string[] {
  if (issue.code === UNKNOWN_PATTERN_SET) return [sharedUnitKey('naming')];
  if (!issue.unit.startsWith(COMPILED)) return [];
  const from = COMPILED_FROM[issue.unit.slice(COMPILED.length) as LegacyFileKey];
  return from ? [...from[0].map(sharedUnitKey), ...(from[1] ? profiles.map((pt) => pt.unit) : [])] : [];
}

function compileIssues(data: StandardRuleData, profiles: readonly CompileProductType[]): RuleIssue[] {
  const { shared } = data;
  const results: CompileResult<unknown>[] = [
    compileProductTypeFiles(data.productTypes, shared),
    compileRecipientAliasesFile(shared.recipients),
    compileSettingsFile(shared.thresholds),
    compileOdooColumnsFile(shared['odoo-columns']),
    compileSeasonsFile(shared.seasons),
    compileCollectionChildrenFile(shared['collection-children']),
  ];
  return results.flatMap((r) => ('issues' in r ? r.issues : [])).map((issue) => {
    const related = compileRelated(issue, profiles);
    return related.length ? { ...issue, related } : issue;
  });
}

/** Product types in compile order (slug, code units), each configuration and slug once: the compiler reports a repeat. */
function inCompileOrder(list: readonly ProductType[]): CompileProductType[] {
  const sorted = list.map((product) => ({ product, slug: productTypeSlug(product.configuration) })).sort((a, b) => compareSlugs(a.slug, b.slug));
  const seen = new Set<string>();
  const out: CompileProductType[] = [];
  for (const { product, slug } of sorted) {
    if (seen.has(slug)) continue; // same configuration or same slug: DUPLICATE_CONFIGURATION from the compiler
    seen.add(slug);
    out.push({ product, unit: productTypeUnitKey(slug) });
  }
  return out;
}

export function validateRuleSet(model: StandardRuleSet, opts: ValidateOptions = {}): RuleIssue[] {
  const { shared } = model.data;
  const profiles = inCompileOrder(model.data.productTypes);
  const issues = [
    ...compileIssues(model.data, profiles),
    ...profiles.flatMap((pt) => [...validateProfile(pt), ...validatePriceEntries(pt)]),
    ...validateCardBouquets(profiles),
    ...validateNamePatterns(profiles, shared.naming),
    ...validateSharedUnits(shared),
    ...validateReferences(model.catalog, shared, profiles),
    ...profiles.flatMap((pt) => validateWordListsAndDecisions(pt.unit, pt.product)),
    ...SHARED_UNIT_NAMES.flatMap((name) => validateWordListsAndDecisions(sharedUnitKey(name), shared[name])),
  ];
  return issues.map((issue) => withSeverity(issue, opts.sourceOfTruth));
}
