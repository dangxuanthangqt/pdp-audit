// /rules/catalog: the rule catalog by area (plan 261201-1055 phase 07; UI phase 10 renders it). Each rule has its
// anchor (`id` = the code), what it checks, its status, purpose and outcomes, which product types it applies to
// (catalog/rule-applies-to.ts), its decision, and its params as links: `shared:<unit>.<key>` to the key's anchor on
// /rules/shared, `profile:<section>` to /rules. Rule text stays as written; labels are keys.

import { parseCatalogParam, type ProfileSection } from '@/lib/rules/catalog/catalog-params';
import { CATALOG_AREAS, type CatalogArea, type CatalogOutcome, type CatalogRule } from '@/lib/rules/catalog/catalog-schema';
import { ruleAppliesTo } from '@/lib/rules/catalog/rule-applies-to';
import type { CatalogNote } from '@/lib/rules/catalog-notes/catalog-notes-store';
import type { Decision } from '@/lib/rules/decision-schema';
import type { LoadRulesResult } from '@/lib/rules/load-all-rules';
import { catalogUnitKey } from '@/lib/rules/rule-issue';
import { productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import type { PriceMethod } from '@/lib/rules/standard/schemas-product-type-price';
import type { SharedUnitName } from '@/lib/rules/standard/schemas-shared';
import { isShownIssue, toIssueView, type IssueView } from './rule-issue-view';
import { catalogAnchor, productTypeHref, RULES_ROUTES, sharedKeyHref } from './rule-links';

export type CatalogParamView =
  | { param: string; kind: 'shared'; unit: SharedUnitName; key: string; href: string }
  | { param: string; kind: 'profile'; section: ProfileSection; href: string }
  /** A param the catalog check refused (shown as written, no link). */
  | { param: string; kind: 'invalid'; href: null };

export type AppliesToView = { kind: 'all-audited' } | { kind: 'price-method'; method: PriceMethod } | { kind: 'not-audited' };

export interface CatalogRuleView {
  id: string;
  anchorId: string;
  title: string;
  area: CatalogArea;
  order: number;
  checkItems: string[];
  status: CatalogRule['status'];
  purpose: string;
  outcomes: CatalogOutcome[];
  appliesTo: AppliesToView;
  /** The product types it applies to, in model order. */
  productTypes: { slug: string; configuration: string; href: string }[];
  params: CatalogParamView[];
  decision: Decision;
  /** The note a person wrote on this rule in the app (not the developer's decision above); null: none. */
  note: Pick<CatalogNote, 'note' | 'decision' | 'updatedAt' | 'updatedBy'> | null;
  issues: IssueView[];
}

export interface CatalogView {
  /** The notes could not be read: every card says so in place of its note (the page still shows). */
  notesUnreadable: boolean;
  /** Every area in fixed order, rules by `order`. */
  areas: { area: CatalogArea; rules: CatalogRuleView[] }[];
  /** Problems of the catalog as a whole or of a catalog file (shown, never blocking). */
  issues: IssueView[];
}

export function catalogParamView(param: string): CatalogParamView {
  const p = parseCatalogParam(param);
  if ('error' in p) return { param, kind: 'invalid', href: null };
  if (p.kind === 'shared') return { param, kind: 'shared', unit: p.unit, key: p.key, href: sharedKeyHref(p.unit, p.key) };
  return { param, kind: 'profile', section: p.section, href: RULES_ROUTES.productTypes };
}

function appliesToView(rule: CatalogRule): AppliesToView {
  const at = rule.applies_to;
  if (at === undefined) return { kind: 'all-audited' };
  return 'audited' in at ? { kind: 'not-audited' } : { kind: 'price-method', method: at.price_method };
}

/** `notes`: the notes by rule code (none by default); null when they could not be read. */
export function catalogView({ loaded, notes = new Map() }: { loaded: Pick<LoadRulesResult, 'issues' | 'catalogIssues' | 'model'>; notes?: ReadonlyMap<string, CatalogNote> | null }): CatalogView {
  const { catalog, units } = loaded.model;
  // `catalog/<ID>`, the whole `catalog`, a `catalog-file/<name>`
  const issues = [...loaded.catalogIssues, ...loaded.issues].filter((i) => isShownIssue(i) && i.unit.startsWith('catalog'));
  const ruleView = (rule: CatalogRule): CatalogRuleView => ({
    id: rule.id, anchorId: catalogAnchor(rule.id), title: rule.title, area: rule.area, order: rule.order, checkItems: [...rule.check_items],
    status: rule.status, purpose: rule.purpose, outcomes: rule.outcomes, appliesTo: appliesToView(rule),
    productTypes: units.productTypes.filter((pt) => ruleAppliesTo(rule, pt)).map((pt) => {
      const slug = productTypeSlug(pt.configuration);
      return { slug, configuration: pt.configuration, href: productTypeHref(slug) };
    }),
    params: rule.params.map(catalogParamView), decision: rule.decision, note: notes?.get(rule.id) ?? null,
    issues: issues.filter((i) => i.unit === catalogUnitKey(rule.id)).map(toIssueView),
  });
  return {
    notesUnreadable: notes === null,
    areas: CATALOG_AREAS.map((area) => ({ area, rules: catalog.filter((r) => r.area === area).sort((a, b) => a.order - b.order).map(ruleView) })),
    issues: issues.filter((i) => !catalog.some((r) => i.unit === catalogUnitKey(r.id))).map(toIssueView),
  };
}
