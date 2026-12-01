// The golden check results (what the checkers really produced for real products) are the oracle: every
// (check item, status) pair in them must be described by at least one active catalog rule — a rule that lists the item
// in `check_items` and the status in `outcomes`. The committed sample (111 products) always runs; the full set
// (`large/`, local only) runs where it exists. Coarse on purpose: a rule says which statuses it can give, not which
// item gets which (see the phase file, risk "coverage is coarse").

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AUTO_CHECK_ITEMS, type CheckItem } from '@/lib/domain/check-items';
import type { CatalogRule } from '@/lib/rules/catalog/catalog-schema';
import { readCatalogYaml } from '@/lib/rules/sources/yaml/read-catalog-yaml';

const GOLDEN = path.join(process.cwd(), 'tests', 'fixtures', 'golden');
const SAMPLE = path.join(GOLDEN, 'check-results-sample.jsonl');
const LARGE = path.join(GOLDEN, 'large', 'check-results.jsonl');

/** Distinct `check_item|status` pairs of a golden JSONL file with their counts. */
function pairsOf(file: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line) continue;
    const { check_item: item, status } = JSON.parse(line) as { check_item: string; status: string };
    out.set(`${item}|${status}`, (out.get(`${item}|${status}`) ?? 0) + 1);
  }
  return out;
}

const describes = (rules: readonly CatalogRule[], item: string, status: string): string[] =>
  rules.filter((r) => r.status === 'active' && r.check_items.includes(item as CheckItem) && r.outcomes.some((o) => o.status === status)).map((r) => r.id);

function missingPairs(file: string, rules: readonly CatalogRule[]): string[] {
  return [...pairsOf(file).keys()].filter((k) => describes(rules, ...(k.split('|') as [string, string])).length === 0).sort();
}

describe('golden check results vs the rule catalog', () => {
  const { rules } = readCatalogYaml();

  it('the matcher finds a rule that describes a pair, and reports one that does not', () => {
    expect(describes(rules, 'odoo_msrp', 'MANUAL')).toContain('PRICE-ODOO-MSRP');
    expect(describes(rules, 'odoo_compare_at', 'FAIL')).toEqual([]);
    expect(describes(rules, 'price', 'SKIPPED')).toContain('PRE-NOT-AUDITED');
  });

  it('the sample holds every automatic check item (so the test means something)', () => {
    const items = new Set([...pairsOf(SAMPLE).keys()].map((k) => k.split('|')[0]));
    expect([...items].sort()).toEqual([...AUTO_CHECK_ITEMS].sort());
  });

  it('every (check item, status) pair of the committed sample is described', () => {
    expect(missingPairs(SAMPLE, rules)).toEqual([]);
  });

  it.skipIf(!fs.existsSync(LARGE))('every (check item, status) pair of the full golden set is described', () => {
    expect(missingPairs(LARGE, rules)).toEqual([]);
  });
});
