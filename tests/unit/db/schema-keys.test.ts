import { describe, expect, it } from 'vitest';
import { checkResults, imageChecks, products } from '@/lib/db/schema';
import { useTempDb } from './helpers/temp-db';

const pkColumns = (sqlite: import('better-sqlite3').Database, table: string): string[] =>
  (sqlite.prepare('select name, pk from pragma_table_info(?) where pk > 0 order by pk').all(table) as { name: string }[]).map((c) => c.name);

describe('keys follow Python audit/db.py', () => {
  const temp = useTempDb();

  it('check_results is keyed by (handle, check_item), image_checks by handle', () => {
    const { sqlite } = temp.open();
    expect(pkColumns(sqlite, 'check_results')).toEqual(['handle', 'check_item']);
    expect(pkColumns(sqlite, 'image_checks')).toEqual(['handle']);
    for (const table of ['check_results', 'image_checks']) {
      const cols = (sqlite.prepare('select name from pragma_table_info(?)').all(table) as { name: string }[]).map((c) => c.name);
      expect(cols, `${table} has no sku column in Python`).not.toContain('sku');
    }
  });

  it('reviews and signoffs stay keyed by product key (sku or handle)', () => {
    const { sqlite } = temp.open();
    expect(pkColumns(sqlite, 'reviews')).toEqual(['product_key', 'check_item']);
    expect(pkColumns(sqlite, 'signoffs')).toEqual(['sku']);
  });

  it('two handles sharing one SKU keep separate results and image checks', () => {
    const { db } = temp.open();
    db.insert(products).values([{ handle: 'card-a', sku: 'S1' }, { handle: 'card-b', sku: 'S1' }]).run();
    for (const handle of ['card-a', 'card-b']) {
      db.insert(checkResults).values({ handle, checkItem: 'title', status: handle === 'card-a' ? 'PASS' : 'FAIL' }).run();
      db.insert(imageChecks).values({ handle, result: { handle } }).run();
    }
    const rows = db.select().from(checkResults).all();
    expect(rows.map((r) => [r.handle, r.status]).sort()).toEqual([['card-a', 'PASS'], ['card-b', 'FAIL']]);
    expect(db.select().from(imageChecks).all()).toHaveLength(2);
  });
});
