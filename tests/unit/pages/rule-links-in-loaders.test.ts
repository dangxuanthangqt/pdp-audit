// The loaders of the product and collection pages hand the page the links of its rows: read on a real database (seedWeb + a real
// scan, so real check results) and the real rules (the seed), no stubs. The key of a FAIL row must be there; a PASS row has none.
import { describe, expect, it } from 'vitest';
import { loadCollection } from '@/components/features/collection-detail/load-collection';
import { DEFAULT_FILTERS } from '@/components/features/listing/listing-filters';
import { loadProduct } from '@/components/features/product-detail/load-product';
import { getDbHandle } from '@/lib/db/client';
import { ruleLinkKey } from '@/lib/rules/locate/rule-link-key';
import { checkCollection } from '@/lib/scan/check-collection';
import type { ProductRow } from '@/lib/views/types';
import { seedWeb } from '../../helpers/builders';
import { tmpPathFixture } from '../../helpers/memory-db';

const tmp = tmpPathFixture();

async function scanned() {
  tmp.useAppDb();
  const h = getDbHandle();
  seedWeb(h);
  await checkCollection(h, 'xmas');
}
const needsAPerson = (r: ProductRow) => ['FAIL', 'MANUAL', 'NO_REFERENCE'].includes(r.status);

describe('rule links from the page loaders', () => {
  it('loadProduct: every FAIL / MANUAL / NO_REFERENCE row has its item|configuration key; a PASS row has none', async () => {
    await scanned();
    const loaded = await loadProduct('moose');
    if (loaded.state !== 'ok') throw new Error(`expected ok, got ${JSON.stringify(loaded)}`);
    const { rows, configuration, ruleLinks } = loaded.data;
    expect(configuration).toBe('Plushpop Card');
    expect(rows.some((r) => r.status === 'FAIL')).toBe(true);
    for (const r of rows) expect(ruleLinkKey(configuration, r.item) in ruleLinks, `${r.item} (${r.status})`).toBe(needsAPerson(r));
    // The failing price of a profile that exists: its own price comes first.
    const price = rows.find((r) => r.item === 'price')!;
    expect(price.status).toBe('FAIL');
    expect(ruleLinks[ruleLinkKey(configuration, 'price')]![0]).toMatchObject({ kind: 'profile', field: 'price' });
  });

  it('loadCollection: the links cover the listed rows of every product', async () => {
    await scanned();
    const loaded = await loadCollection('xmas', DEFAULT_FILTERS);
    if (loaded.state !== 'ok') throw new Error(`expected ok, got ${JSON.stringify(loaded)}`);
    const { products, ruleLinks } = loaded.data;
    const failing = products.flatMap((p) => p.rows.filter((r) => r.status === 'FAIL').map((r) => ruleLinkKey(p.configuration, r.item)));
    expect(failing.length).toBeGreaterThan(0);
    for (const key of failing) expect(key in ruleLinks, key).toBe(true);
  });
});
