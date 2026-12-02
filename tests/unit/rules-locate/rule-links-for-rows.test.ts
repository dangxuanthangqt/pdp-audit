// The result rows of a page → the places to edit, computed once per (configuration, check item) pair. Real catalog and real
// rules (the seed), no stubs; resolveRuleTargets itself is covered by resolve-rule-targets.test.ts.
import { describe, expect, it, vi } from 'vitest';
import { resolveRuleTargets } from '@/lib/rules/locate/resolve-rule-targets';
import { ruleLinkKey, ruleLinksForRows } from '@/lib/rules/locate/rule-links-for-rows';
import { readCatalogYaml } from '@/lib/rules/sources/yaml/read-catalog-yaml';
import { realModel } from '../rules/rule-tables-test-db';

vi.mock('@/lib/rules/locate/resolve-rule-targets', async (original) => {
  const real = await original<typeof import('@/lib/rules/locate/resolve-rule-targets')>();
  return { ...real, resolveRuleTargets: vi.fn(real.resolveRuleTargets) };
});

const source = { catalog: readCatalogYaml().rules, productTypes: realModel().productTypes };
const row = (item: string, status: string, configuration = 'Bookmark Card') => ({ configuration, item, status });
const brief = (links: ReturnType<typeof ruleLinksForRows>, configuration: string, item: string) =>
  links[ruleLinkKey(configuration, item)]?.map((t) => (t.kind === 'new-profile' ? 'new-profile' : `${t.kind}:${t.unit}.${t.field}`));

describe('ruleLinksForRows', () => {
  it('only FAIL, MANUAL and NO_REFERENCE rows get an entry; PASS and SKIPPED stay out so the table stays short', () => {
    const links = ruleLinksForRows(
      [row('price', 'FAIL'), row('desc_spelling', 'MANUAL'), row('odoo_msrp', 'NO_REFERENCE'), row('name_pattern', 'PASS'), row('name_format', 'SKIPPED')],
      source,
    );
    expect(Object.keys(links).sort()).toEqual([ruleLinkKey('Bookmark Card', 'desc_spelling'), ruleLinkKey('Bookmark Card', 'odoo_msrp'), ruleLinkKey('Bookmark Card', 'price')].sort());
  });

  it('a fixed-price profile: its own price first, then the shared numbers; a configuration with no profile points to adding one', () => {
    const links = ruleLinksForRows([row('price', 'FAIL'), row('price', 'NO_REFERENCE', 'Some Brand New Product Line')], source);
    expect(brief(links, 'Bookmark Card', 'price')).toEqual(['profile:bookmark-card.price', 'shared:thresholds.old_sku_max', 'shared:title-keywords.title_edge_cases']);
    expect(brief(links, 'Some Brand New Product Line', 'price')).toEqual(['new-profile']);
  });

  it('an item whose rules read nothing is kept with no target, so the page can say it is fixed in the app', () => {
    const links = ruleLinksForRows([row('name_pack_hyphen', 'FAIL')], source);
    expect(links[ruleLinkKey('Bookmark Card', 'name_pack_hyphen')]).toEqual([]);
  });

  it('a row with no configuration (a product Odoo does not know) gets no entry: there is no type to edit or to add a rule for', () => {
    expect(ruleLinksForRows([row('price', 'MANUAL', ''), row('desc_spelling', 'MANUAL', '  ')], source)).toEqual({});
  });

  it('the rules are read once per (configuration, item) pair, however many rows share it', () => {
    vi.mocked(resolveRuleTargets).mockClear();
    const rows = Array.from({ length: 50 }, (_, i) => row(i % 2 ? 'price' : 'desc_spelling', i % 3 ? 'FAIL' : 'MANUAL'));
    ruleLinksForRows(rows, source);
    expect(resolveRuleTargets).toHaveBeenCalledTimes(2);
  });
});
