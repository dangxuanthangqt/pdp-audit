// The expanded row of one product type on /rules (plan 261201-1055 phase 07): price tables, name rule, Cover/Inside,
// notes, the decision of each part, the catalog rules that apply (catalog/rule-applies-to.ts) with their anchors, the
// issues of the unit placed next to their cell, and the latest changes with the filtered history link. Pure: the
// model, the issues and the history are passed in.

import type { CatalogRule } from '@/lib/rules/catalog/catalog-schema';
import { CATALOG_AREAS } from '@/lib/rules/catalog/catalog-schema';
import { ruleAppliesTo } from '@/lib/rules/catalog/rule-applies-to';
import type { Decision } from '@/lib/rules/decision-schema';
import { keyedIssuePath } from '@/lib/rules/history/keyed-issue-path';
import { productTypeUnitKey, type RuleIssue } from '@/lib/rules/rule-issue';
import { productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import type { CoverInside, ProductType } from '@/lib/rules/standard/schemas-product-type';
import type { SharedParams } from '@/lib/rules/standard/schemas-shared';
import type { RecentUnitChange } from '@/lib/views/rule-history-read-model';
import { priceView, type PriceView } from './product-type-price-view-model';
import { issuePlacer, type IssuePlacer, type IssueView } from './rule-issue-view';
import { catalogRuleHref, historyHref, sharedKeyHref } from './rule-links';

export interface NamePatternView {
  value: string;
  /** Path in this product type; null for a pattern of a shared pattern set (it lives in shared/naming). */
  path: string | null;
  issues: IssueView[];
}

export interface NameView {
  path: 'name';
  /** Own patterns, a shared pattern set, or `pass_all` (no name rule). */
  kind: 'patterns' | 'pattern_set' | 'pass_all';
  patterns: NamePatternView[];
  /** The shared set and its anchor on /rules/shared. */
  patternSet: { name: string; href: string } | null;
  note: string | null;
  decision: Decision | null;
  issues: IssueView[];
}

export interface DescriptionView {
  path: 'description';
  coverInside: CoverInside;
  /** false: no description part, the default `auto` applies. */
  explicit: boolean;
  decision: Decision | null;
  issues: IssueView[];
}

export interface AppliedCatalogRule {
  id: string;
  title: string;
  area: CatalogRule['area'];
  href: string;
}

export interface ProductTypeDetailView {
  price: PriceView | null;
  name: NameView | null;
  description: DescriptionView;
  notes: string[];
  decision: Decision | null;
  /** Active catalog rules that apply to this product type, area order then catalog order. */
  catalogRules: AppliedCatalogRule[];
  /** Issues of the unit no cell took (the unit itself, a field not shown). */
  issues: IssueView[];
  /** Latest changes of the unit, newest first (at most 5). */
  recentChanges: readonly RecentUnitChange[];
  historyHref: string;
}

function nameView(pt: ProductType, naming: SharedParams['naming'] | undefined, place: IssuePlacer): NameView | null {
  const n = pt.name;
  if (!n) return null;
  const own = (n.patterns ?? []).map((value, i) => {
    const path = keyedIssuePath(pt, ['name', 'patterns', i]);
    return { value, path, issues: place.take(path) };
  });
  const set = n.pattern_set;
  const sets = naming?.pattern_sets ?? {};
  const shared = set !== undefined && Object.hasOwn(sets, set) ? sets[set]!.patterns.map((value) => ({ value, path: null, issues: [] })) : [];
  return {
    path: 'name', kind: n.rule === 'pass_all' ? 'pass_all' : set !== undefined ? 'pattern_set' : 'patterns', patterns: [...own, ...shared],
    patternSet: set === undefined ? null : { name: set, href: sharedKeyHref('naming', 'pattern_sets') },
    note: n.note ?? null, decision: n.decision ?? null, issues: place.take('name'),
  };
}

const areaRank = (r: CatalogRule) => (CATALOG_AREAS as readonly string[]).indexOf(r.area);

/** Active catalog rules applying to the product type (ruleAppliesTo), in area order then catalog order. */
export function appliedCatalogRules(catalog: readonly CatalogRule[], pt: ProductType): AppliedCatalogRule[] {
  return catalog
    .filter((r) => r.status === 'active' && ruleAppliesTo(r, pt))
    .sort((a, b) => areaRank(a) - areaRank(b) || a.order - b.order)
    .map((r) => ({ id: r.id, title: r.title, area: r.area, href: catalogRuleHref(r.id) }));
}

export function productTypeDetailView(
  pt: ProductType,
  ctx: { catalog: readonly CatalogRule[]; naming: SharedParams['naming'] | undefined; unitIssues: readonly RuleIssue[]; recent: readonly RecentUnitChange[] },
): ProductTypeDetailView {
  const place = issuePlacer(ctx.unitIssues);
  const price = priceView(pt, place);
  const name = nameView(pt, ctx.naming, place);
  const description: DescriptionView = {
    path: 'description', coverInside: pt.description?.cover_inside ?? 'auto', explicit: pt.description !== undefined,
    decision: pt.description?.decision ?? null, issues: place.take('description'),
  };
  return {
    price, name, description, notes: [...(pt.notes ?? [])], decision: pt.decision ?? null,
    catalogRules: appliedCatalogRules(ctx.catalog, pt), issues: place.rest(), recentChanges: ctx.recent,
    historyHref: historyHref(productTypeUnitKey(productTypeSlug(pt.configuration))),
  };
}
