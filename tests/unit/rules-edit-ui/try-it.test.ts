// @vitest-environment jsdom
// "Try it" on the three groups no check reads (plan 261202-2229 phase 04), as a person sees it with fetch stubbed to the route's
// answer shape: what the button sends, the answer under it, "only tried, not saved", the answer turning old when the form moves
// on, a lost connection, and no serious axe violation; plus the pure body builders and no forbidden word in the texts.
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChildrenTryResult, childrenTryBody } from '@/components/features/rules-edit/try-it/children-try-result';
import { OdooTryResult, odooTryBody } from '@/components/features/rules-edit/try-it/odoo-try-result';
import { SeasonTryResult, seasonTryBody } from '@/components/features/rules-edit/try-it/season-try-result';
import { emptyChild, emptyParent, type ParentRow } from '@/components/features/rules-edit/shared-units/collection-children-model';
import { emptyOdooColumn } from '@/components/features/rules-edit/shared-units/odoo-columns-model';
import { emptyOccasion, type OccasionRow } from '@/components/features/rules-edit/shared-units/seasons-model';
import en from '@/messages/en/index.ts';
import vi_ from '@/messages/vi/index.ts';
import { ToastProvider } from '@/components/ui/toast';
import { renderUi, seriousViolations } from '../ui/helpers';

const words = (...w: string[]) => ({ base: 'value' as const, rows: w.map((text, i) => ({ rid: `w${i}`, text })) });
const occasion = (rid: string, name: string, keywords: string[], exclude: string[] = []): OccasionRow =>
  ({ ...emptyOccasion(rid), occasion: name, keywords: words(...keywords), excludeKeywords: words(...exclude) });
const parent = (name: string, ...handles: string[]): ParentRow => ({ ...emptyParent(`p-${name}`), parent: name, children: handles.map((handle, i) => ({ ...emptyChild(`c${i}`), handle })) });

const serve = (answer: unknown) => {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(answer), { status: 200, headers: { 'content-type': 'application/json' } }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};
const sentBody = (f: ReturnType<typeof serve>) => JSON.parse((f.mock.calls[0] as unknown as [string, { body: string }])[1].body) as unknown;
afterEach(() => vi.unstubAllGlobals());

describe('the bodies the buttons send', () => {
  it('seasons: trimmed words without the empty ones; the other NAMED occasions only, never the one being tried', () => {
    const all = [occasion('a', 'Valentine', [' love ', '', 'heart'], ['card']), occasion('b', ' Mother ', ['mom']), occasion('c', '', ['x'])];
    expect(seasonTryBody(all[0]!, all)).toEqual({
      occasion: { keywords: ['love', 'heart'], exclude_keywords: ['card'] },
      others: [{ name: 'Mother', keywords: ['mom'], exclude_keywords: [] }],
    });
  });
  it('children: a parent without a name is left out, empty boxes are not looked up', () => {
    expect(childrenTryBody([parent('Cards', 'tree', ' ', 'owl '), parent(' ', 'x')])).toEqual({ parents: [{ parent: 'Cards', children: ['tree', 'owl'] }] });
  });
  it('odoo: the field and the trimmed header of each column', () => {
    expect(odooTryBody([{ ...emptyOdooColumn('r', 'sku'), header: ' Internal Reference ' }])).toEqual({ columns: [{ field: 'sku', header: 'Internal Reference' }] });
  });
});

