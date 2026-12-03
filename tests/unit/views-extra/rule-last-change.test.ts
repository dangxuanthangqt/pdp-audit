// "Last edited by" of a rule or a part of it (plan 261202-2229 phase 05) on a `:memory:` history with three change sets: the
// newest set that touched the path, below it or above it; the whole unit without a path; nothing for an untouched unit.
import { beforeEach, describe, expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { lastChangeOf } from '@/lib/views/rule-last-change';
import { realModel, useRulesDb } from '../rules/rule-tables-test-db';

describe('lastChangeOf', () => {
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
    applyRuleChangeSet(h, model, { actor: 'Vi', source: 'python-sync', reason: 'giá mới', at: '2026-12-01T10:00:00' });
    model.shared.thresholds.old_sku_max = 5100;
    applyRuleChangeSet(h, model, { actor: 'Lan', source: 'python-sync', reason: 'ngưỡng', at: '2026-12-01T11:00:00' });
  });

  it('a field: the newest set that changed that field; a path above it (the price) finds the same set', () => {
    expect(lastChangeOf(h, CARD, 'price.prices.non_license')).toMatchObject({ actor: 'Vi', reason: 'giá mới', at: '2026-12-01T10:00:00', source: 'python-sync' });
    expect(lastChangeOf(h, CARD, 'price')).toMatchObject({ actor: 'Vi' });
    expect(lastChangeOf(h, CARD, 'price.prices.non_license.deeper')).toMatchObject({ actor: 'Vi' }); // a change at the leaf above it
  });

  it('a field nobody edited since the seed gives the seed; a path that only looks alike does not match', () => {
    expect(lastChangeOf(h, CARD, 'group')).toMatchObject({ actor: 'app-startup', reason: 'seed' }); // only the whole-unit add touched it
    expect(lastChangeOf(h, CARD, 'price.prices.non_licens')).toMatchObject({ actor: 'app-startup' }); // not the Vi edit: a prefix of letters is no parent
  });

  it('the whole unit when no path is given; the newest set of that unit only', () => {
    expect(lastChangeOf(h, 'shared/thresholds')).toMatchObject({ actor: 'Lan', reason: 'ngưỡng' });
    expect(lastChangeOf(h, CARD)).toMatchObject({ actor: 'Vi' });
  });

  it('a unit that is not in the history gives null', () => {
    expect(lastChangeOf(h, 'product-types/no-such-profile')).toBeNull();
    expect(lastChangeOf(h, 'shared/no-such-group', 'x')).toBeNull();
  });
});
