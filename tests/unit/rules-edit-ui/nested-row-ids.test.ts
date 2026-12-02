// Lists inside the rows of a list (people → their words, occasions → their keywords, a pattern set → its patterns, a parent →
// its bubbles; plan 261202-0025 phase 06). A row id counts per list, so the id of a nested row carries the id of its parent
// (`i1.0`): the first keyword of occasion A and of occasion B must not share an id, or the error of one shows under the other.
import { describe, expect, it } from 'vitest';
import { locateIssuePath, type RowIndex } from '@/components/features/rules-edit/profile/issue-field-map';
import { newRid, rowsOf } from '@/components/features/rules-edit/profile/form-primitives';

describe('row ids of nested lists', () => {
  it('a list on its own is numbered i0, i1 …; a nested list carries the id of its parent row', () => {
    expect(rowsOf(['a', 'b'], (text) => ({ text })).map((r) => r.rid)).toEqual(['i0', 'i1']);
    expect(rowsOf(['a', 'b'], (text) => ({ text }), 'i3').map((r) => r.rid)).toEqual(['i3.0', 'i3.1']);
    expect(rowsOf(['a'], (text) => ({ text }), 'n7').map((r) => r.rid)).toEqual(['n7.0']);
  });

  it('a row the person adds is n<k>; inside a parent it carries the parent id, and no id is given twice', () => {
    const [a, b] = [newRid(), newRid('i2')];
    expect(a).toMatch(/^n\d+$/);
    expect(b).toMatch(/^i2\.n\d+$/);
    expect(newRid()).not.toBe(a);
  });
});

describe('locateIssuePath with lists inside rows', () => {
  const sent = {
    occasions: [
      { occasion: 'A', keywords: ['x', 'y'] },
      { occasion: 'B', keywords: ['x', 'y'] },
    ],
    pattern_sets: { pack: { patterns: ['p', 'q'] } },
  };
  const index: RowIndex = {
    lists: {
      occasions: ['i0', 'i1'],
      'occasions[].keywords#i0': ['i0.0', 'i0.1'],
      'occasions[].keywords#i1': ['i1.0', 'i1.1'],
      'pattern_sets.*.patterns#i0': ['i0.0', 'i0.1'],
    },
    maps: { pattern_sets: [{ key: 'pack', rid: 'i0' }] },
  };
  const known = new Set(['occasions', 'occasions[]', 'occasions[].occasion', 'occasions[].keywords', 'occasions[].keywords[]', 'pattern_sets', 'pattern_sets.*', 'pattern_sets.*.patterns', 'pattern_sets.*.patterns[]']);

  it('the same word in two occasions lands in the row of its own occasion', () => {
    expect(locateIssuePath('occasions[occasion=A].keywords[=x]', sent, index, known)).toEqual({ template: 'occasions[].keywords[]', rid: 'i0.0' });
    expect(locateIssuePath('occasions[occasion=B].keywords[=x]', sent, index, known)).toEqual({ template: 'occasions[].keywords[]', rid: 'i1.0' });
    expect(locateIssuePath('occasions[1].keywords[1]', sent, index, known)).toEqual({ template: 'occasions[].keywords[]', rid: 'i1.1' });
  });

  it('the nested list itself and its parent row are the nearest fields when the element is not found', () => {
    expect(locateIssuePath('occasions[occasion=B].keywords', sent, index, known)).toEqual({ template: 'occasions[].keywords', rid: 'i1' });
    expect(locateIssuePath('occasions[occasion=B].keywords[=zzz]', sent, index, known)).toEqual({ template: 'occasions[].keywords', rid: 'i1' });
    expect(locateIssuePath('occasions[occasion=B].occasion', sent, index, known)).toEqual({ template: 'occasions[].occasion', rid: 'i1' });
  });

  it('a list inside a map entry', () => {
    expect(locateIssuePath('pattern_sets.pack.patterns[=q]', sent, index, known)).toEqual({ template: 'pattern_sets.*.patterns[]', rid: 'i0.1' });
  });
});
