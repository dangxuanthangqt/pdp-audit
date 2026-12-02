// Loaders of the 4 Rules pages and of the dashboard's new-Odoo-values banner (plan 261201-1055 phase 07) on a
// `:memory:` database with history and Odoo products: the rules state on every page, the filtered rows, the history
// page with leaves, current issues by code (CONFIGURATION_WITHOUT_PROFILE included) and the new Odoo values (no
// original rule files since the cutover); a failure is the `error` state, never a throw.
import { beforeEach, describe, expect, it } from 'vitest';
import {
  loadRuleCatalog, loadRuleHistory, loadRuleProductTypes, loadRuleShared, type RuleReadDeps,
} from '@/components/features/rules-reports/load-rule-standard';
import { loadUnknownOdooValues } from '@/components/features/rules-reports/load-unknown-odoo-values';
import type { DbHandle } from '@/lib/db/client';
import { recordOdooValueSightings } from '@/lib/db/schema/odoo-known-values';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { RULE_CHANGE_SOURCES } from '@/lib/rules/history/write-rule-change-set';
import { loadAllRules } from '@/lib/rules/load-all-rules';
import { loadOdoo } from '@/lib/scan/odoo-load';
import { FakeOdoo } from '../../helpers/builders';
import { realModel, useRulesDb } from '../rules/rule-tables-test-db';

