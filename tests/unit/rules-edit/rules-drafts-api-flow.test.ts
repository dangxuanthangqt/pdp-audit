// The way a rules change goes through the routes app/api/rules/drafts (file or edit → draft → apply → undo): the draft
// and its difference, the file kept off the disk, the history it leaves, a stale or blocked change (409), undo.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { POST as applyPost } from '@/app/api/rules/drafts/[id]/apply/route';
import { DELETE as draftDelete, GET as draftGet } from '@/app/api/rules/drafts/[id]/route';
import { POST as draftsPost } from '@/app/api/rules/drafts/route';
import { getDbHandle } from '@/lib/db/client';
import { ACTOR, BASE, body, cardWith, ctx, json, setup, sets, upload } from './rules-drafts-api-fixtures';
import { entryOf, partialFile, realFileJson, realFileText } from './rules-edit-fixtures';

describe('the draft routes', () => {
  it('a hand edit: 201 with the draft and the difference; apply writes ONE ui set; the draft then reads as applied', async () => {
    setup();
    const card = cardWith('floral');
    const made = await draftsPost(json('/api/rules/drafts', { unit: card.unit, value: card.value, baseVersion: 1 }), ctx());
    expect(made.status).toBe(201);
    const out = await body(made);
    expect(out).toMatchObject({ draftId: 1, canApply: true, nothingChanged: false, rulesVersion: 1, blocking: [] });
    expect(out.diff).toEqual([expect.objectContaining({ unit: card.unit, change: 'changed' })]);
    const open = await body(await draftGet(new Request(`${BASE}/api/rules/drafts/1`), ctx({ id: '1' })));
    expect(open.draft).toMatchObject({ id: 1, kind: 'ui', actor: ACTOR, status: 'open', changeKind: 'unit' });
    expect(open.now).toMatchObject({ stale: false, canApply: true, rulesVersion: 1 });
    const done = await applyPost(json('/api/rules/drafts/1/apply', { reason: 'Đổi nhóm' }), ctx({ id: '1' }));
    expect([done.status, await body(done)]).toEqual([200, { changeSetId: 2, rulesVersion: 2, backup: null }]);
    expect(sets().slice(1)).toEqual([{ id: 2, actor: ACTOR, source: 'ui', reason: 'Đổi nhóm', source_ref: null }]);
    const after = await body(await draftGet(new Request(`${BASE}/api/rules/drafts/1`), ctx({ id: '1' })));
    expect(after).toMatchObject({ draft: { status: 'applied', appliedChangeSetId: 2 }, now: null });
    expect(after.draft).not.toHaveProperty('beforeUnits'); // the stored images of the units are for undo, not for the client
    expect(after.draft).not.toHaveProperty('afterUnits');
    expect(after.draft).not.toHaveProperty('change');
  });

  it('an uploaded file: 201, backed up at apply, one import set with the file name and sha256; the file never reaches the disk', async () => {
    setup();
    const text = partialFile([cardWith('floral')]);
    const made = await body(await draftsPost(await upload('giá mới.json', text), ctx()));
    expect(made).toMatchObject({ draftId: 1, canApply: true, file: { fileName: 'giá mới.json', scope: 'partial' } });
    expect(made.file).not.toHaveProperty('units');
    const done = await body(await applyPost(json('/api/rules/drafts/1/apply', { reason: 'Nhập' }), ctx({ id: '1' })));
    expect(done.backup).toMatch(/^before-rules-change-.*\.db$/);
    expect(sets()[1]).toMatchObject({ source: 'import', source_ref: expect.stringMatching(/^file:giá mới\.json;sha256:[0-9a-f]{64}$/) });
    const dataDir = process.env.PDP_DATA_DIR!;
    expect(fs.readdirSync(dataDir).filter((f) => f.endsWith('.json'))).toEqual([]);
    expect(fs.readdirSync(path.join(dataDir, 'backups'))).toEqual([done.backup]);
  });

  it('a file that blocks: 200, no draft, the issues with place, sentence key and technical line', async () => {
    setup();
    const pack = entryOf(realFileJson(), 'product-types/bouquet-pack');
    pack.value.name = { pattern_set: 'no-such-set' };
    const res = await draftsPost(await upload('bad.json', partialFile([pack])), ctx());
    expect(res.status).toBe(200);
    const out = await body(res);
    expect(out).toMatchObject({ draftId: null, canApply: false });
    expect(out.blocking).toEqual([
      expect.objectContaining({
        code: 'UNKNOWN_PATTERN_SET',
        unit: 'product-types/bouquet-pack',
        sentence: { key: 'ruleIssues.UNKNOWN_PATTERN_SET', params: {} },
        location: expect.objectContaining({ filePointer: expect.stringMatching(/^units\[0\]\.value/), technical: expect.stringContaining('no pattern set "no-such-set"') }),
      }),
    ]);
    expect(sets()).toHaveLength(1);
  });

  it('the current rules exported again: 200 nothingChanged, no draft; check never stores', async () => {
    setup();
    const same = await body(await draftsPost(await upload('now.json', realFileText()), ctx()));
    expect(same).toMatchObject({ draftId: null, canApply: true, nothingChanged: true });
    const card = cardWith('floral');
    const checked = await body(await draftsPost(json('/api/rules/drafts', { unit: card.unit, value: card.value, check: true }), ctx()));
    expect(checked).toMatchObject({ draftId: null, canApply: true, nothingChanged: false });
    expect(getDbHandle().sqlite.prepare('select count(*) as n from rule_drafts').get()).toEqual({ n: 0 });
  });

  it('a stale baseVersion: 409 RULES_VERSION_CONFLICT; two drafts on one version: the second apply is 409', async () => {
    setup();
    const card = cardWith('floral');
    const stale = await draftsPost(json('/api/rules/drafts', { unit: card.unit, value: card.value, baseVersion: 9 }), ctx());
    expect([stale.status, (await body(stale)).code]).toEqual([409, 'RULES_VERSION_CONFLICT']);
    const second = cardWith('sized');
    await draftsPost(json('/api/rules/drafts', { units: [{ unit: card.unit, value: card.value }] }), ctx());
    await draftsPost(json('/api/rules/drafts', { units: [{ unit: second.unit, value: second.value }] }), ctx());
    expect((await applyPost(json('/api/rules/drafts/1/apply', { reason: 'a' }), ctx({ id: '1' }))).status).toBe(200);
    const conflict = await applyPost(json('/api/rules/drafts/2/apply', { reason: 'b' }), ctx({ id: '2' }));
    expect([conflict.status, (await body(conflict)).code]).toEqual([409, 'RULES_VERSION_CONFLICT']);
  });

  it('undo: {undoOf} makes the reverse draft (201), applied it is an undo set; again → 409 UNDO_BLOCKED naming the set', async () => {
    setup();
    const card = cardWith('floral');
    await draftsPost(json('/api/rules/drafts', { unit: card.unit, value: card.value }), ctx());
    await applyPost(json('/api/rules/drafts/1/apply', { reason: 'x' }), ctx({ id: '1' }));
    const made = await draftsPost(json('/api/rules/drafts', { undoOf: 2 }), ctx());
    expect([made.status, (await body(made)).draftId]).toEqual([201, 2]);
    const done = await body(await applyPost(json('/api/rules/drafts/2/apply', { reason: 'undo' }), ctx({ id: '2' })));
    expect(done.backup).toMatch(/^before-rules-change-/);
    expect(sets()[2]).toMatchObject({ source: 'undo', source_ref: 'undo:2' });
    const blocked = await draftsPost(json('/api/rules/drafts', { undoOf: 2 }), ctx());
    expect(blocked.status).toBe(409);
    expect(await body(blocked)).toMatchObject({ code: 'UNDO_BLOCKED', blockedBy: [expect.objectContaining({ id: 3, source: 'undo' })] });
    expect((await draftsPost(json('/api/rules/drafts', { undoOf: 1 }), ctx())).status).toBe(409); // the seed set: not undoable
  });

  it('apply: reason 1–500 characters (400), unknown draft 404, not open 409, bad id 400; DELETE discards an open draft only', async () => {
    setup();
    const card = cardWith('floral');
    await draftsPost(json('/api/rules/drafts', { unit: card.unit, value: card.value }), ctx());
    for (const reason of ['', '  ', 'x'.repeat(501)]) expect((await applyPost(json('/api/rules/drafts/1/apply', { reason }), ctx({ id: '1' }))).status).toBe(400);
    expect((await applyPost(json('/api/rules/drafts/1/apply', {}), ctx({ id: '1' }))).status).toBe(400);
    expect((await applyPost(json('/api/rules/drafts/77/apply', { reason: 'x' }), ctx({ id: '77' }))).status).toBe(404);
    expect((await applyPost(json('/api/rules/drafts/abc/apply', { reason: 'x' }), ctx({ id: 'abc' }))).status).toBe(400);
    expect((await draftDelete(new Request(`${BASE}/api/rules/drafts/1`, { method: 'DELETE' }), ctx({ id: '1' }))).status).toBe(200);
    const again = await applyPost(json('/api/rules/drafts/1/apply', { reason: 'x' }), ctx({ id: '1' }));
    expect([again.status, (await body(again)).code]).toEqual([409, 'DRAFT_NOT_OPEN']);
    expect((await draftDelete(new Request(`${BASE}/api/rules/drafts/9`, { method: 'DELETE' }), ctx({ id: '9' }))).status).toBe(404);
    expect(sets()).toHaveLength(1);
  });
});
