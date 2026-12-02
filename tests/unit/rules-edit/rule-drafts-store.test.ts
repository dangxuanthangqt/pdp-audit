// createRuleDraft (prepare → store) and the drafts store. A draft is stored only when the change is applicable AND
// changes something; a change that blocks or changes nothing comes back with its answer and no row; `check` never
// stores; a base version that is not the current one is a conflict at once. The store keeps the 20 newest unapplied
// drafts and every applied one (an undo needs it).
import { describe, expect, it } from 'vitest';
import { createRuleDraft } from '@/lib/rules/edit/create-rule-draft';
import { applyRuleDraft } from '@/lib/rules/edit/apply-rule-draft';
import { createDraft, discardDraft, getDraft, KEEP_UNAPPLIED_DRAFTS } from '@/lib/rules/edit/rule-drafts-store';
import { RuleChangeSetRefused } from '@/lib/rules/history/apply-rule-change-set';
import { useTempDb } from '../db/helpers/temp-db';
import { CARD, cardEdit, cardFile, deps, fullFile, seededDb, sets } from './rule-drafts-fixtures';
import { entryOf, partialFile, realFileJson } from './rules-edit-fixtures';

const rows = (h: ReturnType<typeof seededDb>) => h.sqlite.prepare('select id, status from rule_drafts order by id').all() as { id: number; status: string }[];
const base = { kind: 'ui', actor: 'Vi', baseVersion: 1, change: { kind: 'units', units: [] } } as const;

describe('createRuleDraft', () => {
  const temp = useTempDb();

  it('a change: one open draft with who, what it was prepared at, and the change to prepare again; the answer carries the diff', () => {
    const h = seededDb(temp);
    const out = createRuleDraft(h, { change: cardEdit('floral'), kind: 'ui', actor: 'Vi', baseVersion: 1 }, deps);
    expect(out).toMatchObject({ draftId: 1, canApply: true, nothingChanged: false, rulesVersion: 1, blocking: [] });
    expect(out.diff.map((d) => [d.unit, d.change])).toEqual([[CARD, 'changed']]);
    expect(getDraft(h, 1)).toMatchObject({ kind: 'ui', actor: 'Vi', baseVersion: 1, status: 'open', fileName: null, undoOfSetId: null, change: { kind: 'unit', unit: CARD } });
  });

  it('an import keeps the file name and hash; the answer says which file it read, not its units', () => {
    const h = seededDb(temp);
    const out = createRuleDraft(h, { change: cardFile('floral', 'a.json'), kind: 'import', actor: 'Vi', fileSha256: 'cd'.repeat(32) }, deps);
    expect(out.file).toEqual({ fileName: 'a.json', scope: 'partial', rulesVersion: 42 });
    expect(getDraft(h, out.draftId!)).toMatchObject({ kind: 'import', baseVersion: 1, fileName: 'a.json', fileSha256: 'cd'.repeat(32), change: { kind: 'file', fileName: 'a.json' } });
  });

  it('the current rules exported again change nothing: no draft', () => {
    const h = seededDb(temp);
    const out = createRuleDraft(h, { change: fullFile(), kind: 'import', actor: 'Vi' }, deps);
    expect(out).toMatchObject({ draftId: null, canApply: true, nothingChanged: true, diff: [] });
    expect(rows(h)).toEqual([]);
  });

  it('a blocking issue: no draft; the issues and the difference still come back', () => {
    const h = seededDb(temp);
    const pack = entryOf(realFileJson(), 'product-types/bouquet-pack');
    pack.value.name = { pattern_set: 'no-such-set' };
    const out = createRuleDraft(h, { change: { kind: 'file', text: partialFile([pack]), fileName: 'bad.json' }, kind: 'import', actor: 'Vi' }, deps);
    expect(out).toMatchObject({ draftId: null, canApply: false, nothingChanged: false });
    expect(out.blocking.map((i) => i.code)).toContain('UNKNOWN_PATTERN_SET');
    expect(out.diff.map((d) => d.unit)).toEqual(['product-types/bouquet-pack']);
    expect(rows(h)).toEqual([]);
  });

  it('check: the answer of a change, never a row', () => {
    const h = seededDb(temp);
    const out = createRuleDraft(h, { change: cardEdit('floral'), kind: 'ui', actor: 'Vi', check: true }, deps);
    expect(out).toMatchObject({ draftId: null, canApply: true, nothingChanged: false });
    expect(out.diff).toHaveLength(1);
    expect(rows(h)).toEqual([]);
  });

  it('a base version that is not the current one: RULES_VERSION_CONFLICT, no draft', () => {
    const h = seededDb(temp);
    expect(() => createRuleDraft(h, { change: cardEdit('floral'), kind: 'ui', actor: 'Vi', baseVersion: 7 }, deps)).toThrow(RuleChangeSetRefused);
    expect(rows(h)).toEqual([]);
  });

  it('the stored change is read back as a change that prepares again (a unit with null, several units)', () => {
    const h = seededDb(temp);
    const id = createDraft(h, { ...base, change: { kind: 'units', units: [{ unit: 'product-types/wreaths', value: null }] } });
    expect(getDraft(h, id)!.change).toEqual({ kind: 'units', units: [{ unit: 'product-types/wreaths', value: null }] });
  });
});

describe('drafts store', () => {
  const temp = useTempDb();

  it('keeps the 20 newest open or discarded drafts and every applied one', () => {
    const h = seededDb(temp);
    const applied = createRuleDraft(h, { change: cardEdit('floral'), kind: 'ui', actor: 'Vi' }, deps).draftId!;
    applyRuleDraft(h, applied, 'x', deps);
    for (let i = 0; i < KEEP_UNAPPLIED_DRAFTS + 5; i++) discardDraft(h, createDraft(h, { ...base, baseVersion: 2 }));
    const open = createDraft(h, { ...base, baseVersion: 2 });
    const left = rows(h);
    expect(left.filter((r) => r.status === 'applied')).toEqual([{ id: applied, status: 'applied' }]);
    expect(left.filter((r) => r.status !== 'applied')).toHaveLength(KEEP_UNAPPLIED_DRAFTS);
    expect(left.at(-1)).toEqual({ id: open, status: 'open' });
    expect(left.filter((r) => r.status !== 'applied')[0]!.id).toBe(open - KEEP_UNAPPLIED_DRAFTS + 1);
  });

  it('discard: only an open draft; an applied one is kept as it is', () => {
    const h = seededDb(temp);
    const id = createRuleDraft(h, { change: cardEdit('floral'), kind: 'ui', actor: 'Vi' }, deps).draftId!;
    applyRuleDraft(h, id, 'x', deps);
    expect(() => discardDraft(h, id)).toThrow(/DRAFT_NOT_OPEN|not open/);
    expect(getDraft(h, id)!.status).toBe('applied');
    expect(() => discardDraft(h, 404)).toThrow(/DRAFT_NOT_FOUND|not found/);
    expect(sets(h)).toHaveLength(2);
  });

  it('a draft row that cannot be read (bad JSON) is reported, not guessed', () => {
    const h = seededDb(temp);
    h.sqlite.prepare("insert into rule_drafts(created_at, kind, actor, base_version, candidate_json, status) values ('t', 'ui', 'Vi', 1, '{nope', 'open')").run();
    expect(() => getDraft(h, 1)).toThrow(/DRAFT_CORRUPT|cannot be read/);
    expect(getDraft(h, 5)).toBeNull();
  });
});
