// @vitest-environment jsdom
// /guide/rule-file (rule import and editing phase 09) rendered for real: seven parts in order, one table per unit kind and
// per price method built from the file's JSON Schema, the 15 common mistakes with the sentence the app really shows for
// each, four plain download links, and nothing that needs a script (no button, no clipboard). The words of the page are
// in messages/{vi,en}/guide-rule-file.json: the English run is guide-rule-file-render-en.test.ts.
import { cleanup, render, screen, within } from '@testing-library/react';
import { getTranslations } from 'next-intl/server';
import { createElement as h } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import RuleFileGuidePage from '@/app/(pages)/guide/rule-file/page';
import { fieldRows } from '@/components/features/guide-rule-file/field-rows';
import { MISTAKE_GROUPS } from '@/components/features/guide-rule-file/mistake-groups';
import { RULE_FILE_GUIDE_PARTS } from '@/components/features/guide-rule-file/rule-file-guide-body';
import { readExpectedMistakes, VALID_EXAMPLES } from '@/components/features/guide-rule-file/rule-examples';
import { RULE_UNIT_KINDS } from '@/lib/rules/schema-upgrades/rule-schema-versions';
import { COVER_INSIDE, PRODUCT_TYPE_GROUPS } from '@/lib/rules/standard/schemas-product-type';
import { PRICE_METHODS } from '@/lib/rules/standard/schemas-product-type-price';
import { seriousViolations } from './render-helpers';
import { resolveAsyncComponents } from './resolve-server-components';

const FORBIDDEN = /python|1:1|\.bat\b|cửa sổ đen|\bnpm\b|localhost/i;
afterEach(cleanup);

async function renderPage() {
  const view = render(h('div', null, await resolveAsyncComponents(await RuleFileGuidePage())));
  return view;
}
const tables = () => screen.getAllByRole('table');

