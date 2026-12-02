// What a rules change would do to the products already checked, as data the review screen and the CLI turn into
// sentences: every (check item, status before → status after) that moved, with how many products and a few examples.
// Pure: the caller feeds it the results of the same products under the current rules and under the candidate rules.
// `PASS→FAIL` and `FAIL→PASS` come first (the changes a person acts on), then `→MANUAL` / `→NO_REFERENCE`, then the rest.

import { z } from 'zod';

export const IMPACT_AREAS = ['price', 'name', 'desc'] as const;
export type ImpactArea = (typeof IMPACT_AREAS)[number];

export const MAX_IMPACT_EXAMPLES = 20;

/** The status of an item the candidate rules no longer produce (it was there before): a change, never silently skipped. */
// (typed `: string` so the issue-code scanner of the sentence coverage test does not take it for a rule issue code)
export const MISSING: string = 'MISSING';

const Example = z.strictObject({
  handle: z.string(),
  sku: z.string().nullable(),
  title: z.string().nullable(),
  collection: z.string().optional(),
  /** The product is signed off (Done): it is not checked again by itself, so its results will not follow the new rules. */
  done: z.boolean(),
});
const Transition = z.strictObject({ item: z.string(), from: z.string(), to: z.string(), count: z.number().int(), examples: z.array(Example) });
export const ImpactSummarySchema = z.strictObject({
  /** Products with check results (the last check of each). */
  products: z.number().int(),
  changedProducts: z.number().int(),
  transitions: z.array(Transition),
  /** Products whose results changed in each area. */
  byArea: z.strictObject({ price: z.number().int(), name: z.number().int(), desc: z.number().int() }),
  /** Changed products that are Done. */
  doneAffected: z.number().int(),
  ms: z.number(),
});

export type ImpactExample = z.infer<typeof Example>;
export type ImpactTransition = z.infer<typeof Transition>;
export type ImpactSummary = z.infer<typeof ImpactSummarySchema>;

export interface ImpactSubject {
  readonly handle: string;
  readonly sku: string | null;
  readonly title: string | null;
  readonly collection?: string;
  readonly done: boolean;
}

type Result = { readonly check_item: string; readonly status: string };

/** Lower = shown first. */
function rank(t: Pick<ImpactTransition, 'from' | 'to'>): number {
  if (t.from === 'PASS' && t.to === 'FAIL') return 0;
  if (t.from === 'FAIL' && t.to === 'PASS') return 1;
  if (t.to === 'MANUAL') return 2;
  return t.to === 'NO_REFERENCE' ? 3 : 4;
}

export class ImpactAccumulator {
  private readonly groups = new Map<string, ImpactTransition>();
  private readonly changed = new Set<string>();
  private readonly changedDone = new Set<string>();
  private readonly byArea: Record<ImpactArea, number> = { price: 0, name: 0, desc: 0 };

  constructor(private readonly products: number) {}

  /** The results of one subject in one area: `before` under the current rules, `after` under the candidate. */
  add(subject: ImpactSubject, area: ImpactArea, before: readonly Result[], after: readonly Result[]): void {
    const now = new Map(after.map((r) => [r.check_item, r.status]));
    let moved = false;
    for (const b of before) {
      const to = now.get(b.check_item) ?? MISSING;
      if (to === b.status) continue;
      moved = true;
      this.count(subject, b.check_item, b.status, to);
    }
    if (!moved) return;
    this.byArea[area] += 1;
    this.changed.add(subject.handle);
    if (subject.done) this.changedDone.add(subject.handle);
  }

  private count(subject: ImpactSubject, item: string, from: string, to: string): void {
    const key = `${item}\u0000${from}\u0000${to}`;
    let group = this.groups.get(key);
    if (!group) this.groups.set(key, (group = { item, from, to, count: 0, examples: [] }));
    group.count += 1;
    if (group.examples.length >= MAX_IMPACT_EXAMPLES) return;
    const { handle, sku, title, collection, done } = subject;
    group.examples.push({ handle, sku, title, ...(collection !== undefined && { collection }), done });
  }

  finish(ms: number): ImpactSummary {
    const transitions = [...this.groups.values()].sort((a, b) => rank(a) - rank(b) || b.count - a.count);
    return {
      products: this.products,
      changedProducts: this.changed.size,
      transitions,
      byArea: { ...this.byArea },
      doneAffected: this.changedDone.size,
      ms,
    };
  }
}
