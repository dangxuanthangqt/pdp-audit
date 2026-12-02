// applyRuleDraft: the one write path of a rules change. Reason required; the draft is prepared again on the rules as
// they are now (a blocking issue → refused); an import (and an undo) is backed up first and a failed backup refuses;
// then ONE transaction: the version must be the one the draft was prepared at, the touched units' images are kept, one
// change set is written with source / actor / reason / source_ref. Real rules, real validators, a real SQLite file.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { openDatabase } from '@/lib/db/client';
import { applyRuleDraft } from '@/lib/rules/edit/apply-rule-draft';
import { createRuleDraft } from '@/lib/rules/edit/create-rule-draft';
import { RuleDraftError } from '@/lib/rules/edit/rule-draft-errors';
import { createDraft, getDraft, discardDraft } from '@/lib/rules/edit/rule-drafts-store';
import { applyRuleChangeSet, RuleChangeSetRefused } from '@/lib/rules/history/apply-rule-change-set';
import { BackupFailed } from '@/lib/migrate/backup';
import { useTempDb } from '../db/helpers/temp-db';
import { rulesVersion } from '../rules/rule-tables-test-db';
import { entryOf, partialFile, realFileJson } from './rules-edit-fixtures';
import { CARD, cardEdit, cardFile, deps, groupOf, realModel, seededDb, sets } from './rule-drafts-fixtures';

const backupsIn = (file: string) => {
  const dir = path.join(path.dirname(file), 'backups');
  return fs.existsSync(dir) ? fs.readdirSync(dir) : [];
};
const draftOf = (h: ReturnType<typeof seededDb>, change = cardEdit('floral'), kind: 'ui' | 'import' = 'ui', extra = {}) => {
  const out = createRuleDraft(h, { change, kind, actor: 'Vi', ...extra }, deps);
  if (out.draftId === null) throw new Error('no draft was made');
  return out.draftId;
};
const failure = (fn: () => unknown): unknown => {
  try {
    fn();
  } catch (e) {
    return e;
  }
  return null;
};
const code = (e: unknown) => (e instanceof RuleDraftError || e instanceof RuleChangeSetRefused ? e.code : e);

