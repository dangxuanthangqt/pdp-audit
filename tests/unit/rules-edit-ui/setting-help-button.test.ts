// @vitest-environment jsdom
// The ⓘ of a main field (plan 261202-2229 phase 06), as a person uses it: it is a button named after the field, a click or
// Enter opens what the field is for with an example and what a wrong value does, Esc closes it and puts focus back on the
// button, and a field without help has no button. The summary line sits under the box (not behind the ⓘ) when the field has no hint.
import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FieldShell } from '@/components/features/rules-edit/fields/field-shell';
import { renderUi, seriousViolations } from '../ui/helpers';
import vi_ from '@/messages/vi/index.ts';

vi.mock('next/navigation', async (orig) => (await import('../pages/navigation-mock')).navigationMock(await orig<object>()));

const help = (vi_ as unknown as { guideRuleFile: { fieldHelp: Record<string, Record<string, string>> } }).guideRuleFile.fieldHelp;
const field = (template: string, label: string, hint?: string) =>
  renderUi(h(FieldShell, { template, label, hint, children: (c) => h('input', { ...c }) }));
const button = (label: string) => screen.getByRole('button', { name: `Giải thích: ${label}` });

describe('SettingHelp in a field', () => {
  it('a main field has a button named after it, closed at first, with the one-line summary as its description', () => {
    field('old_sku_max', 'Mốc SKU cũ');
    const b = button('Mốc SKU cũ');
    expect(b.getAttribute('aria-expanded')).toBe('false');
    expect(document.getElementById(b.getAttribute('aria-describedby')!)?.textContent).toBe(help.oldSkuMax!.short);
  });

  it('Enter opens the three parts and a link to the full guide; Esc closes and returns focus to the button', async () => {
    const user = userEvent.setup();
    field('old_sku_max', 'Mốc SKU cũ');
    const b = button('Mốc SKU cũ');
    b.focus();
    await user.keyboard('{Enter}');
    expect(b.getAttribute('aria-expanded')).toBe('true');
    expect(await screen.findByText(help.oldSkuMax!.what!)).toBeTruthy();
    expect(screen.getByText(help.oldSkuMax!.example!)).toBeTruthy();
    expect(screen.getByText(help.oldSkuMax!.ifWrong!)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Xem hướng dẫn đầy đủ' }).getAttribute('href')).toBe('/guide/rule-file');
    expect(await seriousViolations(document.body)).toEqual([]); // axe, popover open
    await user.keyboard('{Escape}');
    expect(b.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(b);
    expect(screen.queryByText(help.oldSkuMax!.what!)).toBeNull();
  });

  it('a click opens it too', async () => {
    const user = userEvent.setup();
    field('description.cover_inside', 'Dòng Cover / Inside');
    await user.click(button('Dòng Cover / Inside'));
    expect(await screen.findByText(help.coverInside!.what!)).toBeTruthy();
  });

  it('the summary shows under the box when the field has no hint of its own', () => {
    field('old_sku_max', 'Mốc SKU cũ');
    expect(screen.getAllByText(help.oldSkuMax!.short!).filter((e) => !e.className.includes('sr-only'))).toHaveLength(1);
  });

  it('the field own hint is kept and not replaced by the summary', () => {
    field('old_sku_max', 'Mốc SKU cũ', 'Gợi ý riêng');
    expect(screen.getByText('Gợi ý riêng')).toBeTruthy();
    expect(screen.queryAllByText(help.oldSkuMax!.short!).filter((e) => !e.className.includes('sr-only'))).toHaveLength(0);
  });

  it('a group is named by its words only, not by the ⓘ button inside its legend', () => {
    renderUi(h(FieldShell, { template: 'price.prices.non_license', label: 'Giá bản thường', group: true, children: (c) => h('input', { ...c }) }));
    expect(screen.getByRole('group', { name: 'Giá bản thường' })).toBeTruthy(); // exact string: "…Giải thích: …" would not match
    expect(button('Giá bản thường')).toBeTruthy();
  });

  it('the control is described by the hint first and then the error, both by id', () => {
    renderUi(h(FieldShell, { template: 'old_sku_max', label: 'Mốc SKU cũ', localError: 'Số không hợp lệ', children: (c) => h('input', { ...c }) }));
    const ids = screen.getByRole('textbox').getAttribute('aria-describedby')!.split(' ');
    expect(ids.map((id) => document.getElementById(id)?.textContent)).toEqual([help.oldSkuMax!.short, 'Số không hợp lệ']);
  });

  it('the name patterns open with the table of the three symbols (a matching and a non-matching title each); other fields do not', async () => {
    const user = userEvent.setup();
    field('name.patterns', 'Các mẫu tên');
    await user.click(button('Các mẫu tên'));
    expect(await screen.findByText('Ba ký hiệu trong mẫu')).toBeTruthy();
    expect(screen.getAllByText(/Holiday Advent Calendar/)).toHaveLength(1);
    expect(screen.getAllByText(/Advent Calendar Holiday/).length).toBeGreaterThan(0);
    expect(screen.getByText('{name} Advent Calendar')).toBeTruthy();
    expect(screen.getAllByText(/^Khớp mẫu:/).length).toBe(3); // read by a screen reader, with the mark ✓ / ✗ hidden
    expect(screen.getAllByText(/^Không khớp mẫu:/).length).toBe(3);
    expect(await seriousViolations(document.body)).toEqual([]);
    cleanup();
    field('old_sku_max', 'Mốc SKU cũ');
    await user.click(button('Mốc SKU cũ'));
    await screen.findByText(help.oldSkuMax!.what!);
    expect(screen.queryByText('Ba ký hiệu trong mẫu')).toBeNull();
  });

  it('a field without help has no button and no extra hint', () => {
    field('occasions[].google', 'Tên trên lịch Google');
    expect(screen.queryByRole('button', { name: /Giải thích/ })).toBeNull();
  });
});
