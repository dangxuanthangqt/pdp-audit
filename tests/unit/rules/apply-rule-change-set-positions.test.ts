// Order of keyed and word lists is meaningful, so an added or removed element keeps its index in rule_changes
// (`new_position` in the new list, `old_position` in the old one): replaying a change set — drop the removed elements,
// then insert the added ones in ascending new_position — rebuilds exactly the list that was written.
import { describe, expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { formatRulePath, parseRulePath } from '@/lib/rules/history/rule-path';
import { createDatabaseRuleSource } from '@/lib/rules/sources/database-rule-source';
import type { StandardRuleData } from '@/lib/rules/standard/standard-rule-data';
import { changeRows, realModel, useRulesDb, type ChangeRow } from './rule-tables-test-db';

/** Rows that add or remove an element directly of the list at `listPath` in `unit`. */
function elementRows(rows: ChangeRow[], unit: string, listPath: string): ChangeRow[] {
  return rows.filter((r) => {
    if (r.unit !== unit) return false;
    const segs = parseRulePath(r.path);
    const last = segs[segs.length - 1];
    return last !== undefined && !('key' in last) && formatRulePath(segs.slice(0, -1)) === listPath;
  });
}

/** Rebuild the new list from the old one and the change rows, using the positions only. */
function replay(oldList: readonly unknown[], rows: ChangeRow[]): unknown[] {
  const out = structuredClone([...oldList]);
  for (const r of rows.filter((x) => x.new_json === null).sort((a, b) => b.old_position! - a.old_position!)) {
    expect(out[r.old_position!]).toEqual(JSON.parse(r.old_json!)); // the position points at the removed element
    out.splice(r.old_position!, 1);
  }
  for (const r of rows.filter((x) => x.old_json === null).sort((a, b) => a.new_position! - b.new_position!)) {
    out.splice(r.new_position!, 0, JSON.parse(r.new_json!));
  }
  return out;
}

describe('list positions in rule_changes', () => {
  const open = useRulesDb();
  const SYNC = { actor: 'tester', source: 'python-sync' } as const;

  function written(change: (next: StandardRuleData) => void): { h: DbHandle; before: StandardRuleData; after: StandardRuleData; rows: ChangeRow[] } {
    const h = open();
    applyRuleChangeSet(h, realModel(), SYNC);
    const before = createDatabaseRuleSource(h).load().data!;
    const next = realModel();
    change(next);
    const { changeSetId } = applyRuleChangeSet(h, next, SYNC);
    return { h, before, after: createDatabaseRuleSource(h).load().data!, rows: changeRows(h, changeSetId!) };
  }

  it('occasions: one removed and two inserted in the middle and at the end; replay gives the exact list', () => {
    const { before, after, rows } = written((next) => {
      const occ = next.shared.seasons.occasions;
      occ.splice(3, 1); // Kwanzaa
      occ.splice(1, 0, { occasion: 'Loi Krathong', keywords: ['krathong'] });
      occ.push({ occasion: 'Arbor Day', fixed: '04-24' });
    });
    const mine = elementRows(rows, 'shared/seasons', 'occasions');
    expect(mine.map((r) => [r.path, r.old_position, r.new_position])).toEqual([
      ['occasions[occasion=Kwanzaa]', 3, null],
      ['occasions[occasion=Loi Krathong]', null, 1],
      ['occasions[occasion=Arbor Day]', null, after.shared.seasons.occasions.length - 1],
    ]);
    expect(rows).toHaveLength(3);
    expect(replay(before.shared.seasons.occasions, mine)).toEqual(after.shared.seasons.occasions);
  });

  it('a word list: two words removed from the middle, one inserted first and one in the middle', () => {
    const { before, after, rows } = written((next) => {
      const words = next.shared.spelling.brand_words!;
      words.splice(2, 2);
      words.splice(0, 0, 'Aardvark');
      words.splice(3, 0, 'Mooncake');
    });
    const mine = elementRows(rows, 'shared/spelling', 'brand_words');
    expect(mine.map((r) => [r.old_position, r.new_position])).toEqual([[2, null], [3, null], [null, 0], [null, 3]]);
    expect(replay(before.shared.spelling.brand_words!, mine)).toEqual(after.shared.spelling.brand_words);
  });

  it('packs of a product type: insert and delete in the middle replay exactly; a whole-unit or leaf change has no position', () => {
    const { before, after, rows } = written((next) => {
      const pack = next.productTypes.find((p) => p.configuration === 'Lovepop Card Pack')!;
      if (pack.price?.method !== 'pack') throw new Error('Lovepop Card Pack is expected to have pack prices');
      pack.price.packs!.splice(1, 1); // size 4
      pack.price.packs!.splice(2, 0, { name: 'Pop-Up Card 6-Pack', size: 6, non_license: 60, license: 'unknown' });
      pack.price.packs![0]!.non_license = 33;
    });
    const packsOf = (d: StandardRuleData) => {
      const p = d.productTypes.find((x) => x.configuration === 'Lovepop Card Pack')!.price;
      return p?.method === 'pack' ? p.packs! : [];
    };
    const mine = elementRows(rows, 'product-types/lovepop-card-pack', 'price.packs');
    expect(mine.map((r) => [r.path, r.old_position, r.new_position])).toEqual([
      ['price.packs[size=4]', 1, null],
      ['price.packs[size=6]', null, 2],
    ]);
    const leaf = rows.find((r) => r.path === 'price.packs[size=3].non_license')!;
    expect([leaf.old_position, leaf.new_position]).toEqual([null, null]);
    const withLeaf = replay(packsOf(before), mine) as { non_license: unknown }[];
    withLeaf[0]!.non_license = JSON.parse(leaf.new_json!);
    expect(withLeaf).toEqual(packsOf(after));
  });
});
