// computeRuleImpact / computeDraftImpact on a real database: the REAL checkers run twice (current rules and candidate
// rules) over the same products and the same catalog data, so a difference can only come from the rules.
import { describe, expect, it } from 'vitest';
import { buildCheckers } from '@/lib/checks/context';
import { runChecks } from '@/lib/checks/runner';
import { checkRulesOf, computeDraftImpact } from '@/lib/rules/edit/draft-impact';
import { loadRulesBase } from '@/lib/rules/edit/read-rules-base';
import { readCatalogInput } from '@/lib/scan/catalog-input';
import { impactProducts } from '@/lib/rules/edit/impact-products';
import { markDone } from '@/lib/signoff/done';
import { productRow } from '@/lib/scan/product-store';
import { RuleDraftError } from '@/lib/rules/edit/rule-draft-errors';
import { useTempDb } from '../db/helpers/temp-db';
import { CARD, cardEdit, deps } from './rule-drafts-fixtures';
import { cardAt14, impactDb, statusOf } from './impact-fixtures';

describe('rule impact on a real database', () => {
  const temp = useTempDb();

  it('impactProducts: the products that have check results, by handle', async () => {
    const h = await impactDb(temp);
    expect(impactProducts(h).map((p) => p.handle)).toEqual(['fox', 'moose', 'owl', 'penguin', 'tree']);
  });

  it('a price change of one profile: exactly one product moves (PASS→FAIL against Odoo, PASS→MANUAL on the price), with its example', async () => {
    const h = await impactDb(temp);
    expect(statusOf(h, 'tree', 'price')).toBe('PASS');
    const s = await computeDraftImpact(h, cardAt14(), { deps });
    expect([s.products, s.changedProducts, s.doneAffected]).toEqual([5, 1, 0]);
    expect(s.transitions.map((t) => [t.item, t.from, t.to, t.count])).toEqual([['odoo_msrp', 'PASS', 'FAIL', 1], ['price', 'PASS', 'MANUAL', 1]]);
    const tree = { handle: 'tree', sku: 'LP16003', title: 'Tree Pop-Up Card', collection: 'xmas', done: false };
    expect(s.transitions.map((t) => t.examples)).toEqual([[tree], [tree]]);
    expect([s.byArea.price, s.byArea.name, s.byArea.desc]).toEqual([1, 0, 0]);
    expect(s.ms).toBeGreaterThanOrEqual(0);
  });

  it('the rules as they are (the same card, unchanged group) → 0 products change: no drift from the data', async () => {
    const h = await impactDb(temp);
    const s = await computeDraftImpact(h, { kind: 'unit', unit: CARD, value: (cardEdit('card') as { value: unknown }).value }, { deps });
    expect([s.products, s.changedProducts, s.transitions, s.doneAffected]).toEqual([5, 0, [], 0]);
  });

  it('a Done product is counted and flagged: it will not be re-checked by itself', async () => {
    const h = await impactDb(temp);
    markDone(h, productRow(h, 'tree')!, 'checked by hand');
    const s = await computeDraftImpact(h, cardAt14(), { deps });
    expect(s.changedProducts).toBe(1);
    expect(s.doneAffected).toBe(1);
    expect(s.transitions[0]!.examples[0]!.done).toBe(true);
  });

  it('it reads, never writes: check results and rules stay as they were', async () => {
    const h = await impactDb(temp);
    const dump = () => JSON.stringify(h.sqlite.prepare('select * from check_results order by handle, check_item').all());
    const before = dump();
    const version = h.sqlite.prepare("select value from meta where key='rules_version'").get();
    await computeDraftImpact(h, cardAt14(), { deps });
    expect(dump()).toBe(before);
    expect(h.sqlite.prepare("select value from meta where key='rules_version'").get()).toEqual(version);
  });

  it('progress is reported per product up to the total; a throwing callback stops the run', async () => {
    const h = await impactDb(temp);
    const seen: [number, number][] = [];
    await computeDraftImpact(h, cardAt14(), { deps, onProgress: (d, t) => seen.push([d, t]) });
    expect(seen.at(-1)).toEqual([5, 5]);
    expect(seen.every(([d, t]) => d <= t)).toBe(true);
    await expect(computeDraftImpact(h, cardAt14(), { deps, onProgress: () => { throw new Error('stop here'); } })).rejects.toThrow('stop here');
  });

  it('a change that cannot be applied has no impact: DRAFT_BLOCKED', async () => {
    const h = await impactDb(temp);
    const bad = { kind: 'unit', unit: CARD, value: { configuration: 'Lovepop Card' } } as const;
    await expect(computeDraftImpact(h, bad, { deps })).rejects.toThrow(RuleDraftError);
    await expect(computeDraftImpact(h, bad, { deps })).rejects.toMatchObject({ code: 'DRAFT_BLOCKED' });
  });

  it('"current" is what the app shows: the checkers rebuilt from the stored rules give every stored status', async () => {
    const h = await impactDb(temp);
    const checkers = buildCheckers(readCatalogInput(h), checkRulesOf(loadRulesBase(h, deps).set.data));
    const products = impactProducts(h);
    const results = runChecks(checkers, products);
    const stored = new Map((h.sqlite.prepare('select handle, check_item, status from check_results').all() as { handle: string; check_item: string; status: string }[]).map((r) => [`${r.handle}/${r.check_item}`, r.status]));
    let compared = 0;
    for (const area of ['price', 'name', 'desc'] as const) {
      for (const [p, rs] of results[area]) for (const r of rs) {
        expect(r.status, `${p.handle}/${r.check_item}`).toBe(stored.get(`${p.handle}/${r.check_item}`));
        compared += 1;
      }
    }
    expect(compared).toBe(stored.size);
    expect(compared).toBeGreaterThan(0);
  });

  it('it yields to the event loop between steps: a timer and an immediate run during the computation', async () => {
    const h = await impactDb(temp);
    const ran: string[] = [];
    setImmediate(() => ran.push('immediate'));
    setTimeout(() => ran.push('timer'), 0);
    await computeDraftImpact(h, cardAt14(), { deps });
    expect(ran).toContain('immediate');
    // a timer that is due is served between two steps too
    const later: string[] = [];
    await computeDraftImpact(h, cardAt14(), { deps, onProgress: (done) => { if (done === 0) setTimeout(() => later.push('timer'), 1); } });
    expect(later).toEqual(['timer']);
  });
});
