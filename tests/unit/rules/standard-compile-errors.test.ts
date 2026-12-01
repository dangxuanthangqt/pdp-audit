import { describe, expect, it } from 'vitest';
import { formatIssue, type RuleIssue } from '@/lib/rules/rule-issue';
import {
  compileCollectionChildrenFile,
  compileOdooColumnsFile,
  compileRecipientAliasesFile,
  compileSeasonsFile,
  compileSettingsFile,
} from '@/lib/rules/standard/compile-description-and-shared';
import type { CompileResult } from '@/lib/rules/standard/compile-legacy-file-result';
import { compileProductTypeFiles, compileStandardRules, StandardRuleCompileError } from '@/lib/rules/standard/compile-standard-rules';
import type { StandardRuleData } from '@/lib/rules/standard/standard-rule-data';
import { dump } from './legacy-rule-files-ordered-dump';
import { minimalModel } from './standard-minimal-fixture';

const lines = (issues: readonly RuleIssue[]) => issues.map((i) => `${i.code} ${formatIssue(i)}`);
const compileError = (data: StandardRuleData): string[] => {
  try {
    compileStandardRules(data);
  } catch (e) {
    if (e instanceof StandardRuleCompileError) return lines(e.issues);
    throw e;
  }
  return [];
};
const edit = (f: (d: StandardRuleData) => void) => {
  const d = minimalModel();
  f(d);
  return compileError(d);
};
const pt = (d: StandardRuleData, cfg: string) => d.productTypes.find((p) => p.configuration === cfg)!;
const issuesOf = <T>(r: CompileResult<T>) => ('issues' in r ? lines(r.issues) : []);
const valueOf = <T>(r: CompileResult<T>): T => {
  if ('issues' in r) throw new Error(lines(r.issues).join('\n'));
  return r.value;
};

describe('compileStandardRules refuses a model it cannot compile without losing data (phase 05 codes)', () => {
  it.each<[string, (d: StandardRuleData) => void, string[]]>([
    ['unknown pattern set', (d) => (pt(d, 'Wreath & Card Bundle').name = { pattern_set: 'bundles' }), ['UNKNOWN_PATTERN_SET product-types/wreath-and-card-bundle › name.pattern_set: no pattern set "bundles" in shared/naming']],
    ['two product types, one configuration', (d) => d.productTypes.push({ ...pt(d, 'Centerpiece') }), ['DUPLICATE_CONFIGURATION product-types/centerpiece › configuration: "Centerpiece" is defined twice']],
    ['same slug', (d) => d.productTypes.push({ ...pt(d, 'Centerpiece'), configuration: 'CenterPiece' }), ['DUPLICATE_CONFIGURATION product-types/centerpiece › configuration: slug "centerpiece" is used by "Centerpiece" and "CenterPiece"']],
    ['repeated pack size', (d) => (pt(d, 'Paperpop Card Pack').price as { by_pack_size: { size: number }[] }).by_pack_size.push({ size: 36 }), ['DUPLICATE_LIST_KEY product-types/paperpop-card-pack › price.by_pack_size[2].size: 36 is listed twice']],
    ['repeated fixed pack size', (d) => (pt(d, 'Little Blooms').price as { fixed_by_pack_size: { size: number }[] }).fixed_by_pack_size.push({ size: 5 }), ['DUPLICATE_LIST_KEY product-types/little-blooms › price.fixed_by_pack_size[1].size: 5 is listed twice']],
    ['repeated manual price', (d) => {
      const p = pt(d, 'Bouquet & Sentiment Card').price as { manual_prices: { license: string; price: number; note: string }[] };
      p.manual_prices.push({ license: 'non_license', price: 26, note: 'again' });
    }, ['DUPLICATE_LIST_KEY product-types/bouquet-and-sentiment-card › price.manual_prices[3].price: non_license 26 is listed twice']],
    ['repeated trademark word', (d) => d.shared.naming.trademarks!.push({ word: 'Paperpop', form: 'Paperpop™' }), ['DUPLICATE_LIST_KEY shared/naming › trademarks[3].word: "Paperpop" is listed twice']],
    ['repeated recipient', (d) => d.shared.recipients.recipients!.push({ recipient: 'Any mom', words: [] }), ['DUPLICATE_LIST_KEY shared/recipients › recipients[5].recipient: "Any mom" is listed twice']],
    ['repeated occasion', (d) => d.shared.seasons.occasions.push({ occasion: 'Kwanzaa' }), ['SEASON_DUPLICATE_OCCASION shared/seasons › occasions[5].occasion: "Kwanzaa" is listed twice']],
    ['repeated parent', (d) => d.shared['collection-children'].parents.push({ parent: 'empty-parent', children: [] }), ['CHILDREN_DUPLICATE_PARENT shared/collection-children › parents[2].parent: "empty-parent" is listed twice']],
    ['repeated column', (d) => d.shared['odoo-columns'].columns.push({ field: 'sku', header: 'sku2' }), ['ODOO_COLUMN_DUPLICATE_FIELD shared/odoo-columns › columns[5].field: "sku" is listed twice']],
  ])('%s', (_name, change, want) => expect(edit(change)).toEqual(want));

  it('re-parses the result with the old schemas, so a shape the checkers do not take is caught here', () => {
    // A pack size of 0 cannot come out of the model schema; built by hand to reach the last guard.
    const got = edit((d) => ((pt(d, 'Lovepop Card Pack').price as { packs: { size: number }[] }).packs[0]!.size = 0));
    expect(got).toEqual(['COMPILED_SHAPE_INVALID compiled/bundlePrices › packs[3].size: Too small: expected number to be >0']);
  });

  it('collects the issues of every file in one error', () => {
    const got = edit((d) => {
      pt(d, 'Wreath & Card Bundle').name = { pattern_set: 'bundles' };
      d.shared.seasons.occasions.push({ occasion: 'Kwanzaa' });
    });
    expect(got.map((l) => l.split(' ')[0])).toEqual(['UNKNOWN_PATTERN_SET', 'SEASON_DUPLICATE_OCCASION']);
  });
});

