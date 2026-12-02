// Server side of the "Sửa quy tắc này" chips: the rules as they are now (loadAllRules, cached per rules version) read once per
// page request into the links of the result rows. The loaders of the result pages add the map as one new field.

import { loadAllRules } from '@/lib/rules/load-all-rules';
import { ruleLinksForRows, type RuleLinkMap } from '@/lib/rules/locate/rule-links-for-rows';

/** Links of the rows a page shows. A rules problem leaves the page without chips instead of failing it: the chip is a shortcut, not part of the result. */
export function ruleLinksOfRows(rows: Iterable<{ configuration: string; item: string; status: string }>): RuleLinkMap {
  try {
    const { model } = loadAllRules();
    return ruleLinksForRows(rows, { catalog: model.catalog, productTypes: model.units.productTypes });
  } catch (err) {
    console.error('[rule-links] rule links unavailable:', err);
    return {};
  }
}
