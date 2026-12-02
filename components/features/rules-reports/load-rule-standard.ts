// Loaders of the 4 Rules pages (plan 261201-1055 phase 07; the routes are UI phase 10's): one reading of the rules
// (loadAllRules: the database, cached per rules version), the history read model, the configurations of the loaded
// Odoo products (CONFIGURATION_WITHOUT_PROFILE) and the new Odoo values, turned into the pure view models of this
// folder. Every page gets the rules state as data (`state`); `stale` still carries every rule of the last good reading.
// Pages never throw for data problems: a failure is the `error` state (load-result.ts).

import type { DbHandle } from '@/lib/db/client';
import { getDbHandle } from '@/lib/db/client';
import { odooProducts } from '@/lib/db/schema/odoo';
import { readCatalogNotes, type CatalogNote } from '@/lib/rules/catalog-notes/catalog-notes-store';
import { webActor } from '@/lib/rules/edit/rule-actor';
import { loadAllRules, type LoadRulesResult } from '@/lib/rules/load-all-rules';
import { productTypeUnitKey, sharedUnitKey } from '@/lib/rules/rule-issue';
import { configurationsWithoutProfile } from '@/lib/rules/standard/configurations-without-profile';
import { productTypeSlug } from '@/lib/rules/standard/product-type-slug';
import { SHARED_UNIT_NAMES } from '@/lib/rules/standard/schemas-shared';
import {
  historyUnits, listActors, parseHistoryFilter, readChangeSet, readChangeSetLeaves, readChangeSets, recentChangesByUnit, type ChangeSetRow, type HistoryParams, type SearchParam,
} from '@/lib/views/rule-history-read-model';
import { unknownOdooValues } from '@/lib/views/unknown-odoo-values-read-model';
import { todayInZone } from '@/components/features/rules-edit/profile/load-profile-edit';
import { guarded, notFound, ok, type Loaded } from '@/components/features/shared/load-result';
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
/** `actor` / `today`: who "me" is and the date for the decision box of a note. */
export type CatalogPage = WithState & CatalogView & { actor: string; today: string };
export type SharedPage = WithState & SharedUnitsView;
export type HistoryPage = WithState & RuleHistoryView & {
  /** The product types a new profile may start from (for "Create profile" on a new Odoo configuration). */
  profiles: { slug: string; configuration: string }[];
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

/** The notes people wrote on catalog rules; null when the table cannot be read (the cards then say so, the page still shows). */
function readNotes(deps: RuleReadDeps): Map<string, CatalogNote> | null {
  try {
    return readCatalogNotes(deps.handle());
  } catch (err) {
    console.error('[catalog-notes] read failed:', err);
    return null;
  }
}

export async function loadRuleCatalog(deps = defaultDeps): Promise<Loaded<CatalogPage>> {
  return guarded(() => {
    const loaded = deps.rules();
    return ok({ state: rulesStateOf(loaded), ...catalogView({ loaded, notes: readNotes(deps) }), actor: webActor(), today: todayInZone() });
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

/** `params`: `unit`, `source`, `actor`, `page`, `set` (the change set to open; one that exists but does not match the filters closes quietly). */
export async function loadRuleHistory(params: HistoryParams = {}, deps = defaultDeps): Promise<Loaded<HistoryPage>> {
  return guarded(async () => {
    const h = deps.handle();
    const loaded = deps.rules();
    const units = filterUnits(h, loaded);
    const actors = listActors(h);
    const { filter, rejected } = parseHistoryFilter(params, new Set(units), new Set(actors));
    const page = readChangeSets(h, filter);
    const set = filter.set === null ? null : readChangeSet(h, filter.set, filter);
    // Changing a filter while a set is open leaves a set that exists but no longer matches: close it, say nothing.
    // Only a number that is no change set at all is a bad parameter.
    if (filter.set !== null && set === null && readChangeSet(h, filter.set, { unit: null, source: null }) === null) rejected.push('set');
    const opened = set && { set, leaves: readChangeSetLeaves(h, set.id, filter.unit) };
    const checked = { ...filter, set: set?.id ?? null };
    const configurations = h.db.selectDistinct({ cfg: odooProducts.configuration }).from(odooProducts).all().map((r) => r.cfg);
    const issues = [...loaded.issues, ...loaded.catalogIssues, ...configurationsWithoutProfile(loaded.model.units.productTypes, configurations)];
    const view = ruleHistoryView({ filter: checked, rejected, units, actors, page, opened, issues, unknownOdooValues: unknownOdooValues(h, loaded.model.units) });
    const profiles = loaded.model.units.productTypes.map((p) => ({ slug: productTypeSlug(p.configuration), configuration: p.configuration }));
    return ok({ state: rulesStateOf(loaded), ...view, profiles });
  });
}

export interface UndoPageData {
  state: RulesStateView;
  /** The change set to undo, with what the history knows about its undo. */
  set: ChangeSetRow;
}

/** The change set the undo screen is about; `not_found` when no change set has that id (the page then answers 404). */
export async function loadRuleUndo(id: number, deps = defaultDeps): Promise<Loaded<UndoPageData>> {
  return guarded(() => {
    const set = readChangeSet(deps.handle(), id, { unit: null, source: null });
    return set ? ok({ state: rulesStateOf(deps.rules()), set }) : notFound();
  });
}