describe('applyRuleDraft', () => {
  const temp = useTempDb();

  it('a hand edit: one change set (source ui, actor, reason, no source_ref), the unit changes, the draft keeps the images; no backup', () => {
    const h = seededDb(temp);
    const id = draftOf(h);
    const res = applyRuleDraft(h, id, '  Đổi nhóm  ', deps);
    expect(res).toEqual({ changeSetId: 2, rulesVersion: 2, backupFile: null });
    expect(sets(h).slice(1)).toEqual([{ id: 2, actor: 'Vi', source: 'ui', reason: 'Đổi nhóm', source_ref: null }]);
    expect(groupOf(h)).toBe('floral');
    expect(rulesVersion(h)).toBe('2');
    const draft = getDraft(h, id)!;
    expect(draft).toMatchObject({ status: 'applied', appliedChangeSetId: 2 });
    expect(Object.keys(draft.beforeUnits!)).toEqual([CARD]);
    expect(draft.beforeUnits![CARD]).toMatchObject({ payload: { group: 'card' } });
    expect(draft.afterUnits![CARD]).toMatchObject({ payload: { group: 'floral' } });
    expect(backupsIn(h.file)).toEqual([]);
  });

  it('an import: backed up first (before-rules-change-*), source import, source_ref = file name + sha256', () => {
    const h = seededDb(temp);
    const id = draftOf(h, cardFile('floral', 'giá mới.json'), 'import', { fileSha256: 'ab'.repeat(32) });
    const res = applyRuleDraft(h, id, 'Nhập tệp của Vi', deps);
    expect(res.backupFile).toMatch(/before-rules-change-\d{8}-\d{6}\.db$/);
    expect(backupsIn(h.file)).toEqual([path.basename(res.backupFile!)]);
    expect(sets(h)[1]).toMatchObject({ source: 'import', reason: 'Nhập tệp của Vi', source_ref: `file:giá mới.json;sha256:${'ab'.repeat(32)}` });
    expect(groupOf(h)).toBe('floral');
  });

  it('the backup holds the rules as they were BEFORE the import', () => {
    const h = seededDb(temp);
    const res = applyRuleDraft(h, draftOf(h, cardFile('floral'), 'import'), 'x', deps);
    const copy = temp.adopt(openDatabase(res.backupFile!, { migrate: false }));
    expect(groupOf(copy)).toBe('card');
    expect(copy.sqlite.prepare('select count(*) as n from rule_change_sets').get()).toEqual({ n: 1 });
    expect(groupOf(h)).toBe('floral');
  });

  it('a reason is required: 1 to 500 characters; nothing is written, nothing is backed up', () => {
    const h = seededDb(temp);
    const id = draftOf(h, cardFile('floral'), 'import');
    for (const reason of ['', '   ', 'x'.repeat(501)]) expect(code(failure(() => applyRuleDraft(h, id, reason, deps)))).toBe('REASON_INVALID');
    expect(sets(h)).toHaveLength(1);
    expect(backupsIn(h.file)).toEqual([]);
    expect(getDraft(h, id)!.status).toBe('open');
    expect(applyRuleDraft(h, id, 'x'.repeat(500), deps).changeSetId).toBe(2);
  });

  it('two drafts on the same version: the first applies, the second is refused RULES_VERSION_CONFLICT and stays open', () => {
    const h = seededDb(temp);
    const first = draftOf(h, cardEdit('floral'));
    const second = draftOf(h, cardEdit('sized'));
    applyRuleDraft(h, first, 'one', deps);
    const err = failure(() => applyRuleDraft(h, second, 'two', deps));
    expect(code(err)).toBe('RULES_VERSION_CONFLICT');
    expect(sets(h)).toHaveLength(2);
    expect(groupOf(h)).toBe('floral');
    expect(getDraft(h, second)!.status).toBe('open');
  });

  it('a backup that fails refuses the import: nothing written, the draft stays open', () => {
    const h = seededDb(temp);
    const id = draftOf(h, cardFile('floral'), 'import');
    const err = failure(() => applyRuleDraft(h, id, 'x', { ...deps, backup: () => { throw new BackupFailed('disk full'); } }));
    expect(code(err)).toBe('BACKUP_FAILED');
    expect(String((err as Error).message)).toMatch(/disk full/);
    expect(sets(h)).toHaveLength(1);
    expect(groupOf(h)).toBe('card');
    expect(getDraft(h, id)!.status).toBe('open');
  });

  it('an import into an in-memory database cannot be backed up, so it is refused (a hand edit needs no backup and goes through)', () => {
    const memory = temp.open(':memory:');
    applyRuleChangeSet(memory, realModel(), { actor: 'app-startup', source: 'seed' });
    expect(code(failure(() => applyRuleDraft(memory, draftOf(memory, cardFile('floral'), 'import'), 'x', deps)))).toBe('BACKUP_FAILED');
    expect(applyRuleDraft(memory, draftOf(memory, cardEdit('floral')), 'x', deps).changeSetId).toBe(2);
  });

  it('a draft whose change blocks on the rules as they are now is refused before any backup or write', () => {
    const h = seededDb(temp);
    const pack = entryOf(realFileJson(), 'product-types/bouquet-pack');
    pack.value.name = { pattern_set: 'no-such-set' };
    const id = createDraft(h, { kind: 'import', actor: 'Vi', baseVersion: 1, change: { kind: 'file', text: partialFile([pack]), fileName: 'bad.json' } });
    const err = failure(() => applyRuleDraft(h, id, 'x', deps));
    expect(code(err)).toBe('DRAFT_BLOCKED');
    expect((err as RuleDraftError).extra.blocking).toEqual([expect.objectContaining({ code: 'UNKNOWN_PATTERN_SET' })]);
    expect(sets(h)).toHaveLength(1);
    expect(backupsIn(h.file)).toEqual([]);
  });

  it('all or nothing: when marking the draft applied fails, the rules, the change set and the version are as they were', () => {
    const h = seededDb(temp);
    const id = draftOf(h);
    h.sqlite.exec("create trigger no_apply before update on rule_drafts begin select raise(abort, 'disk trouble'); end");
    expect(failure(() => applyRuleDraft(h, id, 'x', deps))).toBeInstanceOf(Error);
    expect(groupOf(h)).toBe('card');
    expect(sets(h)).toHaveLength(1);
    expect(rulesVersion(h)).toBe('1');
    h.sqlite.exec('drop trigger no_apply');
    expect(getDraft(h, id)!.status).toBe('open');
    expect(applyRuleDraft(h, id, 'x', deps).changeSetId).toBe(2);
  });

  it('only an open draft applies: not twice, not a discarded one, not an unknown one', () => {
    const h = seededDb(temp);
    const id = draftOf(h);
    applyRuleDraft(h, id, 'x', deps);
    expect(code(failure(() => applyRuleDraft(h, id, 'again', deps)))).toBe('DRAFT_NOT_OPEN');
    const other = draftOf(h, cardEdit('sized'));
    discardDraft(h, other);
    expect(code(failure(() => applyRuleDraft(h, other, 'x', deps)))).toBe('DRAFT_NOT_OPEN');
    expect(code(failure(() => applyRuleDraft(h, 999, 'x', deps)))).toBe('DRAFT_NOT_FOUND');
    expect(sets(h)).toHaveLength(2);
  });
});
