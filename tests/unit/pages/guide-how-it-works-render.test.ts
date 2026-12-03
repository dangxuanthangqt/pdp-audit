// @vitest-environment jsdom
// /how-it-works rendered for real (Vietnamese, the test default): eight parts in order with a contents list that jumps
// to each, the six statuses in the app's own severity order, the nine name rows with their stored keys, real named tables,
// and the link from /guide that leads here. The English run is guide-how-it-works-render-en.test.ts.
import { cleanup, render, screen, within } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import HowItWorksGuidePage from '@/app/(pages)/how-it-works/page';
import { GuideWorkflowSteps } from '@/components/features/guide/guide-workflow-steps';
import { HOW_IT_WORKS_GUIDE_PARTS } from '@/components/features/guide-how-it-works/how-it-works-guide-body';
import { NAME_ROWS } from '@/components/features/guide-how-it-works/how-it-works-name-section';
import { STATUSES } from '@/lib/checks/model';
import { seriousViolations } from './render-helpers';
import { resolveAsyncComponents } from './resolve-server-components';

afterEach(cleanup);

const renderPage = async () => render(h('div', null, await resolveAsyncComponents(await HowItWorksGuidePage())));

describe('/how-it-works', () => {
  it('has one h1, the trail back to the dashboard, and the eight parts in order, each reachable from the contents list', async () => {
    const view = await renderPage();
    expect(screen.getAllByRole('heading', { level: 1 }).map((e) => e.textContent)).toEqual(['Cách app so sánh và đánh giá']);
    const trail = within(screen.getByRole('navigation', { name: 'Breadcrumb' }));
    expect(trail.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/']);
    expect(screen.getAllByRole('heading', { level: 2 }).map((e) => e.textContent)).toEqual([
      'Ba nguồn dữ liệu', 'Một lần kiểm tra chạy thế nào', 'Ba câu hỏi đầu tiên', 'So giá', 'So tên', 'Mô tả và ảnh', 'Đọc kết quả', 'Review và Done',
    ]);
    for (const part of HOW_IT_WORKS_GUIDE_PARTS) {
      expect(document.querySelectorAll(`a[href="#${part}"]`).length, part).toBe(2); // chips under xl and the rail from xl
      expect(document.getElementById(part), part).not.toBeNull();
    }
    expect(await seriousViolations(view.container)).toEqual([]);
  }, 60_000);

  it('lists the six statuses in the severity order the app uses for a product, each with its badge', async () => {
    await renderPage();
    const list = screen.getByRole('list', { name: 'Sáu trạng thái, nặng nhất trước' });
    expect([...list.querySelectorAll('[data-status]')].map((e) => e.getAttribute('data-status'))).toEqual([...STATUSES]);
  }, 60_000);

  it('has four named tables with headed rows; the name table carries N1–N9 with the row keys the app shows', async () => {
    await renderPage();
    const tables = screen.getAllByRole('table');
    expect(tables.map((t) => t.querySelector('caption')?.textContent)).toEqual([
      'Ba câu hỏi trước khi so sánh', 'Kết quả khi so giá bán trên web với giá chuẩn', 'Bốn mục đối chiếu web với Odoo', 'Chín mục kiểm tra tên',
    ]);
    for (const table of tables) for (const row of table.querySelectorAll('tbody tr')) expect(row.querySelector('th[scope="row"]')).not.toBeNull();
    const nameRows = [...tables[3]!.querySelectorAll('tbody th[scope="row"]')].map((th) => th.textContent);
    expect(nameRows).toEqual(NAME_ROWS.map(({ code, key }) => `${code} · ${key}`));
    expect([...tables[2]!.querySelectorAll('tbody th[scope="row"]')].map((th) => th.textContent)).toEqual(['price_signals', 'odoo_msrp', 'odoo_retail', 'odoo_compare_at']);
  }, 60_000);

  it('draws five named diagrams; each is one SVG with a claim, and the drawn text keeps the order the checks run', async () => {
    await renderPage();
    const figures = screen.getAllByRole('figure');
    expect(figures.map((f) => f.querySelector('figcaption')?.textContent)).toEqual([
      'Từ dữ liệu đến kết quả của một sản phẩm', 'Ba câu hỏi, theo thứ tự', 'Các bước so giá',
      'Trạng thái sản phẩm là trạng thái nặng nhất của các mục', 'Vòng đời một sản phẩm',
    ]);
    for (const figure of figures) {
      const drawing = within(figure).getByRole('img');
      expect(drawing.tagName.toLowerCase()).toBe('svg');
      expect(drawing.getAttribute('aria-label')?.length ?? 0).toBeGreaterThan(40);
    }
    const drawn = (figure: HTMLElement) => [...figure.querySelectorAll('svg text')].map((t) => t.textContent ?? '');
    const inOrder = (texts: string[], wanted: string[]) => wanted.map((w) => texts.indexOf(w));
    const ascending = (xs: number[]) => xs.every((x, i) => x >= 0 && (i === 0 || x > xs[i - 1]!));
    expect(ascending(inOrder(drawn(figures[1]!), ['Loại sản phẩm nằm trong', 'Trang sản phẩm có', 'SKU không có trong', 'Không câu nào trúng']))).toBe(true);
    expect(ascending(inOrder(drawn(figures[2]!), ['Sản phẩm có hơn', 'Không đọc được giá', 'Loại chưa có hồ sơ, hoặc', 'So giá bán trên web', 'Bằng giá chuẩn', 'Cao hơn giá chuẩn']))).toBe(true);
    expect(drawn(figures[3]!).filter((t) => ['Lỗi', 'Kiểm thủ công', 'Thiếu tham chiếu', 'Chờ xử lý', 'Đạt', 'Bỏ qua'].includes(t)).slice(-6)).toEqual(
      ['Lỗi', 'Kiểm thủ công', 'Thiếu tham chiếu', 'Chờ xử lý', 'Đạt', 'Bỏ qua'], // the severity order at the bottom is STATUSES
    );
    expect(drawn(figures[4]!)).toEqual(expect.arrayContaining(['Chưa kiểm tra', 'Đã kiểm tra', 'Đã review', 'Done', 'Nội dung đổi: mở lại, kiểm tra lại']));
  }, 60_000);

  it('is linked from /guide as a side flow named by its own title', async () => {
    render(h('div', null, await resolveAsyncComponents(await GuideWorkflowSteps())));
    expect(screen.getByRole('link', { name: 'Cách app so sánh và đánh giá' }).getAttribute('href')).toBe('/how-it-works');
    expect(screen.getByRole('link', { name: 'Cách viết tệp' }).getAttribute('href')).toBe('/guide/rule-file');
  }, 60_000);
});
