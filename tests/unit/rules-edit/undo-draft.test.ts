// createUndoDraft: the reverse of a change set written through a draft (source import, ui, undo), as a draft of its own
// that goes through the same pipeline and the same apply (backed up, reason, one `undo` change set). Refused when a
// later change set touched one of the units (the refusal names it), when the unit is no longer as the change left it,
// or when the set did not come from a draft. Undoing an undo is a redo.
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyRuleDraft } from '@/lib/rules/edit/apply-rule-draft';
import { createRuleDraft } from '@/lib/rules/edit/create-rule-draft';
import { RuleDraftError } from '@/lib/rules/edit/rule-draft-errors';
import { getDraft } from '@/lib/rules/edit/rule-drafts-store';
import { createUndoDraft } from '@/lib/rules/edit/undo-draft';
import { applyRuleChangeSet } from '@/lib/rules/history/apply-rule-change-set';
import { DEFAULT_RULE_SCHEMA } from '@/lib/rules/history/rule-rows-mapping';
import { createDatabaseRuleSource } from '@/lib/rules/sources/database-rule-source';
import type { RuleUpgradeStep } from '@/lib/rules/schema-upgrades/rule-upgrade-steps';
import { useTempDb } from '../db/helpers/temp-db';
import { entryOf, partialFile, realFileJson } from './rules-edit-fixtures';
import { CARD, WREATHS, cardEdit, deps, exportedText, groupOf, realModel, seededDb, sets, storedModel } from './rule-drafts-fixtures';

type Db = ReturnType<typeof seededDb>;
const make = (h: Db, change: Parameters<typeof createRuleDraft>[1]['change'], kind: 'ui' | 'import' = 'ui') => {
  const out = createRuleDraft(h, { change, kind, actor: 'Vi' }, deps);
  return applyRuleDraft(h, out.draftId!, `reason ${kind}`, deps).changeSetId;
};
const refusal = (fn: () => unknown): RuleDraftError => {
  try {
    fn();
  } catch (e) {
    if (e instanceof RuleDraftError) return e;
    throw e;
  }
  throw new Error('expected a refusal');
};
const undo = (h: Db, setId: number, reason = 'undo') => {
  const out = createUndoDraft(h, setId, 'Vi', deps);
  return { out, applied: applyRuleDraft(h, out.draftId!, reason, deps) };
};

