// Loaders of the 4 Rules pages (plan 261201-1055 phase 07; the routes are UI phase 10's): one reading of the rules
// (loadAllRules: the database, cached per rules version), the history read model, the configurations of the loaded
// Odoo products (CONFIGURATION_WITHOUT_PROFILE) and the new Odoo values, turned into the pure view models of this
// folder. Every page gets the rules state as data (`state`); `stale` still carries every rule of the last good reading.
// Pages never throw for data problems: a failure is the `error` state (load-result.ts).

import type { DbHandle } from '@/lib/db/client';
import { getDbHandle } from '@/lib/db/client';
import { odooProducts } from '@/lib/db/schema/odoo';
import { loadAllRules, type LoadRulesResult } from '@/lib/rules/load-all-rules';
import { productTypeUnitKey, sharedUnitKey } from '@/lib/rules/rule-issue';
import { configurationsWithoutProfile } from '@/lib/rules/standard/configurations-without-profile';
import { productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import { SHARED_UNIT_NAMES } from '@/lib/rules/standard/schemas-shared';
import {
  historyUnits, parseHistoryFilter, readChangeSet, readChangeSetLeaves, readChangeSets, recentChangesByUnit, type HistoryParams, type SearchParam,
} from '@/lib/views/rule-history-read-model';
import { unknownOdooValues } from '@/lib/views/unknown-odoo-values-read-model';
import { guarded, ok, type Loaded } from '@/components/features/shared/load-result';
import { loadRulesView, type RuleFileView } from './load-rules';
import { catalogView, type CatalogView } from './rule-catalog-view-model';
import { ruleHistoryView, type RuleHistoryView } from './rule-history-view-model';
import {
  filterProductTypes, parseProductTypeFilter, productTypesView, type ProductTypeFilter, type ProductTypeRowView, type ProductTypesView,
} from './rule-standard-view-model';
import { rulesStateOf, type RulesStateView } from './rules-page-state';
import { sharedUnitsView, type SharedUnitsView } from './shared-units-view-model';

interface WithState {
  state: RulesStateView;
}

export type ProductTypesPage = WithState & ProductTypesView & {
  filter: ProductTypeFilter;
  /** The rows the filter keeps (the same objects as `rows`). */
  shown: ProductTypeRowView[];
};
export type CatalogPage = WithState & CatalogView;
export type SharedPage = WithState & SharedUnitsView;
export type HistoryPage = WithState & RuleHistoryView & {
  /** Until the cutover: the 9 Python copies the rules are imported from (path, text, problems), read only. */
  pythonSources: Loaded<RuleFileView[]>;
};

export interface RuleReadDeps {
  handle: () => Pick<DbHandle, 'db'>;
  rules: () => LoadRulesResult;
}

const defaultDeps: RuleReadDeps = { handle: getDbHandle, rules: () => loadAllRules() };

function modelInput(deps: RuleReadDeps) {
  const loaded = deps.rules();
  return { loaded, recent: recentChangesByUnit(deps.handle()), state: rulesStateOf(loaded) };
}

export async function loadRuleProductTypes(params: { group?: SearchParam; audit?: SearchParam; q?: SearchParam } = {}, deps = defaultDeps): Promise<Loaded<ProductTypesPage>> {
  return guarded(() => {
    const input = modelInput(deps);
    const view = productTypesView(input);
    const filter = parseProductTypeFilter(params);
    return ok({ state: input.state, ...view, filter, shown: filterProductTypes(view.rows, filter) });
  });
}

export async function loadRuleCatalog(deps = defaultDeps): Promise<Loaded<CatalogPage>> {
  return guarded(() => {
    const loaded = deps.rules();
    return ok({ state: rulesStateOf(loaded), ...catalogView({ loaded }) });
  });
}

export async function loadRuleShared(deps = defaultDeps): Promise<Loaded<SharedPage>> {
  return guarded(() => {
    const input = modelInput(deps);
    return ok({ state: input.state, ...sharedUnitsView(input) });
  });
}

/** The units the history filter accepts: the current ones (product types, the 8 shared), then any only the history has. */
function filterUnits(h: Pick<DbHandle, 'db'>, loaded: LoadRulesResult): string[] {
  const current = [...loaded.model.units.productTypes.map((p) => productTypeUnitKey(productTypeSlug(p.configuration))), ...SHARED_UNIT_NAMES.map(sharedUnitKey)];
  return [...new Set([...current, ...historyUnits(h)])];
}

/** `params`: `unit`, `source`, `page`, `set` (the change set to open: it must exist and match the filter). */
export async function loadRuleHistory(params: HistoryParams = {}, deps = defaultDeps): Promise<Loaded<HistoryPage>> {
  return guarded(async () => {
    const h = deps.handle();
    const loaded = deps.rules();
    const units = filterUnits(h, loaded);
    const { filter, rejected } = parseHistoryFilter(params, new Set(units));
    const page = readChangeSets(h, filter);
    const set = filter.set === null ? null : readChangeSet(h, filter.set, filter);
    if (filter.set !== null && set === null) rejected.push('set');
    const opened = set && { set, leaves: readChangeSetLeaves(h, set.id, filter.unit) };
    const checked = { ...filter, set: set?.id ?? null };
    const configurations = h.db.selectDistinct({ cfg: odooProducts.configuration }).from(odooProducts).all().map((r) => r.cfg);
    const issues = [...loaded.issues, ...loaded.catalogIssues, ...configurationsWithoutProfile(loaded.model.units.productTypes, configurations)];
    const view = ruleHistoryView({ filter: checked, rejected, units, page, opened, issues, unknownOdooValues: unknownOdooValues(h, loaded.model.units) });
    return ok({ state: rulesStateOf(loaded), ...view, pythonSources: await loadRulesView() });
  });
}
