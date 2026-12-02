// @vitest-environment jsdom
// The "Try on real products" block as a person sees it (fetch stubbed with the route's answer shape): the rows grouped by
// product, a changed row tinted with "Đổi", the quiet line of a product where nothing needs a look, the Done tag, the sentence for a
// type without products, the link to the product in a new tab, no serious axe violation; and no forbidden word in its texts.
import { screen, within } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LiveSamplePreview } from '@/components/features/rules-edit/preview/live-sample-preview';
import type { PreviewRowsAnswer } from '@/components/features/rules-edit/preview/preview-api-client';
import { previewProducts } from '@/components/features/rules-edit/preview/preview-rows-view';
import en from '@/messages/en/index.ts';
import vi_ from '@/messages/vi/index.ts';
import { renderUi, seriousViolations } from '../ui/helpers';

const pass = { status: 'PASS', reason: '' };
const row = (handle: string, item: string, before = pass, after = before) => ({ handle, title: `${handle} card`, item, before, after });
const ANSWER: PreviewRowsAnswer = {
  sampled: 2,
  total: 9,
  done: ['owl'],
  rows: [
    row('tree', 'price', pass, { status: 'MANUAL', reason: 'Below the rule price' }),
    row('tree', 'name_spelling', { status: 'FAIL', reason: 'Unknown word' }),
    row('tree', 'desc_present'),
    row('owl', 'price'),
    row('owl', 'desc_present', { status: 'SKIPPED', reason: 'Not audited' }),
  ],
};
const serve = (answer: unknown) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(answer), { status: 200, headers: { 'content-type': 'application/json' } })));
afterEach(() => vi.unstubAllGlobals());

describe('previewProducts', () => {
  it('groups by product in server order; a row is drawn when it changed or does not pass; the rest is counted as quiet', () => {
    const [tree, owl] = previewProducts(ANSWER);
    expect(tree!.rows.map((r) => [r.item, r.changed])).toEqual([['price', true], ['name_spelling', false]]);
    expect([tree!.quiet, tree!.changed, tree!.done]).toEqual([1, true, false]);
    expect([owl!.rows, owl!.quiet, owl!.changed, owl!.done]).toEqual([[], 2, false, true]);
  });
});

describe('LiveSamplePreview', () => {
  it('the table: the changed row tinted with "Đổi", the reasons in English, the quiet line, the product opened in a new tab', async () => {
    serve(ANSWER);
    const { container } = renderUi(h(LiveSamplePreview, { unit: 'product-types/lovepop-card', value: {}, baseVersion: 3 }));
    expect(await screen.findByText('Đã thử 2 trong 9 sản phẩm của loại này: 1 sản phẩm đổi kết quả.')).toBeTruthy();
    const table = screen.getByRole('table');
    const changed = within(table).getByText('Đổi').closest('tr')!;
    expect(changed.className).toContain('bg-primary-light');
    expect(within(changed).getByText('Below the rule price').getAttribute('lang')).toBe('en');
    expect(within(table).getAllByText('Đổi')).toHaveLength(1);
    expect(within(table).getByText('2 mục đạt hoặc bỏ qua, không đổi')).toBeTruthy();
    expect(within(table).getAllByText('Done, không tự đổi')).toHaveLength(1); // owl, signed off
    const link = within(table).getByRole('link', { name: /tree card/ });
    expect([link.getAttribute('href'), link.getAttribute('target')]).toEqual(['/products/tree', '_blank']);
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('a type with no product in the last check says so, without a table; no configuration yet asks for one', async () => {
    serve({ rows: [], sampled: 0, total: 0, done: [] });
    const { unmount } = renderUi(h(LiveSamplePreview, { unit: 'product-types/giant-card', value: {}, baseVersion: 3 }));
    expect(await screen.findByText('Chưa có sản phẩm nào của loại này trong lần kiểm gần nhất.')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    unmount();
    renderUi(h(LiveSamplePreview, { unit: null, value: {}, baseVersion: 3 }));
    expect(screen.getByText('Nhập tên cấu hình để thử trên sản phẩm thật.')).toBeTruthy();
  });

  it('its texts, in both languages, never name the old tool, "1:1", a .bat file or its window', () => {
    type Tree = { [key: string]: string | Tree };
    const leaves = (t: Tree): string[] => Object.values(t).flatMap((v) => (typeof v === 'string' ? [v] : leaves(v)));
    for (const catalog of [vi_, en]) expect(leaves(catalog.rulesPreview).filter((s) => /python|1:1|\.bat\b|cửa sổ đen|black window/i.test(s))).toEqual([]);
  });
});
