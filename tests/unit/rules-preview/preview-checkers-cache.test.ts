// The part of a preview that does not depend on the typed value (the catalog data and the checkers of the rules as they
// are) is built once and kept while nothing it was built from changes: the rules version, the catalog rows the indexes
// read, the Odoo load and the database file. Any of those moving builds it again, so "before" is never stale.
import { describe, expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { applyRuleDraft } from '@/lib/rules/edit/apply-rule-draft';
import { createRuleDraft } from '@/lib/rules/edit/create-rule-draft';
import { loadRulesBase } from '@/lib/rules/edit/read-rules-base';
import { previewBase } from '@/lib/rules/preview/preview-checkers-cache';
import { useTempDb } from '../db/helpers/temp-db';
import { cardEdit, deps } from '../rules-edit/rule-drafts-fixtures';
import { impactDb } from '../rules-edit/impact-fixtures';

const baseOf = (h: DbHandle) => previewBase(h, loadRulesBase(h, deps));

describe('previewBase', () => {
  const temp = useTempDb();

  it('kept while nothing moves; built again when a catalog row, the Odoo load or the rules version moves', async () => {
    const h = await impactDb(temp);
    const first = baseOf(h);
    expect(baseOf(h)).toBe(first);

    h.sqlite.prepare("update products set price = 21 where handle = 'owl'").run();
    const afterScan = baseOf(h);
    expect(afterScan).not.toBe(first);
    expect([...afterScan.input.products].find((r) => r.handle === 'owl')?.price).toBe(21);
    expect(baseOf(h)).toBe(afterScan);

    h.sqlite.prepare("insert into meta(key, value) values('odoo_loaded_at', '2026-12-02T10:00:00') on conflict(key) do update set value = excluded.value").run();
    const afterOdoo = baseOf(h);
    expect(afterOdoo).not.toBe(afterScan);

    const made = createRuleDraft(h, { change: cardEdit('floral'), kind: 'ui', actor: 'test' }, deps);
    applyRuleDraft(h, made.draftId!, 'move the version', deps);
    expect(baseOf(h)).not.toBe(afterOdoo);
  });

  it('another database file never reuses it', async () => {
    const a = await impactDb(temp);
    const b = await impactDb(temp);
    expect(baseOf(b)).not.toBe(baseOf(a));
  });
});
