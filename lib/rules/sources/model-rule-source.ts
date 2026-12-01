// A rule source holding a model in memory: tests and the equivalence gate (phase 04). It never changes, so its version
// is constant. The data is copied and frozen, so the caller may keep changing its own object.

import { deepFreeze } from '../deep-freeze';
import { productTypeUnitKey, sharedUnitKey } from '../rule-issue';
import { compareSlugs, productTypeSlug } from '../standard/product-type-slug';
import type { StandardRuleData } from '../standard/standard-rule-data';
import type { RuleSource, RuleSourceSnapshot } from './rule-source';

/** A model source never changes. */
export const MODEL_SOURCE_VERSION = '1';

let created = 0;

export function createModelRuleSource(data: StandardRuleData, opts: { id?: string } = {}): RuleSource {
  const id = opts.id ?? `model:${++created}`;
  const copy = structuredClone(data);
  // Same order as the database source: product types by slug (code units).
  const productTypes = copy.productTypes
    .map((p) => ({ p, slug: productTypeSlug(p.configuration) }))
    .sort((a, b) => compareSlugs(a.slug, b.slug));
  const model: StandardRuleData = { productTypes: productTypes.map((x) => x.p), shared: copy.shared };
  const origins: Record<string, string> = {};
  for (const { slug } of productTypes) origins[productTypeUnitKey(slug)] = `in-memory model ${id}`;
  for (const name of Object.keys(model.shared)) origins[sharedUnitKey(name)] = `in-memory model ${id}`;
  const snapshot: RuleSourceSnapshot = deepFreeze({
    data: model,
    units: { productTypes: model.productTypes, shared: model.shared },
    version: MODEL_SOURCE_VERSION,
    issues: [],
    origins,
  });
  return { kind: 'model', id, signature: () => MODEL_SOURCE_VERSION, load: () => snapshot };
}
