// The impact summary, pure: grouping of the status changes, their order (PASS→FAIL first), the examples cap, the Done
// flag, the per-area and per-product counts.
import { describe, expect, it } from 'vitest';
import { ImpactAccumulator, ImpactSummarySchema, MAX_IMPACT_EXAMPLES, type ImpactSubject } from '@/lib/rules/edit/impact-summary';

const subject = (n: number, done = false): ImpactSubject => ({ handle: `p${n}`, sku: `SKU${n}`, title: `Product ${n}`, collection: 'xmas', done });
const r = (check_item: string, status: string) => ({ check_item, status });

describe('ImpactAccumulator', () => {
  it('no difference → no product changed, no transition', () => {
    const acc = new ImpactAccumulator(2);
    acc.add(subject(1), 'price', [r('price', 'PASS')], [r('price', 'PASS')]);
    acc.add(subject(2), 'name', [r('name_pattern', 'FAIL')], [r('name_pattern', 'FAIL')]);
    expect(acc.finish(5)).toEqual({ products: 2, changedProducts: 0, transitions: [], byArea: { price: 0, name: 0, desc: 0 }, doneAffected: 0, ms: 5 });
  });

  it('groups by item and change, counts products, lists PASS→FAIL then FAIL→PASS then the rest', () => {
    const acc = new ImpactAccumulator(4);
    acc.add(subject(1), 'price', [r('price', 'MANUAL'), r('odoo_msrp', 'PASS')], [r('price', 'NO_REFERENCE'), r('odoo_msrp', 'PASS')]);
    acc.add(subject(2), 'price', [r('price', 'FAIL')], [r('price', 'PASS')]);
    acc.add(subject(3), 'price', [r('price', 'PASS')], [r('price', 'FAIL')]);
    acc.add(subject(4), 'price', [r('price', 'PASS')], [r('price', 'FAIL')]);
    const s = acc.finish(1);
    expect(s.transitions.map((t) => [t.item, t.from, t.to, t.count])).toEqual([
      ['price', 'PASS', 'FAIL', 2], ['price', 'FAIL', 'PASS', 1], ['price', 'MANUAL', 'NO_REFERENCE', 1],
    ]);
    expect(s.transitions[0]!.examples.map((e) => e.handle)).toEqual(['p3', 'p4']);
    expect(s.changedProducts).toBe(4);
    expect(s.byArea).toEqual({ price: 4, name: 0, desc: 0 });
  });

  it('a product changing in two areas counts once in changedProducts and once in each area', () => {
    const acc = new ImpactAccumulator(1);
    acc.add(subject(1), 'price', [r('price', 'PASS'), r('price_signals', 'PASS')], [r('price', 'FAIL'), r('price_signals', 'FAIL')]);
    acc.add(subject(1), 'name', [r('name_pattern', 'PASS')], [r('name_pattern', 'FAIL')]);
    const s = acc.finish(0);
    expect([s.changedProducts, s.byArea.price, s.byArea.name]).toEqual([1, 1, 1]);
    expect(s.transitions).toHaveLength(3);
  });

  it(`keeps at most ${MAX_IMPACT_EXAMPLES} examples per change but counts them all`, () => {
    const acc = new ImpactAccumulator(30);
    for (let i = 1; i <= 30; i++) acc.add(subject(i), 'desc', [r('desc_cover', 'PASS')], [r('desc_cover', 'FAIL')]);
    const [t] = acc.finish(0).transitions;
    expect([t!.count, t!.examples.length]).toEqual([30, MAX_IMPACT_EXAMPLES]);
    expect(t!.examples[0]).toEqual({ handle: 'p1', sku: 'SKU1', title: 'Product 1', collection: 'xmas', done: false });
  });

  it('flags a Done product in its examples and counts it once in doneAffected', () => {
    const acc = new ImpactAccumulator(2);
    acc.add(subject(1, true), 'price', [r('price', 'PASS'), r('price_signals', 'PASS')], [r('price', 'FAIL'), r('price_signals', 'FAIL')]);
    acc.add(subject(2, true), 'price', [r('price', 'PASS')], [r('price', 'PASS')]);
    const s = acc.finish(0);
    expect(s.doneAffected).toBe(1);
    expect(s.transitions.every((t) => t.examples.every((e) => e.done))).toBe(true);
  });

  it('a subject without a collection leaves the key out; the summary survives JSON and its schema', () => {
    const acc = new ImpactAccumulator(1);
    acc.add({ handle: 'a', sku: null, title: null, done: false }, 'price', [r('price', 'PASS')], [r('price', 'FAIL')]);
    const s = acc.finish(3);
    expect(s.transitions[0]!.examples[0]).toEqual({ handle: 'a', sku: null, title: null, done: false });
    expect(ImpactSummarySchema.parse(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });

  it('an item the candidate no longer produces is a change to MISSING, never skipped', () => {
    const acc = new ImpactAccumulator(1);
    acc.add(subject(1), 'price', [r('price', 'PASS'), r('odoo_msrp', 'PASS')], [r('price', 'PASS')]);
    const s = acc.finish(0);
    expect(s.transitions.map((t) => [t.item, t.from, t.to, t.count])).toEqual([['odoo_msrp', 'PASS', 'MISSING', 1]]);
    expect(s.changedProducts).toBe(1);
  });
});
