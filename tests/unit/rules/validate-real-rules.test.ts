// The cross-unit checks on today's real rules (the importer on the Python copies of this checkout, with the real
// bubble list) and the repo catalog (phase 05): nothing blocks, and every warning is one we know, by code and count,
// with the reason it stays. A new warning, or one more of a known code, fails here: decide, then record it below.
import { describe, expect, it } from 'vitest';
import { blockingIssuesBeforeWrite } from '@/lib/rules/import/validate-before-write';
import { formatIssue } from '@/lib/rules/rule-issue';
import { isBlockingIssue } from '@/lib/rules/standard/issue-severity';
import { validateRuleSet } from '@/lib/rules/standard/validate-standard-rules';
import { checkRulesImport } from '@/scripts/rules-sync/check-rules-import';
import { realModel } from './rule-tables-test-db';
import { realCatalog } from './validation-base-fixture';

/** Known warnings on the real rules: code → how many, and why it is accepted (Python runs with it). */
const EXPECTED_WARNINGS: Readonly<Record<string, { count: number; reason: string }>> = {
  UNUSED_PACKS: {
    count: 1,
    reason: 'Little Blooms is priced by peer mode (retail fixed_by_pack_size 5 = $20); its bundle_prices.yaml pack entry is never read. Kept as Python has it.',
  },
  NAME_PATTERN_OVERLAP: {
    count: 1,
    reason: 'Paperpop Card Pack lists "{name} {n}-Pack" itself, the pattern of the pack set (&pack) of the other packs; the configuration comes from Odoo, so both are right.',
  },
};
/** Info is only counted; these are the codes it may have. */
const INFO_CODES = ['NULL_PRICE_UNCONFIRMED', 'RULE_WITHOUT_DECISION'];

const issues = () => validateRuleSet({ catalog: realCatalog(), data: realModel() });
const countBy = (codes: readonly string[]) => codes.reduce<Record<string, number>>((n, c) => ({ ...n, [c]: (n[c] ?? 0) + 1 }), {});

describe('validateRuleSet on the real rules', () => {
  it('no blocking issue, and the pre-write check of the importer passes', () => {
    expect(issues().filter(isBlockingIssue).map(formatIssue)).toEqual([]);
    expect(blockingIssuesBeforeWrite(realModel()).map(formatIssue)).toEqual([]);
  });

  it('the warnings are exactly EXPECTED_WARNINGS (by code and count)', () => {
    const warnings = issues().filter((i) => i.severity === 'warning');
    const want = Object.fromEntries(Object.entries(EXPECTED_WARNINGS).map(([code, w]) => [code, w.count]));
    expect(countBy(warnings.map((i) => i.code)), warnings.map(formatIssue).join('\n')).toEqual(want);
    for (const w of Object.values(EXPECTED_WARNINGS)) expect(w.reason.length).toBeGreaterThan(20);
  });

  it('a dangling catalog param or a price method without its one PRICE-REF rule never passes', () => {
    expect(issues().filter((i) => i.code === 'CATALOG_PARAM_DANGLING' || i.code === 'PRICE_METHOD_RULE').map(formatIssue)).toEqual([]);
  });

  it('info is only of the counted codes', () => {
    const info = issues().filter((i) => i.severity === 'info');
    expect([...new Set(info.map((i) => i.code))].sort()).toEqual(INFO_CODES);
  });

  it('rules:check --warnings prints them grouped by code and still exits 0', () => {
    const out = checkRulesImport(process.cwd(), { warnings: true });
    expect(out.code).toBe(0);
    expect(out.lines).toEqual([
      'rules:check warnings (2), by code:',
      '  NAME_PATTERN_OVERLAP (1)',
      '    product-types/paperpop-card-pack › name.patterns[={name} {n}-Pack]: title pattern "{name} {n}-Pack" is also used by product-types/bookmark-card-pack',
      '  UNUSED_PACKS (1)',
      '    product-types/little-blooms › price.packs: price method peer_mode never reads packs: 1 pack is never used',
      'rules:check: OK (72 product types, 8 shared units)',
    ]);
    expect(checkRulesImport(process.cwd()).lines).toEqual(['rules:check: OK (72 product types, 8 shared units)']);
  });
});
