// The rules history read model (plan 261201-1055 phase 07) on a `:memory:` database with two change sets: newest
// first with the number of changed leaves, the leaves of a set, the latest changes of each unit, filters checked
// against fixed lists (anything else is dropped and named), paging by 50.
import { beforeEach, describe, expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import {
  HISTORY_PAGE_SIZE, historyUnits, parseHistoryFilter, readChangeSet, readChangeSetLeaves, readChangeSets, recentChangesByUnit,
} from '@/lib/views/rule-history-read-model';
import { realModel, useRulesDb } from '../rules/rule-tables-test-db';

describe('rule history read model', () => {
  const open = useRulesDb();
  let h: DbHandle;
  const CARD = 'product-types/lovepop-card';

  beforeEach(() => {
    h = open();
    const model = realModel();
    applyRuleChangeSet(h, model, { actor: 'app-startup', source: 'python-sync', reason: 'seed', at: '2026-12-01T09:00:00' });
    const card = model.productTypes.find((p) => p.configuration === 'Lovepop Card')!;
    if (card.price?.method !== 'fixed') throw new Error('Lovepop Card is a fixed price');
    card.price.prices.non_license = 14;
    model.shared.thresholds.old_sku_max = 5100;
    applyRuleChangeSet(h, model, { actor: 'Vi', source: 'python-sync', reason: 'giá mới', at: '2026-12-01T10:00:00' });
  });

  const allUnits = () => new Set(historyUnits(h));

  describe('change sets', () => {
    it('newest first, with the leaves each one changed; the leaves of a set in write order', () => {
      const page = readChangeSets(h, { unit: null, source: null, page: 1 });
      expect(page).toMatchObject({ total: 2, page: 1, pageCount: 1, pageSize: 50 });
      expect(page.rows.map((r) => [r.at, r.actor, r.reason, r.changeCount])).toEqual([
        ['2026-12-01T10:00:00', 'Vi', 'giá mới', 2],
        ['2026-12-01T09:00:00', 'app-startup', 'seed', 80],
      ]);
      const leaves = readChangeSetLeaves(h, page.rows[0]!.id);
      expect(leaves.map((l) => [l.unit, l.path, l.oldJson, l.newJson])).toEqual([
        [CARD, 'price.prices.non_license', '13', '14'],
        ['shared/thresholds', 'old_sku_max', '5000', '5100'],
      ]);
      expect(leaves[0]).toMatchObject({ oldSchemaVersion: 1, newSchemaVersion: 1 });
      expect(readChangeSetLeaves(h, page.rows[0]!.id, 'shared/thresholds').map((l) => l.path)).toEqual(['old_sku_max']);
      expect(readChangeSet(h, page.rows[1]!.id, { unit: null, source: null })).toMatchObject({ reason: 'seed', changeCount: 80 });
      expect(readChangeSet(h, page.rows[0]!.id, { unit: 'product-types/assorted-pack', source: null })).toBeNull(); // does not match the filter
      expect(readChangeSet(h, 999, { unit: null, source: null })).toBeNull();
    });

    it('filters by unit and by source; paging is 50 a page, newest first, clamped to the last page', () => {
      const shared = readChangeSets(h, { unit: 'shared/thresholds', source: null, page: 1 });
      expect(shared.rows.map((r) => r.reason)).toEqual(['giá mới', 'seed']);
      const noUpgrade = readChangeSets(h, { unit: null, source: 'upgrade', page: 1 });
      expect(noUpgrade).toMatchObject({ total: 0, rows: [], page: 1, pageCount: 1 });
      const model = realModel();
      const card = model.productTypes.find((p) => p.configuration === 'Lovepop Card')!;
      if (card.price?.method === 'fixed') card.price.prices.non_license = 14;
      model.shared.thresholds.old_sku_max = 5100;
      for (let i = 0; i < 60; i++) {
        model.shared.thresholds.min_paragraph_words = 20 + i;
        applyRuleChangeSet(h, model, { actor: 'Vi', source: 'python-sync', at: `2026-12-02T10:${String(i).padStart(2, '0')}:00` });
      }
      const p1 = readChangeSets(h, { unit: null, source: null, page: 1 });
      expect(p1).toMatchObject({ total: 62, pageCount: 2 });
      expect(p1.rows).toHaveLength(HISTORY_PAGE_SIZE);
      expect(p1.rows[0]!.at).toBe('2026-12-02T10:59:00');
      const last = readChangeSets(h, { unit: null, source: null, page: 9 });
      expect(last.page).toBe(2);
      expect(last.rows.map((r) => r.reason).slice(-2)).toEqual(['giá mới', 'seed']);
    });
  });

  describe('URL filters', () => {
    it('keeps a known unit, a known source and a page number', () => {
      expect(parseHistoryFilter({ unit: CARD, source: 'python-sync', page: '2' }, allUnits())).toEqual({
        filter: { unit: CARD, source: 'python-sync', actor: null, page: 2, set: null }, rejected: [],
      });
      expect(parseHistoryFilter({ set: '7' }, allUnits())).toEqual({ filter: { unit: null, source: null, actor: null, page: 1, set: 7 }, rejected: [] });
      expect(parseHistoryFilter({}, allUnits())).toEqual({ filter: { unit: null, source: null, actor: null, page: 1, set: null }, rejected: [] });
    });

    it('drops anything else and names it (no free text reaches a query)', () => {
      const r = parseHistoryFilter({ unit: "x' OR 1=1 --", source: 'nope', page: '0', set: '1; DROP TABLE x' }, allUnits());
      expect(r).toEqual({ filter: { unit: null, source: null, actor: null, page: 1, set: null }, rejected: ['unit', 'source', 'page', 'set'] });
      expect(parseHistoryFilter({ unit: [CARD, 'shared/x'], page: '-1' }, allUnits()).filter).toEqual({ unit: CARD, source: null, actor: null, page: 1, set: null });
    });
  });

  it('the latest 5 changes of every unit, newest first, in one query', () => {
    const model = realModel();
    const card = model.productTypes.find((p) => p.configuration === 'Lovepop Card')!;
    if (card.price?.method === 'fixed') card.price.prices.non_license = 14;
    model.shared.thresholds.old_sku_max = 5100;
    for (let i = 0; i < 6; i++) {
      model.shared.thresholds.wreath_new_min = 6000 + i;
      applyRuleChangeSet(h, model, { actor: 'Vi', source: 'python-sync', at: `2026-12-03T10:0${i}:00` });
    }
    const recent = recentChangesByUnit(h);
    expect(recent.get('shared/thresholds')!.map((c) => [c.path, c.newJson, c.at])).toEqual([
      ['wreath_new_min', '6005', '2026-12-03T10:05:00'],
      ['wreath_new_min', '6004', '2026-12-03T10:04:00'],
      ['wreath_new_min', '6003', '2026-12-03T10:03:00'],
      ['wreath_new_min', '6002', '2026-12-03T10:02:00'],
      ['wreath_new_min', '6001', '2026-12-03T10:01:00'],
    ]);
    expect(recent.get(CARD)!.map((c) => [c.path, c.actor, c.source, c.reason])).toEqual([
      ['price.prices.non_license', 'Vi', 'python-sync', 'giá mới'],
      ['', 'app-startup', 'python-sync', 'seed'],
    ]);
    expect(recent.size).toBe(80);
  });
});
