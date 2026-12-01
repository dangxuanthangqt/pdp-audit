// The Python copies → the 8 shared units of the model (raw values; the unit schemas parse them afterwards). Old maps
// keyed by free text become ordered lists with their natural key (trademarks, recipients, occasions, parents, columns),
// in file order. `description_rules.yaml` carrying `old_sku_max`, or `title_edge_cases: null`, has no place in the
// model and is refused (both are outside the surveyed shapes). The values still point into the loaders' frozen objects:
// the caller clones the result before changing it.

import type { RuleIssue } from '../rule-issue';
import type { SharedUnitName } from '../standard/schemas-shared';
import { importError, PYTHON_SHAPE_UNKNOWN } from './import-issues';
import type { NamingPatternSets } from './anchor-pattern-sets';
import type { PythonCopies } from './read-python-copies';

type Obj = Record<string, unknown>;
const opt = (key: string, v: unknown): Obj => (v === undefined ? {} : { [key]: v });

export function sharedUnitsOf(c: PythonCopies, sets: NamingPatternSets, issues: RuleIssue[]): Record<SharedUnitName, Obj> {
  if ('old_sku_max' in c.description) {
    issues.push(importError(PYTHON_SHAPE_UNKNOWN, 'rules/description_rules.yaml', 'old_sku_max', 'old_sku_max belongs in config/settings.yaml (the survey found none here)'));
  }
  if (c.retail.title_edge_cases === null) {
    issues.push(importError(PYTHON_SHAPE_UNKNOWN, 'rules/retail_prices.yaml', 'title_edge_cases', 'title_edge_cases: null is not in the surveyed table (remove the key or list the cases)'));
  }
  const { occasions, ...seasonScalars } = c.seasons;
  const edgeCases = c.retail.title_edge_cases?.map((e) => ({ keyword: e.keyword, ...opt('status', e.status), reason: e.reason }));
  const trademarks = c.naming.trademarks && Object.entries(c.naming.trademarks).map(([word, form]) => ({ word, form }));
  const recipients = c.recipients.recipients && Object.entries(c.recipients.recipients).map(([recipient, words]) => ({ recipient, words }));
  const resolution = c.odooColumns.resolution && Object.entries(c.odooColumns.resolution).map(([key, text]) => `${key}: ${text}`);
  return {
    thresholds: { ...opt('old_sku_max', c.settings.old_sku_max), ...opt('wreath_new_min', c.settings.wreath_new_min), ...opt('min_paragraph_words', c.description.min_paragraph_words) },
    'title-keywords': opt('title_edge_cases', edgeCases),
    naming: {
      ...opt('pattern_sets', Object.keys(sets.sets).length ? sets.sets : undefined),
      ...opt('trademarks', trademarks),
      ...opt('capitalization_whitelist', c.naming.capitalization_whitelist),
    },
    spelling: { ...opt('brand_words', c.naming.spellcheck_whitelist), ...opt('description_words', c.description.spell_whitelist) },
    recipients: { ...opt('language_prefixes', c.recipients.language_prefixes), ...opt('recipients', recipients) },
    'odoo-columns': { columns: Object.entries(c.odooColumns.columns).map(([field, header]) => ({ field, header })), ...opt('notes', resolution) },
    seasons: { ...seasonScalars, occasions: Object.entries(occasions).map(([occasion, o]) => ({ occasion, ...o })) },
    'collection-children': { parents: Object.entries(c.collectionChildren).map(([parent, children]) => ({ parent, children })) },
  };
}