describe('per-file entry points: each file compiles from its own units only (phase 06)', () => {
  const whole = compileStandardRules(minimalModel());

  it('give the same frozen values as the whole compile', () => {
    const { shared, productTypes } = minimalModel();
    const parts = {
      ...valueOf(compileProductTypeFiles(productTypes, shared)),
      recipientAliases: valueOf(compileRecipientAliasesFile(shared.recipients)),
      settings: valueOf(compileSettingsFile(shared.thresholds)),
      odooColumns: valueOf(compileOdooColumnsFile(shared['odoo-columns'])),
      seasons: valueOf(compileSeasonsFile(shared.seasons)),
      collectionChildren: valueOf(compileCollectionChildrenFile(shared['collection-children'])),
    };
    for (const [key, value] of Object.entries(parts)) {
      expect(dump(value), key).toEqual(dump(whole[key as keyof typeof whole]));
      expect(Object.isFrozen(value), key).toBe(true);
    }
  });

  it('a broken product type does not stop seasons, Odoo columns or bubbles', () => {
    const d = minimalModel();
    pt(d, 'Wreath & Card Bundle').name = { pattern_set: 'bundles' };
    expect(issuesOf(compileProductTypeFiles(d.productTypes, d.shared))).toHaveLength(1);
    expect(issuesOf(compileSeasonsFile(d.shared.seasons))).toEqual([]);
    expect(issuesOf(compileOdooColumnsFile(d.shared['odoo-columns']))).toEqual([]);
    expect(issuesOf(compileCollectionChildrenFile(d.shared['collection-children']))).toEqual([]);
  });

  it('return issues instead of throwing', () => {
    const d = minimalModel();
    d.shared['odoo-columns'].columns.push({ field: 'sku', header: 'x' });
    expect(issuesOf(compileOdooColumnsFile(d.shared['odoo-columns']))).toEqual(['ODOO_COLUMN_DUPLICATE_FIELD shared/odoo-columns › columns[5].field: "sku" is listed twice']);
  });
});