describe('/guide/rule-file', () => {
  it('has one h1, the trail back to the guide, and the seven parts in order with a contents list that jumps to each', async () => {
    await renderPage();
    expect(screen.getAllByRole('heading', { level: 1 }).map((e) => e.textContent)).toEqual(['Viết tệp quy tắc']);
    const trail = within(screen.getByRole('navigation', { name: 'Breadcrumb' }));
    expect(trail.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/', '/guide']);
    const titles = ['Tệp trông thế nào', 'Hồ sơ sản phẩm', 'Cách tính giá', 'Cấu hình chung', 'Lỗi thường gặp', 'Tải tệp', 'Từ tệp đến quy tắc'];
    expect(RULE_FILE_GUIDE_PARTS).toHaveLength(7);
    expect(screen.getAllByRole('heading', { level: 2 }).map((e) => e.textContent)).toEqual(titles);
    for (const part of RULE_FILE_GUIDE_PARTS) {
      const links = document.querySelectorAll(`a[href="#${part}"]`);
      expect(links.length, part).toBe(2); // chips under xl and the rail from xl
      expect(document.getElementById(part), part).not.toBeNull();
    }
  }, 60_000);

  it('has one real table per profile, per price method and per shared group, each named, each row headed, with a word for "required"', async () => {
    await renderPage();
    expect(tables()).toHaveLength(1 + PRICE_METHODS.length + (RULE_UNIT_KINDS.length - 1));
    const expectedRows = [
      fieldRows('product-type'),
      ...PRICE_METHODS.map((m) => fieldRows('product-type', m)),
      ...RULE_UNIT_KINDS.filter((k) => k !== 'product-type').map((k) => fieldRows(k)),
    ];
    tables().forEach((table, i) => {
      expect(table.querySelector('caption')?.textContent, `table ${i}`).toBeTruthy();
      expect([...table.querySelectorAll('thead th')].map((th) => [th.getAttribute('scope'), th.textContent])).toEqual([['col', 'Trường'], ['col', 'Bắt buộc'], ['col', 'Nghĩa'], ['col', 'Giá trị cho phép']]);
      const rows = [...table.querySelectorAll('tbody tr')];
      expect(rows.map((r) => r.querySelector('th[scope="row"]')?.textContent), `table ${i}`).toEqual(expectedRows[i]!.map((r) => r.path));
      for (const row of rows) expect(row.querySelectorAll('td')[2]!.textContent!.length, 'allowed values').toBeGreaterThan(0);
    });
    const required = tables().flatMap((t) => [...t.querySelectorAll('tbody tr td:nth-child(2)')].map((td) => td.textContent ?? ''));
    expect(required.every((text) => /Bắt buộc|Tùy chọn/.test(text))).toBe(true);
  }, 60_000);

  it('lists the allowed values of the schema itself: the groups, the 8 price methods, the Cover/Inside choices, each with the Rules page name', async () => {
    await renderPage();
    const cell = (path: string) => screen.getAllByRole('rowheader').find((th) => th.textContent === path)!.closest('tr')!.querySelectorAll('td')[2]!.textContent!;
    for (const value of PRODUCT_TYPE_GROUPS) expect(cell('group')).toContain(value);
    for (const value of PRICE_METHODS) expect(cell('price.method')).toContain(value);
    for (const value of COVER_INSIDE) expect(cell('description.cover_inside')).toContain(value);
    expect(cell('group')).toContain('"card" (Thiệp');
    expect(cell('price.method')).toContain('"fixed" (Một giá)');
  }, 60_000);

  it('says "required when price is there" for price.method and tells license apart at prices and at packs', async () => {
    await renderPage();
    const required = (path: string, table = 0) => within(tables()[table]!).getAllByRole('rowheader').find((th) => th.textContent === path)!.closest('tr')!.querySelectorAll('td')[0]!.textContent;
    expect(required('price.method')).toBe('Bắt buộc khi có price');
    expect(required('configuration')).toBe('Bắt buộc');
    expect(required('price')).toBe('Tùy chọn');
    const fixed = 1 + PRICE_METHODS.indexOf('fixed');
    const pack = 1 + PRICE_METHODS.indexOf('pack');
    expect(required('price.prices.license', fixed)).toBe('Tùy chọn');
    expect(required('price.packs[].license', pack)).toBe('Bắt buộc khi có price.packs');
  }, 60_000);

  it('shows the 15 mistakes in 4 groups with the real sentence of each, its technical line, a fix, the file and a download link', async () => {
    await renderPage();
    const expected = readExpectedMistakes();
    expect(MISTAKE_GROUPS.flatMap((g) => g.names).sort()).toEqual(Object.keys(expected).sort());
    const app = (await getTranslations()) as unknown as (key: string, values?: Record<string, string>) => string;
    const items = document.querySelectorAll('#mistakes h4');
    expect(items).toHaveLength(15);
    for (const name of MISTAKE_GROUPS.flatMap((g) => g.names)) {
      const li = screen.getByRole('heading', { level: 4, name: (await getTranslations('guideRuleFile'))(`mistakes.item.${name}.name` as never) }).closest('li')!;
      for (const issue of expected[name]!) {
        expect(li.textContent, `${name} sentence`).toContain(app(issue.sentenceKey, issue.params as Record<string, string>));
        expect(li.textContent!.replace(/\s+/g, ' '), `${name} technical`).toContain(issue.technical.replace(/\s+/g, ' '));
      }
      const link = within(li).getByRole('link', { name: /^Tải tệp lỗi này/ });
      expect(link.getAttribute('href')).toBe(`/rule-examples/errors/${name}.json`);
      expect(link.hasAttribute('download')).toBe(true);
      expect(li.querySelector('details pre')?.textContent, name).toContain('"format"');
    }
    expect(screen.getAllByText(/App dùng một câu chung/).length).toBe(Object.values(expected).filter((issues) => issues.some((i) => i.sentenceKey === 'ruleIssues.RULE_FILE_INVALID')).length);
  }, 60_000);

  it('offers the two examples, the current rules and the schema as plain download links', async () => {
    await renderPage();
    const downloads = screen.getAllByRole('link').filter((a) => a.hasAttribute('download') && !a.getAttribute('href')!.includes('/errors/'));
    expect(downloads.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Tải mẫu tối thiểu', '/rule-examples/minimal.json'],
      ['Tải mẫu đủ mọi kiểu', '/rule-examples/every-kind.json'],
      ['Tải bộ quy tắc hiện tại', '/api/rules/export'],
      ['Tải lược đồ', '/api/rules/schema'],
    ]);
    expect(VALID_EXAMPLES).toHaveLength(2);
    expect(downloads[0]!.getAttribute('download')).toBe('pdp-audit-rules-example-minimal.json');
  }, 60_000);

  it('shows the minimal example as written, in a named region the keyboard reaches, and warns that an import adds real profiles', async () => {
    await renderPage();
    const region = screen.getByRole('region', { name: 'Tệp mẫu tối thiểu' });
    expect(region.getAttribute('tabindex')).toBe('0');
    expect(region.textContent).toContain('"product-types/example-card"');
    expect(screen.getByText(/Nhập tệp mẫu sẽ thêm các hồ sơ tên “Example …”/)).toBeTruthy();
    const scrolling = [...document.querySelectorAll('[role="region"][tabindex]')];
    expect(scrolling.length).toBeGreaterThan(17); // every table and the code blocks
    for (const r of scrolling) expect(r.getAttribute('aria-label'), 'every scroll region is named').toBeTruthy();
  }, 60_000);

  it('needs no script: no button anywhere, no clipboard', async () => {
    await renderPage();
    expect(screen.queryAllByRole('button')).toEqual([]);
    expect(document.body.innerHTML).not.toMatch(/clipboard/i);
  }, 60_000);

  it('names in bold are only names the app shows, never a field name (those are <code>)', async () => {
    await renderPage();
    const bold = [...new Set([...document.querySelectorAll('strong')].map((e) => e.textContent))].sort();
    expect(bold).toEqual(['Áp dụng thay đổi…', 'Bỏ tệp này', 'Hoàn tác lần này', 'Kiểm tra tệp', 'Nhập tệp quy tắc', 'Tải báo cáo lỗi', 'Tải bộ quy tắc hiện tại', 'Tải lược đồ', 'Tóm tắt'].sort());
  }, 60_000);

  it('has none of the words the app never says (the old tool, the port promise, a command, a host name)', async () => {
    await renderPage();
    expect(document.body.textContent).not.toMatch(FORBIDDEN);
  }, 60_000);

  it('has no serious or critical accessibility problem, also with every file folded open', async () => {
    const view = await renderPage();
    expect(await seriousViolations(view.container)).toEqual([]);
    for (const d of view.container.querySelectorAll('details')) d.setAttribute('open', '');
    expect(await seriousViolations(view.container)).toEqual([]);
  }, 90_000);
});
