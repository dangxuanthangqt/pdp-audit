// The "edited by" filter of /rules/history (plan 261202-0025 phase 08) on a `:memory:` database: the actor list is the
// DISTINCT actor of the change sets, the filter keeps only a listed actor (anything else is dropped and named), it
// narrows both the list and the one set that `?set=` may open.
import { beforeEach, describe, expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { historyUnits, listActors, parseHistoryFilter, readChangeSet, readChangeSets } from '@/lib/views/rule-history-read-model';
import { realModel, useRulesDb } from '../rules/rule-tables-test-db';

describe('history filter: edited by', () => {
  const open = useRulesDb();
  let h: DbHandle;
  const ids: number[] = [];

  beforeEach(() => {
    h = open();
    const model = realModel();
    ids.length = 0;
    ids.push(applyRuleChangeSet(h, model, { actor: 'app-startup', source: 'python-sync', at: '2026-12-01T09:00:00' }).changeSetId!);
    for (const [i, actor] of ['Linh', 'Vi', 'Linh'].entries()) {
      model.shared.thresholds.min_paragraph_words = 30 + i;
      ids.push(applyRuleChangeSet(h, model, { actor, source: 'python-sync', at: `2026-12-01T1${i}:00:00` }).changeSetId!);
    }
  });

  it('lists each actor once, sorted', () => {
    expect(listActors(h)).toEqual(['Linh', 'Vi', 'app-startup']);
  });

  it('keeps only the sets of the actor; the count and the pages follow', () => {
    const page = readChangeSets(h, { unit: null, source: null, actor: 'Linh', page: 1 });
    expect(page.total).toBe(2);
    expect(page.rows.map((r) => [r.id, r.actor])).toEqual([[ids[3], 'Linh'], [ids[1], 'Linh']]);
    expect(readChangeSets(h, { unit: null, source: null, page: 1 }).total).toBe(4);
    expect(readChangeSets(h, { unit: 'shared/thresholds', source: null, actor: 'Vi', page: 1 }).rows.map((r) => r.id)).toEqual([ids[2]]);
  });

  it('a set opens only when it also matches the actor filter (else null: the loader closes it)', () => {
    expect(readChangeSet(h, ids[2]!, { unit: null, source: null, actor: 'Linh' })).toBeNull();
    expect(readChangeSet(h, ids[1]!, { unit: null, source: null, actor: 'Linh' })).toMatchObject({ id: ids[1], actor: 'Linh' });
  });

  it('URL: a listed actor is kept, a stranger is dropped and named, no list given means no actor is valid', () => {
    const actors = new Set(listActors(h));
    const units = new Set(historyUnits(h));
    expect(parseHistoryFilter({ actor: 'Vi' }, units, actors).filter.actor).toBe('Vi');
    expect(parseHistoryFilter({ actor: "x' OR 1=1 --" }, units, actors)).toMatchObject({ filter: { actor: null }, rejected: ['actor'] });
    expect(parseHistoryFilter({ actor: ['Vi', 'Linh'] }, units, actors).filter.actor).toBe('Vi');
    expect(parseHistoryFilter({ actor: 'Vi' }, units)).toMatchObject({ filter: { actor: null }, rejected: ['actor'] });
  });
});
