// What the history knows about each change set for an undo, on real drafts and real applies: undoable by source AND by
// an applied draft, never for what the app wrote itself, and the chain of undos (A <- B <- C: B is undone by C, A is
// in effect again).
import { describe, expect, it } from 'vitest';
import { applyRuleDraft } from '@/lib/rules/edit/apply-rule-draft';
import { createRuleDraft } from '@/lib/rules/edit/create-rule-draft';
import { createUndoDraft } from '@/lib/rules/edit/undo-draft';
import { readChangeSet, readChangeSets } from '@/lib/views/rule-history-read-model';
import { readUndoStates } from '@/lib/views/rule-history-undo-state';
import { useTempDb } from '../db/helpers/temp-db';
import { cardEdit, deps, seededDb } from '../rules-edit/rule-drafts-fixtures';

type Db = ReturnType<typeof seededDb>;
const edit = (h: Db, group: string) => {
  const out = createRuleDraft(h, { change: cardEdit(group), kind: 'ui', actor: 'Vi' }, deps);
  return applyRuleDraft(h, out.draftId!, 'edit', deps).changeSetId;
};
const undo = (h: Db, id: number) => applyRuleDraft(h, createUndoDraft(h, id, 'Vi', deps).draftId!, 'undo', deps).changeSetId;
const stateOf = (h: Db, id: number) => readChangeSet(h, id, { unit: null, source: null })!;

describe('undo state in the history read model', () => {
  const temp = useTempDb();

  it('the seed (written by the app) is never undoable; a hand edit is; its undo says what it reverses', () => {
    const h = seededDb(temp);
    const a = edit(h, 'floral');
    expect(stateOf(h, 1)).toMatchObject({ source: 'seed', undoable: false, undoneBy: null, undoOf: null, unitCount: 80 });
    expect(stateOf(h, a)).toMatchObject({ undoable: true, undoneBy: null, undoOf: null, unitCount: 1, changeCount: 1 });
    const b = undo(h, a);
    expect(stateOf(h, a)).toMatchObject({ undoable: false, undoneBy: b });
    expect(stateOf(h, b)).toMatchObject({ source: 'undo', undoable: true, undoneBy: null, undoOf: a });
  });

  it('a chain A <- B <- C: B is undone by C, and A is in effect again (undoable, no undoneBy)', () => {
    const h = seededDb(temp);
    const a = edit(h, 'floral');
    const b = undo(h, a);
    const c = undo(h, b);
    expect(stateOf(h, a)).toMatchObject({ undoneBy: null, undoable: true });
    expect(stateOf(h, b)).toMatchObject({ undoneBy: c, undoable: false, undoOf: a });
    expect(stateOf(h, c)).toMatchObject({ undoneBy: null, undoable: true, undoOf: b });
    const page = readChangeSets(h, { unit: null, source: null, page: 1 });
    expect(page.rows.map((r) => [r.id, r.undoable, r.undoneBy, r.undoOf])).toEqual([[c, true, null, b], [b, false, c, a], [a, true, null, null], [1, false, null, null]]);
  });

  it('a draft-source set with no applied draft (written around the drafts) is not undoable; an empty list reads nothing', () => {
    const h = seededDb(temp);
    h.sqlite.prepare("insert into rule_change_sets(at, actor, source) values ('t', 'Vi', 'ui')").run();
    expect(readUndoStates(h, [{ id: 2, source: 'ui' }]).get(2)).toEqual({ undoable: false, undoneBy: null, undoOf: null });
    expect(readUndoStates(h, []).size).toBe(0);
  });
});
