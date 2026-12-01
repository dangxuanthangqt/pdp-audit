// /rules: the product types table (plan 261201-1055 phase 07; UI phase 10 renders it). One row per product type in the
// order of the rule source (72 today), each with its anchor (`id` = slug), the columns of the table and the expanded
// detail (product-type-detail-view-model.ts). Labels are KEYS (group, price method, Cover/Inside, null prices), never
// sentences: the UI's messages word them. The filters (group, audit, search) are pure functions of the rows.

import type { LoadRulesResult } from '@/lib/rules/load-all-rules';
import { productTypeUnitKey, type RuleIssue } from '@/lib/rules/rule-issue';
import { productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import { PRODUCT_TYPE_GROUPS, type CoverInside, type ProductTypeGroup } from '@/lib/rules/standard/schemas-product-type';
import type { PriceMethod } from '@/lib/rules/standard/schemas-product-type-price';
import type { RecentUnitChange, SearchParam } from '@/lib/views/rule-history-read-model';
import { productTypeDetailView, type NameView, type ProductTypeDetailView } from './product-type-detail-view-model';
import { countIssues, type IssueCounts } from './rule-issue-view';
import { productTypeAnchor } from './rule-links';

export interface ProductTypeRowView {
  slug: string;
  /** HTML id of the row on /rules. */
  anchorId: string;
  /** `product-types/<slug>`. */
  unit: string;
  /** Exact Odoo configuration (English, as written). */
  configuration: string;
  group: ProductTypeGroup;
  audited: boolean;
  priceMethod: PriceMethod | null;
  nameKind: NameView['kind'] | null;
  /** Own title patterns, or the patterns of the shared set. */
  namePatterns: string[];
  patternSet: string | null;
  coverInside: CoverInside;
  /** Issues of the unit by severity (the table shows errors + warnings; info is only counted). */
  issueCounts: IssueCounts;
  /** Time of the unit's latest change set, null when the history has none. */
  lastChangedAt: string | null;
  detail: ProductTypeDetailView;
}

export interface ProductTypeGroupCount {
  group: ProductTypeGroup;
  count: number;
}

export interface ProductTypesView {
  rows: ProductTypeRowView[];
  /** Every group in display order with its number of product types (0 included). */
  groups: ProductTypeGroupCount[];
}

export interface RuleModelInput {
  loaded: Pick<LoadRulesResult, 'issues' | 'model'>;
  recent: ReadonlyMap<string, readonly RecentUnitChange[]>;
}

/** Issues by unit key, in their order. */
export function issuesByUnit(issues: readonly RuleIssue[]): Map<string, RuleIssue[]> {
  const out = new Map<string, RuleIssue[]>();
  for (const i of issues) {
    const list = out.get(i.unit);
    if (list) list.push(i);
    else out.set(i.unit, [i]);
  }
  return out;
}

export function productTypesView({ loaded, recent }: RuleModelInput): ProductTypesView {
  const { catalog, units } = loaded.model;
  const byUnit = issuesByUnit(loaded.issues);
  const rows = units.productTypes.map((pt): ProductTypeRowView => {
    const slug = productTypeSlug(pt.configuration);
    const unit = productTypeUnitKey(slug);
    const unitIssues = byUnit.get(unit) ?? [];
    const history = recent.get(unit) ?? [];
    const detail = productTypeDetailView(pt, { catalog, naming: units.shared.naming, unitIssues, recent: history });
    return {
      slug, anchorId: productTypeAnchor(slug), unit, configuration: pt.configuration, group: pt.group, audited: pt.audited,
      priceMethod: pt.price?.method ?? null, nameKind: detail.name?.kind ?? null,
      namePatterns: detail.name?.patterns.map((p) => p.value) ?? [], patternSet: detail.name?.patternSet?.name ?? null,
      coverInside: detail.description.coverInside, issueCounts: countIssues(unitIssues), lastChangedAt: history[0]?.at ?? null, detail,
    };
  });
  const groups = PRODUCT_TYPE_GROUPS.map((group) => ({ group, count: rows.filter((r) => r.group === group).length }));
  return { rows, groups };
}

export type AuditFilter = 'audited' | 'not-audited';

export interface ProductTypeFilter {
  group: ProductTypeGroup | null;
  audit: AuditFilter | null;
  /** Search text, trimmed (configuration or slug contains it, any case); '' = no search. */
  q: string;
}

const MAX_QUERY = 100;
const single = (v: SearchParam): string | undefined => (Array.isArray(v) ? v[0] : v);

/** URL search params → filter; a value outside the fixed lists is ignored. */
export function parseProductTypeFilter(params: { group?: SearchParam; audit?: SearchParam; q?: SearchParam }): ProductTypeFilter {
  const group = PRODUCT_TYPE_GROUPS.find((g) => g === single(params.group)) ?? null;
  const audit = (['audited', 'not-audited'] as const).find((a) => a === single(params.audit)) ?? null;
  return { group, audit, q: (single(params.q) ?? '').trim().slice(0, MAX_QUERY) };
}

export function filterProductTypes<T extends Pick<ProductTypeRowView, 'group' | 'audited' | 'configuration' | 'slug'>>(rows: readonly T[], f: ProductTypeFilter): T[] {
  const q = f.q.toLowerCase();
  return rows.filter((r) =>
    (f.group === null || r.group === f.group) &&
    (f.audit === null || r.audited === (f.audit === 'audited')) &&
    (!q || r.configuration.toLowerCase().includes(q) || r.slug.includes(q)));
}