describe('Rules loaders', () => {
  const open = useRulesDb();
  let h: DbHandle;
  let deps: RuleReadDeps;

  beforeEach(async () => {
    h = open();
    deps = { handle: () => h, rules: () => loadAllRules() };
    const model = realModel();
    applyRuleChangeSet(h, model, { actor: 'app-startup', source: 'python-sync', reason: 'seed', at: '2026-12-01T09:00:00' });
    model.shared.thresholds.old_sku_max = 5100;
    applyRuleChangeSet(h, model, { actor: 'Vi', source: 'python-sync', at: '2026-12-01T10:00:00' });
    await loadOdoo(h, new FakeOdoo({ A: { sku: 'A', product_configuration: 'Lovepop Card' }, B: { sku: 'B', product_configuration: 'Mystery Box' } }));
    recordOdooValueSightings(h.sqlite, [{ field: 'license_name', value: 'Bluey', productCount: 12 }], { at: '2026-12-01T11:00:00', source: 'export.xlsx|2026-11-11T10:00:00' });
  });

  const data = <T>(r: { state: string; data?: T }): T => {
    expect(r.state).toBe('ok');
    return r.data!;
  };

  describe('Rules page loaders', () => {
    it('/rules: state, 72 rows with their last change, the filtered rows', async () => {
      const page = data(await loadRuleProductTypes({ group: 'pack-bundle', q: 'card' }, deps));
      expect(page.state).toMatchObject({ state: 'ok', messageCode: null });
      expect(page.rows).toHaveLength(72);
      expect(page.rows.every((r) => r.lastChangedAt === '2026-12-01T09:00:00')).toBe(true);
      expect(page.filter).toEqual({ group: 'pack-bundle', audit: null, q: 'card' });
      expect(page.shown.length).toBeGreaterThan(0);
      expect(page.shown.every((r) => r.group === 'pack-bundle' && page.rows.includes(r))).toBe(true);
    });

    it('/rules/catalog and /rules/shared', async () => {
      const catalog = data(await loadRuleCatalog(deps));
      expect(catalog.areas.map((a) => a.area)).toEqual(['pre-check', 'price', 'name', 'description', 'season', 'image']);
      const shared = data(await loadRuleShared(deps));
      expect(shared.units.find((u) => u.name === 'thresholds')!.recentChanges.map((c) => [c.path, c.oldJson])).toEqual([['old_sku_max', '5000'], ['', null]]);
    });

    it('/rules/history: sets with their open links, no leaves until one is opened, issues by code, new Odoo values', async () => {
      const all = data(await loadRuleHistory({}, deps));
      const [vi, seed] = all.changeSets.rows;
      expect(all.changeSets.rows.map((r) => [r.actor, r.changeCount, r.open])).toEqual([['Vi', 1, false], ['app-startup', 80, false]]);
      expect(all.openSet).toBeNull();
      expect(vi!.openHref).toBe(`/rules/history?set=${vi!.id}`);
      expect(JSON.stringify(all.changeSets)).not.toContain('"newJson"');
      const opened = data(await loadRuleHistory({ set: String(vi!.id) }, deps));
      expect(opened.openSet!.set).toMatchObject({ id: vi!.id, changeCount: 1 });
      expect(opened.openSet!.leaves).toEqual([expect.objectContaining({ unit: 'shared/thresholds', path: 'old_sku_max', unitHref: '/rules/shared#shared-thresholds' })]);
      expect(opened.openSet!.closeHref).toBe('/rules/history');
      expect(opened.changeSets.rows.map((r) => r.open)).toEqual([true, false]);
      expect(data(await loadRuleHistory({ set: '999' }, deps))).toMatchObject({ openSet: null, rejected: ['set'], filter: { set: null } });
      expect(seed!.openHref).toBe(`/rules/history?set=${seed!.id}`);
      expect(all.units).toHaveLength(80);
      // What people filter on first (hand edit, import, undo), then what the app writes itself.
      expect(all.sources).toEqual(['ui', 'import', 'undo', 'seed', 'upgrade', 'python-sync']);
      expect([...all.sources].sort()).toEqual([...RULE_CHANGE_SOURCES].sort()); // reordered, none lost
      expect(all.actors).toEqual(['Vi', 'app-startup']);
      const groups = Object.fromEntries(all.issueGroups.map((g) => [g.code, g.issues.map((i) => i.path)]));
      expect(groups.CONFIGURATION_WITHOUT_PROFILE).toEqual(['Mystery Box']);
      expect(groups.UNUSED_PACKS).toEqual(['price.packs']);
      expect(groups.NULL_PRICE_UNCONFIRMED).toBeUndefined(); // info: counted, not listed
      expect(all.unknownOdooValues.values.map((v) => [v.field, v.value, v.isNew, v.withoutProfile])).toEqual([
        ['product_configuration', 'Mystery Box', false, true],
        ['license_name', 'Bluey', true, false],
      ]);
      expect('pythonSources' in all).toBe(false); // no original rule files since the cutover

      const unit = 'product-types/lovepop-card';
      const one = data(await loadRuleHistory({ unit, source: 'nope', set: String(seed!.id) }, deps));
      expect(one.filter).toEqual({ unit, source: null, actor: null, page: 1, set: seed!.id });
      expect(one.rejected).toEqual(['source']);
      expect(one.changeSets.rows.map((r) => [r.actor, r.openHref])).toEqual([['app-startup', `/rules/history?unit=product-types%2Flovepop-card&set=${seed!.id}`]]);
      expect(one.openSet!.leaves.map((l) => l.unit)).toEqual([unit]);
      // A set that exists but does not match the filters (changing a filter while one is open) just closes: no error banner.
      expect(data(await loadRuleHistory({ unit, set: String(vi!.id) }, deps))).toMatchObject({ rejected: [], openSet: null, filter: { set: null } });
      expect(data(await loadRuleHistory({ actor: 'app-startup', set: String(vi!.id) }, deps))).toMatchObject({ rejected: [], openSet: null });
      expect(data(await loadRuleHistory({ unit, set: '999' }, deps)).rejected).toEqual(['set']); // there is no such set
      expect(data(await loadRuleHistory({ actor: 'Vi' }, deps)).changeSets.rows.map((r) => r.actor)).toEqual(['Vi']);
      expect(data(await loadRuleHistory({ actor: 'nobody' }, deps)).rejected).toEqual(['actor']);
    });

    it('a stale reading still gives every rule; a failure is the error state', async () => {
      const stale = { severity: 'error' as const, code: 'RULES_STALE', unit: 'rules', path: '', message: 'x\nRules import failed: y' };
      const staleDeps = { ...deps, rules: () => ({ ...loadAllRules(), ok: false as const, rules: undefined, errors: [stale], issues: [stale] }) };
      const page = data(await loadRuleProductTypes({}, staleDeps));
      expect(page.state.state).toBe('stale');
      expect(page.rows).toHaveLength(72);
      const broken = { ...deps, handle: () => { throw new Error('database is locked'); } };
      expect(await loadRuleHistory({}, broken)).toEqual({ state: 'error', message: 'database is locked' });
    });
  });

  it('dashboard banner loader: the new values and the configurations without a product type, with the total', async () => {
    const r = data(await loadUnknownOdooValues({ limit: 1 }, deps));
    expect(r).toMatchObject({ total: 2, byField: { product_configuration: 1, license_name: 1 }, values: [{ value: 'Mystery Box', products: 1 }] });
  });
});