describe('SeasonTryResult', () => {
  const answer = { matched: [{ handle: 'valentines-day', title: 'Valentine’s Day' }, { handle: 'mom', title: 'Mom' }], total: 2, alsoClaimedBy: { mom: ['Mother'] }, collectionsRefreshedAt: '2026-12-02T10:00:00.000Z' };

  it('sends the typed keywords on a click, lists the collections with the other occasions that claim them, says nothing was saved', async () => {
    const f = serve(answer);
    const all = [occasion('a', 'Valentine', ['love']), occasion('b', 'Mother', ['mom'])];
    const { container } = renderUi(h(SeasonTryResult, { row: all[0]!, all }));
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.getByText('Chỉ thử, chưa lưu.')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Thử dịp này' }));
    expect(await screen.findByText('Dịp này gán 2 collection:')).toBeTruthy();
    expect(f).toHaveBeenCalledTimes(1);
    expect(sentBody(f)).toEqual({ occasion: { keywords: ['love'], exclude_keywords: [] }, others: [{ name: 'Mother', keywords: ['mom'], exclude_keywords: [] }] });
    expect(screen.getByText(/cũng thuộc: Mother/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeTruthy();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('the answer turns old as soon as a keyword is typed, and a new click asks again', async () => {
    const f = serve(answer);
    const a = occasion('a', 'Valentine', ['love']);
    const { rerender } = renderUi(h(SeasonTryResult, { row: a, all: [a] }));
    await userEvent.click(screen.getByRole('button', { name: 'Thử dịp này' }));
    await screen.findByText('Dịp này gán 2 collection:');
    expect(screen.queryByText(/Bạn đã sửa form sau lần thử này/)).toBeNull();
    const typed = occasion('a', 'Valentine', ['love', 'heart']);
    // renderUi wraps in a ToastProvider: the same wrapper keeps the component (and its answer) mounted.
    rerender(h(ToastProvider, null, h(SeasonTryResult, { row: typed, all: [typed] })));
    expect(screen.getByText(/Bạn đã sửa form sau lần thử này/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    await vi.waitFor(() => expect(screen.queryByText(/Bạn đã sửa form sau lần thử này/)).toBeNull());
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('no collection claimed: says the keywords match none; a broad keyword and a capped list are named', async () => {
    serve({ matched: [], total: 0, alsoClaimedBy: {}, collectionsRefreshedAt: null });
    const a = occasion('a', 'Odd', ['zzz']);
    const { unmount } = renderUi(h(SeasonTryResult, { row: a, all: [a] }));
    await userEvent.click(screen.getByRole('button', { name: 'Thử dịp này' }));
    expect(await screen.findByText(/Từ khoá chưa khớp tên collection nào/)).toBeTruthy();
    expect(screen.getByText('Chưa làm mới sản phẩm trên site lần nào, nên chưa có collection nào để đối chiếu.')).toBeTruthy();
    unmount();
    serve({ matched: [{ handle: 'a', title: 'A' }], total: 120, alsoClaimedBy: {}, collectionsRefreshedAt: null });
    renderUi(h(SeasonTryResult, { row: a, all: [a] }));
    await userEvent.click(screen.getByRole('button', { name: 'Thử dịp này' }));
    expect(await screen.findByText('Chỉ hiện 1 đầu trong 120 collection.')).toBeTruthy();
    expect(screen.getByText(/Từ khoá rộng gán rất nhiều collection/)).toBeTruthy();
  });

  it('a lost connection says it could not try, with the button still there', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed'); }));
    const a = occasion('a', 'Valentine', ['love']);
    renderUi(h(SeasonTryResult, { row: a, all: [a] }));
    await userEvent.click(screen.getByRole('button', { name: 'Thử dịp này' }));
    expect(await screen.findByText('Không thử được lúc này. Bấm Thử lại.')).toBeTruthy();
  });
});

describe('ChildrenTryResult', () => {
  it('names the handles that are no real collection, under their parent, and the parents that are none', async () => {
    serve({ unknownHandles: [{ parent: 'cards', handle: 'treee' }], unknownParents: ['crads'], checked: 3, ok: false, collectionsRefreshedAt: '2026-12-02T10:00:00.000Z' });
    renderUi(h(ChildrenTryResult, { parents: [parent('cards', 'tree', 'treee', 'owl')] }));
    await userEvent.click(screen.getByRole('button', { name: 'Thử các bubble' }));
    expect(await screen.findByText('treee (trong cards)')).toBeTruthy();
    expect(screen.getByText('crads')).toBeTruthy();
    expect(screen.getByText('Có handle không khớp collection nào đã đọc:')).toBeTruthy();
  });
  it('all real: says how many were looked up', async () => {
    serve({ unknownHandles: [], unknownParents: [], checked: 3, ok: true, collectionsRefreshedAt: null });
    renderUi(h(ChildrenTryResult, { parents: [parent('cards', 'a', 'b', 'c')] }));
    await userEvent.click(screen.getByRole('button', { name: 'Thử các bubble' }));
    expect(await screen.findByText('Cả 3 handle đều là collection có thật.')).toBeTruthy();
  });
});

describe('OdooTryResult', () => {
  const columns = [{ ...emptyOdooColumn('r1', 'sku'), header: 'Internal Reference' }];
  it('no file loaded yet', async () => {
    serve({ file: null, readable: false, missingRequired: [], notFoundHeaders: [], ok: false });
    renderUi(h(OdooTryResult, { columns }));
    await userEvent.click(screen.getByRole('button', { name: 'Thử các cột' }));
    expect(await screen.findByText('Chưa có tệp Odoo nào được nạp.')).toBeTruthy();
  });
  it('a header the file does not have and a required field with no column are each named', async () => {
    serve({ file: { name: 'odoo.xlsx', modifiedAt: '2026-12-01T08:00:00.000Z' }, readable: true, missingRequired: ['record_id'], notFoundHeaders: [{ field: 'sku', header: 'Internal Reference' }], ok: false });
    const { container } = renderUi(h(OdooTryResult, { columns }));
    await userEvent.click(screen.getByRole('button', { name: 'Thử các cột' }));
    expect(await screen.findByText('sku: tệp không có cột tên "Internal Reference".')).toBeTruthy();
    expect(screen.getByText('Thiếu cột bắt buộc: record_id.')).toBeTruthy();
    expect(screen.getByText(/odoo\.xlsx/)).toBeTruthy();
    expect(await seriousViolations(container)).toEqual([]);
  });
  it('everything found', async () => {
    serve({ file: { name: 'odoo.xlsx', modifiedAt: '2026-12-01T08:00:00.000Z' }, readable: true, missingRequired: [], notFoundHeaders: [], ok: true });
    renderUi(h(OdooTryResult, { columns }));
    await userEvent.click(screen.getByRole('button', { name: 'Thử các cột' }));
    expect(await screen.findByText('Đọc được tệp, mọi cột đều có trong dòng tiêu đề.')).toBeTruthy();
  });
});

describe('texts', () => {
  type Tree = { [key: string]: string | Tree };
  const leaves = (t: Tree): string[] => Object.values(t).flatMap((v) => (typeof v === 'string' ? [v] : leaves(v)));
  it('both languages have the same keys and never name the old tool, "1:1", a .bat file or its window', () => {
    const keys = (t: Tree, p = ''): string[] => Object.entries(t).flatMap(([k, v]) => (typeof v === 'string' ? [p + k] : keys(v, `${p}${k}.`)));
    expect(keys(en.rulesTry as Tree)).toEqual(keys(vi_.rulesTry as Tree));
    for (const catalog of [vi_, en]) expect(leaves(catalog.rulesTry as Tree).filter((s) => /python|1:1|\.bat\b|cửa sổ đen|black window/i.test(s))).toEqual([]);
  });
});
