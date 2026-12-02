// @vitest-environment jsdom
// /rules/history with real change sets of people (rule import and editing phase 08): the "edited by" filter next to the
// source filter (hand edits and imports first), the line that says how many sets match, the readable source column (file
// name and sha, the set an undo reverses, who undid this one) and the links that keep the filters.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RulesHistoryPage from '@/app/(pages)/rules/history/page';
import { historyFilterHref } from '@/components/features/rules-reports/rule-links';
import { closeDb } from '@/lib/db/client';
import { currentSearch } from './navigation-mock';
import { SHA, writePeopleSets } from './rules-history-fixtures';
import { renderPageUi, seriousViolations, setupVirtualViewport } from './render-helpers';

vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => h('img', { src, alt }) }));
vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));

setupVirtualViewport(1600);

const params = (p: Record<string, string> = {}) => ({ searchParams: Promise.resolve(p) });
const page = async (p: Record<string, string> = {}) => renderPageUi(h('div', null, await RulesHistoryPage(params(p))));

let dataDir = '';
const savedEnv = { ...process.env };
beforeEach(() => {
  currentSearch.value = '';
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-rules-history-page-'));
  process.env.PDP_DATA_DIR = dataDir;
});
afterEach(() => {
  closeDb();
  fs.rmSync(dataDir, { recursive: true, force: true });
  process.env = { ...savedEnv };
});

describe('/rules/history filters', () => {
  it('the filter bar has Unit, Source (hand edit, import, undo first) and Edited by (every actor once)', async () => {
    writePeopleSets();
    await page();
    const source = screen.getByLabelText('Nguồn') as HTMLSelectElement;
    expect([...source.options].map((o) => o.textContent)).toEqual(['Tất cả', 'Sửa tay', 'Nhập từ file', 'Hoàn tác', 'Dữ liệu gốc', 'Nâng cấp', 'Đồng bộ từ file gốc']);
    const actor = screen.getByLabelText('Người sửa') as HTMLSelectElement;
    const names = [...actor.options].map((o) => o.textContent);
    expect(names.slice(0, 3)).toEqual(['Tất cả', 'Linh', 'Vi']);
    expect(new Set(names).size).toBe(names.length);
  });

  it('a line that tells how many sets match, polite; it follows the actor filter', async () => {
    writePeopleSets();
    const all = await page();
    const line = screen.getByText(/^\d+ lần thay đổi\.$/); // no filter: it does not claim there is one
    expect(line.getAttribute('role')).toBe('status');
    all.unmount();
    const linh = await page({ actor: 'Linh' });
    expect(screen.getByText(/lần thay đổi khớp bộ lọc\.$/).textContent).toBe('2 lần thay đổi khớp bộ lọc.'); // a filter is on: it says so
    expect(linh.container.querySelectorAll('tbody tr')).toHaveLength(2);
  });

  it('an actor nobody has is dropped and said; a set that no longer matches the filters just closes', async () => {
    const { editId } = writePeopleSets();
    const bad = await page({ actor: 'Ghost' });
    expect(screen.getByText('Đã bỏ bộ lọc không hợp lệ')).toBeTruthy();
    bad.unmount();
    const closed = await page({ actor: 'Linh', set: String(editId) }); // Vi's set while filtering on Linh
    expect(screen.queryByText('Đã bỏ bộ lọc không hợp lệ')).toBeNull();
    expect(closed.container.textContent).not.toContain('Thay đổi trong lần này');
  });

  it('the links keep the actor filter', () => {
    expect(historyFilterHref({ actor: 'Linh', source: 'ui', set: 5 })).toBe('/rules/history?source=ui&actor=Linh&set=5');
    expect(historyFilterHref({ actor: 'Linh', page: 2 })).toBe('/rules/history?actor=Linh&page=2');
  });
});

describe('/rules/history source column', () => {
  it('says the file and its sha, the set an undo reverses and who undid a set, as links that open that set', async () => {
    const { importId, undoId, redoId } = writePeopleSets();
    const view = await page({ source: 'import' });
    const imp = view.container.textContent!;
    expect(imp).toContain('Tệp rules-72.json · sha abcdef012345');
    expect(imp).not.toContain(SHA);
    expect(screen.queryByRole('link', { name: /Đã hoàn tác bởi/ })).toBeNull(); // its undo was undone: the import is in effect again
    view.unmount();
    const undos = await page({ source: 'undo' });
    expect(screen.getByRole('link', { name: `Đưa lại như trước lần #${importId}` }).getAttribute('href')).toBe(`/rules/history?set=${importId}`);
    expect(screen.getByRole('link', { name: `Đã hoàn tác bởi lần #${redoId}` }).getAttribute('href')).toBe(`/rules/history?set=${redoId}`); // the first undo was itself undone
    expect(screen.getByRole('link', { name: `Đưa lại như trước lần #${undoId}` })).toBeTruthy();
    expect(await seriousViolations(undos.container)).toEqual([]);
  });
});

describe('/rules/history opened change set', () => {
  it('a set that can be undone: what the whole set changed and the link to the undo screen; filtered on a unit it says the undo is for all', async () => {
    const { importId } = writePeopleSets();
    const view = await page({ set: String(importId) });
    expect(screen.getByText(`Lần #${importId} đã đổi 1 đơn vị (1 mục).`)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Hoàn tác lần này' }).getAttribute('href')).toBe(`/rules/history/${importId}/undo`);
    expect(screen.queryByText(/kể cả khi bảng bên dưới/)).toBeNull();
    view.unmount();
    await page({ set: String(importId), unit: 'shared/thresholds' });
    expect(screen.getByText(/Hoàn tác đưa lại cả các đơn vị đó, kể cả khi bảng bên dưới đang chỉ hiện một đơn vị\./)).toBeTruthy();
  });

  it('a set the app wrote itself: the reason in words and no way to undo', async () => {
    const { appId } = writePeopleSets();
    await page({ set: String(appId) });
    expect(screen.getByText('Lần này do app tự ghi (dữ liệu gốc, đồng bộ hoặc nâng cấp) nên không hoàn tác được.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Hoàn tác lần này' })).toBeNull();
  });

  it('a set that was undone: who undid it with a way to open that set, and no button', async () => {
    const { undoId, redoId } = writePeopleSets();
    await page({ set: String(undoId) });
    expect(screen.getByText(`Đã hoàn tác bởi lần #${redoId}.`)).toBeTruthy();
    // The same link is also the "Mở" of that set's own row in the table below.
    const links = screen.getAllByRole('link', { name: `Mở lần thay đổi #${redoId}` });
    expect(links.map((a) => a.getAttribute('href'))).toEqual([`/rules/history?set=${redoId}`, `/rules/history?set=${redoId}`]);
    expect(screen.queryByRole('link', { name: 'Hoàn tác lần này' })).toBeNull();
  });
});