describe('createUndoDraft', () => {
  const temp = useTempDb();

  it('a hand edit: undoing it puts the unit back exactly (the export is the same text), as ONE undo change set', () => {
    const h = seededDb(temp);
    const original = exportedText(h);
    const set = make(h, cardEdit('floral'));
    expect(groupOf(h)).toBe('floral');
    const { out, applied } = undo(h, set, 'Nhầm');
    expect(out).toMatchObject({ canApply: true, rulesVersion: 2 });
    expect(out.diff.map((d) => d.unit)).toEqual([CARD]);
    expect(groupOf(h)).toBe('card');
    expect(exportedText(h)).toBe(original);
    expect(sets(h).slice(2)).toEqual([{ id: applied.changeSetId, actor: 'Vi', source: 'undo', reason: 'Nhầm', source_ref: `undo:${set}` }]);
    expect(getDraft(h, out.draftId!)).toMatchObject({ kind: 'undo', undoOfSetId: set, baseVersion: 2 });
    expect(applied.backupFile).toMatch(/before-rules-change-/);
  });

  it('an undo can be undone (a redo); the set it reversed can then not be undone again', () => {
    const h = seededDb(temp);
    const set = make(h, cardEdit('floral'));
    const first = undo(h, set);
    expect(groupOf(h)).toBe('card');
    expect(refusal(() => createUndoDraft(h, set, 'Vi', deps))).toMatchObject({ code: 'UNDO_BLOCKED', extra: { blockedBy: [expect.objectContaining({ id: first.applied.changeSetId, source: 'undo' })] } });
    const redo = undo(h, first.applied.changeSetId);
    expect(groupOf(h)).toBe('floral');
    // The redo put the unit back as `set` left it, so `set` can be undone again (before: blocked by the two later sets).
    undo(h, set);
    expect(groupOf(h)).toBe('card');
    expect(redo.applied.changeSetId).toBeGreaterThan(first.applied.changeSetId);
  });

  it('two edits of one profile undone newest first: the second undo is allowed because the profile is again as the first edit left it', () => {
    const h = seededDb(temp);
    const original = exportedText(h);
    const a = make(h, cardEdit('floral'));
    const withNote = cardEdit('floral');
    (withNote as { value: { notes?: string[] } }).value.notes = ['second edit'];
    const b = make(h, withNote);
    expect(refusal(() => createUndoDraft(h, a, 'Vi', deps))).toMatchObject({ code: 'UNDO_BLOCKED', extra: { blockedBy: [expect.objectContaining({ id: b, units: [CARD] })] } });
    undo(h, b);
    expect(groupOf(h)).toBe('floral');
    undo(h, a);
    expect(exportedText(h)).toBe(original);
    expect(sets(h).map((s) => (s as { source: string }).source)).toEqual(['seed', 'ui', 'ui', 'undo', 'undo']);
  });

  it('an import that added a product type: undoing removes it; one that removed a product type: undoing brings it back', () => {
    const h = seededDb(temp);
    const original = exportedText(h);
    const model = realModel();
    const wreaths = structuredClone(model.productTypes.find((p) => p.configuration === 'Wreaths')!);
    const removal = { kind: 'file' as const, fileName: 'less.json', text: JSON.stringify({ ...realFileJson(), units: realFileJson().units.filter((u) => u.unit !== WREATHS) }) };
    const removed = make(h, removal, 'import');
    expect(storedModel(h).productTypes.some((p) => p.configuration === 'Wreaths')).toBe(false);
    undo(h, removed);
    expect(exportedText(h)).toBe(original);
    const clone = { ...structuredClone(wreaths), configuration: 'Wreaths Two' };
    const addition = { kind: 'file' as const, fileName: 'more.json', text: partialFile([{ unit: 'product-types/wreaths-two', kind: 'product-type', schema_version: 1, value: clone as never }]) };
    const added = make(h, addition, 'import');
    expect(storedModel(h).productTypes.some((p) => p.configuration === 'Wreaths Two')).toBe(true);
    undo(h, added);
    expect(exportedText(h)).toBe(original);
  });

  it('refused while a later change set touched the same unit, naming it; another unit does not block', () => {
    const h = seededDb(temp);
    const first = make(h, cardEdit('floral'));
    const wreath = entryOf(realFileJson(), WREATHS);
    wreath.value.group = 'sized';
    make(h, { kind: 'unit', unit: WREATHS, value: wreath.value });
    undo(h, first); // a later set exists, but on another unit
    const second = make(h, cardEdit('sized'));
    const third = make(h, cardEdit('floral'));
    const err = refusal(() => createUndoDraft(h, second, 'Vi', deps));
    expect(err.code).toBe('UNDO_BLOCKED');
    expect(err.extra.blockedBy).toEqual([{ id: third, at: expect.any(String), actor: 'Vi', source: 'ui', units: [CARD] }]);
    expect(getDraft(h, 1)).not.toBeNull();
  });

  it('a multi-unit set: only a unit that really drifted blocks, and blockedBy names only that unit (a unit a later set touched but restored does not count)', () => {
    const h = seededDb(temp);
    const units = (card: string, wreaths: string) => {
      const wreath = entryOf(realFileJson(), WREATHS);
      wreath.value.group = wreaths;
      return { kind: 'units' as const, units: [{ unit: CARD, value: (cardEdit(card) as { value: unknown }).value }, { unit: WREATHS, value: wreath.value }] };
    };
    const first = make(h, units('floral', 'sized'));
    const later = make(h, units('sentiment-set', 'ungrouped')); // both units now differ from what `first` wrote
    const wreath = entryOf(realFileJson(), WREATHS);
    wreath.value.group = 'sized';
    make(h, { kind: 'unit', unit: WREATHS, value: wreath.value }); // the wreaths are restored to exactly what `first` wrote: not drifted any more
    const err = refusal(() => createUndoDraft(h, first, 'Vi', deps));
    expect(err.code).toBe('UNDO_BLOCKED');
    expect(err.extra.blockedBy).toEqual([{ id: later, at: expect.any(String), actor: 'Vi', source: 'ui', units: [CARD] }]);
  });

  it('CONSCIOUS DECISION: a later set that put a unit back BY HAND to exactly the image the first set wrote does not block the first set\'s undo (the review diff and the required reason are the guard)', () => {
    const h = seededDb(temp);
    const original = exportedText(h);
    const first = make(h, cardEdit('floral'));
    make(h, cardEdit('sized'));
    make(h, cardEdit('floral')); // the person deliberately wrote the first set's value again
    undo(h, first);
    expect(groupOf(h)).toBe('card');
    expect(exportedText(h)).toBe(original);
  });

  it('a later upgrade set that really changed the unit blocks too', () => {
    const h = seededDb(temp);
    const set = make(h, cardEdit('floral'));
    // An upgrade that really changed the unit (the row differs from what `set` wrote), so the unit has drifted AND a later set touched it.
    h.sqlite.prepare("insert into rule_change_sets(at, actor, source) values ('t', 'app', 'upgrade')").run();
    h.sqlite.prepare("insert into rule_changes(change_set_id, unit, path, old_json, new_json) values (3, ?, 'group', '\"floral\"', '\"sized\"')").run(CARD);
    h.sqlite.prepare("update rule_product_types set grp = 'sized' where slug = 'lovepop-card'").run();
    expect(refusal(() => createUndoDraft(h, set, 'Vi', deps)).extra.blockedBy).toEqual([expect.objectContaining({ id: 3, source: 'upgrade' })]);
  });

  it('a later set that touched the unit but left it as the change wrote it does not block (the unit has not drifted)', () => {
    const h = seededDb(temp);
    const set = make(h, cardEdit('floral'));
    h.sqlite.prepare("insert into rule_change_sets(at, actor, source) values ('t', 'app', 'upgrade')").run();
    h.sqlite.prepare("insert into rule_changes(change_set_id, unit, path, old_json, new_json) values (3, ?, 'group', '1', '1')").run(CARD);
    undo(h, set);
    expect(groupOf(h)).toBe('card');
  });

  it('refused when the unit is not as the change left it (edited outside the app)', () => {
    const h = seededDb(temp);
    const set = make(h, cardEdit('floral'));
    h.sqlite.prepare("update rule_product_types set grp = 'sized' where slug = 'lovepop-card'").run();
    expect(refusal(() => createUndoDraft(h, set, 'Vi', deps))).toMatchObject({ code: 'UNDO_DRIFT', extra: { units: [CARD] } });
  });

  it('a before image of an older schema version is brought to the current shape before it is put back', () => {
    // The app reads `thresholds` at version 2 (old_sku_limit was renamed old_sku_max); the image the edit kept is the v1 form.
    const rename: RuleUpgradeStep = {
      kind: 'thresholds', from: 1, to: 2,
      upgrade: (p) => { const { old_sku_limit, ...rest } = p as Record<string, unknown>; return { ...rest, old_sku_max: old_sku_limit }; },
    };
    const v2 = { steps: [rename], versions: { ...DEFAULT_RULE_SCHEMA.versions, thresholds: 2 } };
    const at2 = { ...deps, schema: v2 };
    const h = temp.open(path.join(temp.newDir(), 'pdp-audit-v2.db'));
    applyRuleChangeSet(h, realModel(), { actor: 'app-startup', source: 'seed' }, v2);
    const thresholds = () => structuredClone(createDatabaseRuleSource(h, v2).load().data!.shared.thresholds);
    const edited = thresholds();
    const draft = createRuleDraft(h, { change: { kind: 'unit', unit: 'shared/thresholds', value: { ...edited, old_sku_max: 4321 } }, kind: 'ui', actor: 'Vi' }, at2);
    const set = applyRuleDraft(h, draft.draftId!, 'raise it', at2).changeSetId;
    const { old_sku_max, ...rest } = edited as Record<string, unknown>;
    const old = { before_units_json: JSON.stringify({ 'shared/thresholds': { payload: { ...rest, old_sku_limit: old_sku_max }, schemaVersion: 1 } }) };
    h.sqlite.prepare('update rule_drafts set before_units_json = ? where applied_change_set_id = ?').run(old.before_units_json, set);
    const out = createUndoDraft(h, set, 'Vi', at2);
    applyRuleDraft(h, out.draftId!, 'undo', at2);
    expect(thresholds()).toEqual(edited);
  });

  it('only a set written through a draft can be undone: not the seed, not an unknown id, not an upgrade', () => {
    const h = seededDb(temp);
    expect(refusal(() => createUndoDraft(h, 1, 'Vi', deps)).code).toBe('UNDO_NOT_POSSIBLE');
    expect(refusal(() => createUndoDraft(h, 99, 'Vi', deps)).code).toBe('UNDO_NOT_POSSIBLE');
    const next = realModel();
    next.productTypes[0]!.group = 'floral';
    applyRuleChangeSet(h, next, { actor: 'Vi', source: 'ui', expectedVersion: 1 }); // written around the drafts
    expect(refusal(() => createUndoDraft(h, 2, 'Vi', deps)).code).toBe('UNDO_NOT_POSSIBLE');
  });
});
