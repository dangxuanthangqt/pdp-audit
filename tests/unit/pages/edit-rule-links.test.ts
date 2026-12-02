// @vitest-environment jsdom
// The "Sửa quy tắc này" chips of a result row, from links worked out on the real catalog and the real rules (the seed).
import { screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { CheckRuleCell } from '@/components/features/listing/check-row-cells';
import { RuleLinksProvider } from '@/components/features/rules-edit/rule-links/rule-links-context';
import { ruleLinkKey, ruleLinksForRows } from '@/lib/rules/locate/rule-links-for-rows';
import { readCatalogYaml } from '@/lib/rules/sources/yaml/read-catalog-yaml';
import type { ProductRow } from '@/lib/views/types';
import { realModel } from '../rules/rule-tables-test-db';
import { renderPageUi, setupVirtualViewport } from './render-helpers';

vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));
setupVirtualViewport();

const row = (item: string, status: ProductRow['status']): ProductRow => ({
  item, label: item, area: 'price', status, reason: '', site_value: '', rule_text: 'a rule', basis: [], detail: {}, checked_at: null,
  review_status: '', note: '', status_at_review: null, changed_since_review: false, rule_wrong: false, fixed_but_failing: false, review_updated_at: null,
});
const source = { catalog: readCatalogYaml().rules, productTypes: realModel().productTypes };
const links = (configuration: string, rows: ProductRow[]) => ruleLinksForRows(rows.map((r) => ({ configuration, item: r.item, status: r.status })), source);

function show(configuration: string, shown: ProductRow, all: ProductRow[] = [shown]) {
  renderPageUi(h(RuleLinksProvider, { value: links(configuration, all), children: h(CheckRuleCell, { handle: 'p', configuration, row: shown }) }));
}

describe('EditRuleChip in the rule cell', () => {
  it('a failing price of a fixed-price profile: its own price as the chip, the shared numbers under "Chỗ khác"', () => {
    show('Bookmark Card', row('price', 'FAIL'));
    const chip = screen.getByRole('link', { name: 'Sửa quy tắc này: Giá của Bookmark Card' });
    expect(chip.getAttribute('href')).toBe('/rules/product-types/bookmark-card/edit?field=price');
    expect(chip.textContent).toBe('Sửa quy tắc này');
    expect(screen.getByText('Chỗ khác (2)')).toBeTruthy();
    const others = screen.getByRole('list', { name: 'Các chỗ khác để sửa quy tắc này' });
    expect([...others.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Ngưỡng chung: SKU cũ', '/rules/shared/thresholds/edit?field=old_sku_max'],
      ['Từ khóa trong tên: trường hợp đặc biệt', '/rules/shared/title-keywords/edit?field=title_edge_cases'],
    ]);
  });

  it('the Vietnamese chip is not inside the English rule text (a screen reader must not read it with an English voice)', () => {
    show('Bookmark Card', row('price', 'FAIL'));
    expect(screen.getByText('a rule').closest('[lang="en"]')).toBeTruthy();
    for (const el of [screen.getByRole('link', { name: /^Sửa quy tắc này: / }), screen.getByText('Chỗ khác (2)')]) expect(el.closest('[lang="en"]')).toBeNull();
  });

  it('one place only: a direct chip and no "Chỗ khác"', () => {
    show('Bookmark Card', row('name_trademark', 'FAIL'));
    expect(screen.getByRole('link', { name: /^Sửa quy tắc này: / })).toBeTruthy();
    expect(screen.queryByText(/^Chỗ khác/)).toBeNull();
  });

  it('a configuration with no profile: "Thêm quy tắc cho loại này" to the add page with the configuration filled in', () => {
    show('Giant Card Extra', row('price', 'NO_REFERENCE'));
    expect(screen.getByRole('link', { name: 'Thêm quy tắc cho loại này' }).getAttribute('href')).toBe('/rules/product-types/new?configuration=Giant+Card+Extra');
  });

  it('a rule fixed in the app: a small note and no button', () => {
    show('Bookmark Card', row('name_pack_hyphen', 'FAIL'));
    expect(screen.getByText('Quy tắc này cố định trong app')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('a NO_REFERENCE row with no editable rule says nothing: the cause is missing data, not a rule fixed in the app', () => {
    show('Bookmark Card', row('name_pack_hyphen', 'NO_REFERENCE'));
    expect(screen.queryByText('Quy tắc này cố định trong app')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('each "Chỗ khác" chip carries its full name as a title (the chip truncates a long one)', () => {
    show('Bookmark Card', row('price', 'FAIL'));
    const others = screen.getByRole('list', { name: 'Các chỗ khác để sửa quy tắc này' });
    expect([...others.querySelectorAll('a')].map((a) => a.getAttribute('title'))).toEqual(['Ngưỡng chung: SKU cũ', 'Từ khóa trong tên: trường hợp đặc biệt']);
  });

  it('a PASS row has nothing even when another product of the page fails the same check', () => {
    show('Bookmark Card', row('price', 'PASS'), [row('price', 'PASS'), row('price', 'FAIL')]);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByText('Quy tắc này cố định trong app')).toBeNull();
  });

  it('a page that gives no links (the season page) shows nothing', () => {
    renderPageUi(h(CheckRuleCell, { handle: 'p', configuration: 'Bookmark Card', row: row('price', 'FAIL') }));
    expect(screen.queryByRole('link')).toBeNull();
    expect(links('Bookmark Card', [row('price', 'FAIL')])[ruleLinkKey('Bookmark Card', 'price')]).toHaveLength(3);
  });
});
