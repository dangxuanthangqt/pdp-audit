// The check an imported model must pass before it is written to the database (nothing is written otherwise): the
// whole-set validation of phase 05 with the repo catalog. Only blocking issues refuse the write (a unit's schema, a
// repeated key, an unknown pattern set, a missing required Odoo column, a compiled shape the old schemas refuse, …);
// warnings are for the rules page and never stop an import (until the cutover Python runs with all of them).

import type { CatalogRule } from '../catalog/catalog-schema';
import { formatIssue, type RuleIssue } from '../rule-issue';
import { readCatalogYaml } from '../sources/yaml/read-catalog-yaml';
import { isBlockingIssue } from '../standard/issue-severity';
import type { StandardRuleData } from '../standard/standard-rule-data';
import { validateRuleSet } from '../standard/validate-standard-rules';

/** The repo catalog. Its problems only change warnings here (npm test gates the catalog), so they are logged, not raised. */
function repoCatalog(): readonly CatalogRule[] {
  const { rules, issues } = readCatalogYaml();
  if (issues.length) console.warn(`[rules-import] the rule catalog has ${issues.length} problem(s); warnings only:\n${issues.map(formatIssue).join('\n')}`);
  return rules;
}

/** `catalog`: default the repo catalog. */
export function blockingIssuesBeforeWrite(data: StandardRuleData, catalog: readonly CatalogRule[] = repoCatalog()): RuleIssue[] {
  return validateRuleSet({ catalog, data }).filter(isBlockingIssue);
}
