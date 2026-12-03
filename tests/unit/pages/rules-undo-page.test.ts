// @vitest-environment jsdom
// /rules/history/<id>/undo on a throwaway data dir (rule import and editing phase 08): the header with its trail, 404 for an
// id that is not a number or has no change set, the explanation (and NO draft) for a set the app wrote and for one that was
// already undone, and for an undoable one the draft request on open.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { screen, within } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import UndoChangeSetPage from '@/app/(pages)/rules/history/[id]/undo/page';
import { closeDb } from '@/lib/db/client';
import { mockFetch } from './fetch-mock';
import { writePeopleSets } from './rules-history-fixtures';
import { renderPageUi, seriousViolations, setupVirtualViewport } from './render-helpers';

vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => h('img', { src, alt }) }));
vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));

setupVirtualViewport(1600);

/** A paragraph by its whole text (some carry a nested span for a name or a number). */
const para = (text: string) => screen.getByText((_, el) => el?.tagName === 'P' && el.textContent === text);
const open = async (id: string, reason?: string) => renderPageUi(h('div', null, await UndoChangeSetPage({ params: Promise.resolve({ id }), searchParams: Promise.resolve(reason === undefined ? {} : { reason }) })));

let dataDir = '';
const savedEnv = { ...process.env };
beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-rules-undo-page-'));
  process.env.PDP_DATA_DIR = dataDir;
});
afterEach(() => {
  closeDb();
  fs.rmSync(dataDir, { recursive: true, force: true });
  process.env = { ...savedEnv };
});

describe('the undo page', () => {
  it('an id that is not a whole number, or that no change set has, is a 404', async () => {
    writePeopleSets();
    for (const id of ['abc', '0', '-3', '1.5', '1234567890123', '99999']) await expect(open(id), id).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/);
  });

  it('a set that can be undone: its own header and trail, who made it, then the draft is asked for once (the review follows)', async () => {
    const { editId } = writePeopleSets();
    const { callsTo } = mockFetch({ [`POST /api/rules/drafts`]: { status: 409, body: { error: 'x', code: 'UNDO_NOT_POSSIBLE' } } });
    const view = await open(String(editId));
    expect(screen.getByRole('heading', { level: 1, name: `Hoàn tác lần #${editId}` })).toBeTruthy();
    const trail = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(trail).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Dashboard', '/'], ['Quy tắc', '/rules'], ['Lịch sử', `/rules/history?set=${editId}`],
    ]);
    expect(within(trail).getByText(`Hoàn tác lần #${editId}`)).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Quy tắc' })).toBeNull();
    expect(para('Lần #' + editId + ' do Vi làm lúc 2026-12-02 09:00. Nguồn: Sửa tay.')).toBeTruthy();
    expect(screen.getByText('Lý do khi đó: reason of Vi')).toBeTruthy();
    await vi.waitFor(() => expect(callsTo('POST', '/api/rules/drafts')).toHaveLength(1));
    expect(callsTo('POST', '/api/rules/drafts')[0]!.body).toEqual({ undoOf: editId });
    expect(await seriousViolations(view.container)).toEqual([]);
  });

  it('a set the app wrote: the reason in words and NO request; a set that was undone: who undid it', async () => {
    const { appId, importId, undoId, redoId } = writePeopleSets();
    const { calls } = mockFetch();
    const app = await open(String(appId));
    expect(screen.getByRole('heading', { level: 2, name: `Lần #${appId} không hoàn tác được` })).toBeTruthy();
    expect(screen.getByText(/do app tự ghi .* nên không hoàn tác được\./)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Về Lịch sử' }).getAttribute('href')).toBe(`/rules/history?set=${appId}`);
    app.unmount();
    const undone = await open(String(undoId));
    expect(screen.getByRole('heading', { level: 2, name: `Lần #${undoId} đã được hoàn tác` })).toBeTruthy();
    expect(screen.getByText(`Đã hoàn tác bởi lần #${redoId}.`)).toBeTruthy();
    expect(para(`Lần #${undoId} đã hoàn tác lần #${importId}. Hoàn tác lần #${undoId} đưa lại thay đổi của lần #${importId}.`)).toBeTruthy();
    expect(await seriousViolations(undone.container)).toEqual([]);
    expect(calls).toHaveLength(0);
  });

  it('an undo of an undo says what undoing it does', async () => {
    const { undoId, redoId } = writePeopleSets();
    mockFetch({ 'POST /api/rules/drafts': { status: 409, body: { error: 'x', code: 'UNDO_NOT_POSSIBLE' } } });
    await open(String(redoId));
    expect(screen.getByText(`Lần #${redoId} đã hoàn tác lần #${undoId}. Hoàn tác lần #${redoId} đưa lại thay đổi của lần #${undoId}.`)).toBeTruthy();
  });
});
