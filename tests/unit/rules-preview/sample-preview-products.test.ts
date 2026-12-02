// Which products the live preview of a profile runs on: those of the profile's configuration that have check results, the
// ones that FAIL or need a MANUAL look first, then those that PASS somewhere, then the rest, each group by handle, at most
// the sample size. The same stored results always give the same sample (typing the same value twice shows the same rows).
import { describe, expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { samplePreviewProducts } from '@/lib/rules/preview/sample-preview-products';
import { useTempDb } from '../db/helpers/temp-db';
import { impactDb } from '../rules-edit/impact-fixtures';

const PLUSHPOP = 'Plushpop Card';
const handles = (h: DbHandle, configurations: readonly string[], size?: number) => {
  const out = samplePreviewProducts(h, configurations, size);
  return { handles: out.products.map((p) => p.handle), total: out.total };
};
const setStatus = (h: DbHandle, handle: string, status: string, item?: string) =>
  h.sqlite.prepare(`update check_results set status = ? where handle = ?${item ? ' and check_item = ?' : ''}`).run(...[status, handle, ...(item ? [item] : [])]);

describe('samplePreviewProducts', () => {
  const temp = useTempDb();

  it('FAIL/MANUAL first, then PASS, then the rest; by handle inside each group; at most the size; total counts them all', async () => {
    const h = await impactDb(temp);
    for (const handle of ['penguin', 'moose', 'owl', 'fox']) setStatus(h, handle, 'PASS');
    setStatus(h, 'penguin', 'MANUAL', 'name_pattern');
    setStatus(h, 'owl', 'FAIL', 'price');
    setStatus(h, 'fox', 'SKIPPED');
    expect(handles(h, [PLUSHPOP])).toEqual({ handles: ['owl', 'penguin', 'moose', 'fox'], total: 4 });
    expect(handles(h, [PLUSHPOP], 3)).toEqual({ handles: ['owl', 'penguin', 'moose'], total: 4 });
    expect(handles(h, [PLUSHPOP], 3)).toEqual(handles(h, [PLUSHPOP], 3));
  });

  it('full records with their Odoo data, of the configurations given only; several configurations at once', async () => {
    const h = await impactDb(temp);
    const one = samplePreviewProducts(h, ['Lovepop Card']);
    expect(one.products.map((p) => [p.handle, p.price, p.odoo?.product_configuration])).toEqual([['tree', 13, 'Lovepop Card']]);
    expect(one.products[0]!.description_text).toContain('Cover: Merry Christmas');
    expect(handles(h, ['Lovepop Card', PLUSHPOP], 10).total).toBe(5);
  });

  it('a configuration nobody has, a product without check results or without an Odoo record: never in the sample', async () => {
    const h = await impactDb(temp);
    expect(handles(h, ['Giant Card'])).toEqual({ handles: [], total: 0 });
    expect(handles(h, [])).toEqual({ handles: [], total: 0 });
    h.sqlite.prepare("delete from check_results where handle = 'owl'").run();
    h.sqlite.prepare("update products set sku = null where handle = 'fox'").run();
    expect(handles(h, [PLUSHPOP]).handles.sort()).toEqual(['moose', 'penguin']);
  });
});
