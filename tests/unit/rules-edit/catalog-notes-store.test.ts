// Catalog notes (plan 261202-0025 phase 07): the schema of a note (1–2000 characters after trimming, an optional
// decision with who and source) and the store on the real table (read all, upsert, delete, SQL with parameters).
import { beforeEach, describe, expect, it } from 'vitest';
import type { DbHandle } from '@/lib/db/client';
import { CatalogNoteBody, DECISION_NOTE_MAX, DECISION_TEXT_MAX, NOTE_MAX } from '@/lib/rules/catalog-notes/catalog-note-schema';
import { deleteCatalogNote, readCatalogNotes, saveCatalogNote } from '@/lib/rules/catalog-notes/catalog-notes-store';
import { loadAllRules } from '@/lib/rules/load-all-rules';
import { all, openMemoryDb } from '../../helpers/memory-db';

describe('CatalogNoteBody', () => {
  it('trims the note; 1 to 2000 characters', () => {
    expect(CatalogNoteBody.parse({ note: '  keep\nlines  ' })).toEqual({ note: 'keep\nlines' });
    expect(CatalogNoteBody.parse({ note: 'x'.repeat(NOTE_MAX) }).note).toHaveLength(NOTE_MAX);
    for (const note of ['', '   \n ', 'x'.repeat(NOTE_MAX + 1)]) expect(CatalogNoteBody.safeParse({ note }).success).toBe(false);
    expect(CatalogNoteBody.safeParse({}).success).toBe(false);
  });

  it('a decision needs who decided and the source; the date is optional and must be a date; no extra keys', () => {
    const good = { note: 'n', decision: { decided_by: 'Vi', source: 'chat', decided_on: '2026-12-02', note: 'why' } };
    expect(CatalogNoteBody.parse(good)).toEqual(good);
    expect(CatalogNoteBody.parse({ note: 'n', decision: { decided_by: 'Vi', source: 'chat' } }).decision).toEqual({ decided_by: 'Vi', source: 'chat' });
    for (const decision of [{ source: 'chat' }, { decided_by: 'Vi' }, { decided_by: ' ', source: 'chat' }, { decided_by: 'Vi', source: '' }, { decided_by: 'Vi', source: 'chat', decided_on: '2026-13-40' }, { decided_by: 'Vi', source: 'chat', extra: 1 }]) {
      expect(CatalogNoteBody.safeParse({ note: 'n', decision }).success).toBe(false);
    }
    expect(CatalogNoteBody.safeParse({ note: 'n', extra: true }).success).toBe(false);
  });
});

describe('CatalogNoteBody: decision strings are bounded', () => {
  const decision = (over: Record<string, string | undefined>) => ({ note: 'n', decision: { decided_by: 'Vi', source: 'chat', ...over } });
  it('who and source up to 200 characters, the decision note up to 2000; one more is refused', () => {
    expect(CatalogNoteBody.safeParse(decision({ decided_by: 'x'.repeat(DECISION_TEXT_MAX), source: 'y'.repeat(DECISION_TEXT_MAX), note: 'z'.repeat(DECISION_NOTE_MAX) })).success).toBe(true);
    for (const over of [{ decided_by: 'x'.repeat(DECISION_TEXT_MAX + 1) }, { source: 'y'.repeat(DECISION_TEXT_MAX + 1) }, { note: 'z'.repeat(DECISION_NOTE_MAX + 1) }]) {
      expect(CatalogNoteBody.safeParse(decision(over)).success).toBe(false);
    }
    expect([DECISION_TEXT_MAX, DECISION_NOTE_MAX]).toEqual([200, 2000]);
  });
});

describe('the catalog notes store', () => {
  let h: DbHandle;
  beforeEach(() => void (h = openMemoryDb()));
  const rule = loadAllRules().model.catalog[0]!.id;

  it('reads nothing at first, saves, reads back as a map by rule id', () => {
    expect(readCatalogNotes(h)).toEqual(new Map());
    saveCatalogNote(h, rule, { note: 'first', decision: { decided_by: 'Vi', source: 'chat' } }, { at: '2026-12-02T09:00:00', by: 'Vi' });
    saveCatalogNote(h, 'PRICE-OTHER', { note: 'second' }, { at: '2026-12-02T09:01:00', by: 'Vi' });
    const notes = readCatalogNotes(h);
    expect([...notes.keys()].sort()).toEqual([rule, 'PRICE-OTHER'].sort());
    expect(notes.get(rule)).toEqual({ ruleId: rule, note: 'first', decision: { decided_by: 'Vi', source: 'chat' }, updatedAt: '2026-12-02T09:00:00', updatedBy: 'Vi' });
    expect(notes.get('PRICE-OTHER')!.decision).toBeNull();
  });

  it('saving again replaces the note, the decision (also removing it) and who/when; one row per rule', () => {
    saveCatalogNote(h, rule, { note: 'a', decision: { decided_by: 'Vi', source: 'chat' } }, { at: 't1', by: 'Vi' });
    saveCatalogNote(h, rule, { note: 'b' }, { at: 't2', by: 'Other' });
    expect(readCatalogNotes(h).get(rule)).toEqual({ ruleId: rule, note: 'b', decision: null, updatedAt: 't2', updatedBy: 'Other' });
    expect(all(h, 'select rule_id from rule_catalog_notes')).toHaveLength(1);
  });

  it('a rule id with SQL characters is data, not SQL', () => {
    const odd = "PRICE-X'); DROP TABLE rule_catalog_notes;--";
    saveCatalogNote(h, odd, { note: 'n' }, { at: 't', by: 'Vi' });
    expect(readCatalogNotes(h).get(odd)!.note).toBe('n');
    deleteCatalogNote(h, odd);
    expect(readCatalogNotes(h).size).toBe(0);
  });

  it('delete removes the note and is fine when there is none; it never touches rule_changes', () => {
    const before = all(h, 'select count(*) as n from rule_change_sets');
    saveCatalogNote(h, rule, { note: 'a' }, { at: 't', by: 'Vi' });
    deleteCatalogNote(h, rule);
    deleteCatalogNote(h, rule);
    expect(readCatalogNotes(h).size).toBe(0);
    expect(all(h, 'select count(*) as n from rule_change_sets')).toEqual(before);
  });

  it('a note whose decision is corrupt in the table reads as a note with no decision, not an error', () => {
    h.sqlite.prepare("insert into rule_catalog_notes (rule_id, note, decision_json, updated_at, updated_by) values ('PRICE-A', 'n', '{broken', 't', 'Vi')").run();
    expect(readCatalogNotes(h).get('PRICE-A')).toMatchObject({ note: 'n', decision: null });
  });

  it('a note of a rule that is no longer in the catalog stays in the table and is harmless', () => {
    saveCatalogNote(h, 'PRICE-GONE', { note: 'orphan' }, { at: 't', by: 'Vi' });
    expect(readCatalogNotes(h).get('PRICE-GONE')!.note).toBe('orphan');
  });
});
