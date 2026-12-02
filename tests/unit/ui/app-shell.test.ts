// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/shell/app-shell';
import { Banner } from '@/components/shell/banner';
import { PageHeader } from '@/components/shell/page-header';
import { NAV_ITEMS } from '@/lib/ui/nav-items';
import viMessages from '@/messages/vi/index.ts';
import { renderUi, seriousViolations } from './helpers';

const nav = vi.hoisted(() => ({ pathname: '/' }));
// useRouter: the job strip in the shell refreshes the page when a job ends.
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname, useRouter: () => ({ refresh: vi.fn() }) }));

const shell = (extra: { banners?: ReactNode } = {}) =>
  h(AppShell, { banners: extra.banners, children: h(PageHeader, { title: 'Collections', description: 'Danh sách collection' }) });

describe('AppShell', () => {
  beforeEach(() => {
    nav.pathname = '/';
  });

  it('puts a skip link first that targets the focusable main landmark', async () => {
    renderUi(shell());
    await userEvent.tab();
    const skip = screen.getByRole('link', { name: /Bỏ qua điều hướng/ });
    expect(document.activeElement).toBe(skip);
    expect(skip.getAttribute('href')).toBe('#main-content');
    const main = screen.getByRole('main');
    expect(main.id).toBe('main-content');
    expect(main.getAttribute('tabindex')).toBe('-1');
  });

  it('lists every top-level page once, with icon + label, in a labelled nav', () => {
    renderUi(shell());
    const links = within(screen.getByRole('navigation', { name: 'Điều hướng chính' })).getAllByRole('link');
    expect(links.map((a) => a.textContent)).toEqual(NAV_ITEMS.map((i) => viMessages.shell.sections[i.key]));
    for (const a of links) expect(a.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  });

  it.each([
    ['/', 'Dashboard'],
    ['/collections', 'Collections'],
    ['/collections/gift-sets', 'Collections'],
    ['/sources', 'Nguồn dữ liệu · Lần chạy'],
  ])('marks the current section with aria-current for %s', (pathname, label) => {
    nav.pathname = pathname;
    renderUi(shell());
    const current = screen.getAllByRole('link').filter((a) => a.getAttribute('aria-current') === 'page' && a.closest('#primary-nav'));
    expect(current.map((a) => a.textContent)).toEqual([label]);
  });

  it('renders a breadcrumb trail for child routes with the current page last', () => {
    nav.pathname = '/collections/gift-sets';
    renderUi(shell());
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(crumbs).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Dashboard', 'Collections', 'gift-sets']);
    expect(within(crumbs).getByText('gift-sets').getAttribute('aria-current')).toBe('page');
  });

  it('shows page-wide banners in an alert region with icon and text', () => {
    renderUi(shell({ banners: h(Banner, { variant: 'warning', title: 'lovepop.com đang chặn (429)' }, 'Chuyển sang chế độ offline.') }));
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('lovepop.com đang chặn (429)');
    expect(alert.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  });

  it('banner dismiss button has a 44 px hit area', async () => {
    renderUi(shell({ banners: h(Banner, { variant: 'info', title: 'Đã cũ', onDismiss: () => {} }) }));
    const btn = screen.getByRole('button', { name: 'Đóng thông báo' });
    expect(btn.className).toMatch(/\bsize-11\b/); // 2.75 rem = 44 px
  });

  it('collapses the menu on small screens and toggles it with aria-expanded', async () => {
    renderUi(shell());
    const toggle = screen.getByRole('button', { name: 'Mở menu' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    await userEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Đóng menu' }).getAttribute('aria-expanded')).toBe('true');
  });

  it('makes the page behind the open menu inert and hands focus back to the toggle on Escape', async () => {
    const { container } = renderUi(shell());
    const content = container.querySelector('main')!.closest('aside ~ div')!;
    await userEvent.click(screen.getByRole('button', { name: 'Mở menu' }));
    expect(content.hasAttribute('inert')).toBe(true);
    within(container.querySelector('#primary-nav') as HTMLElement).getAllByRole('link')[1]?.focus();
    await userEvent.keyboard('{Escape}');
    const toggle = screen.getByRole('button', { name: 'Mở menu' });
    expect(document.activeElement).toBe(toggle);
    expect(content.hasAttribute('inert')).toBe(false);
  });

  it('closes the menu when the route changes without a link click (back / forward)', async () => {
    const { rerender } = renderUi(shell());
    await userEvent.click(screen.getByRole('button', { name: 'Mở menu' }));
    nav.pathname = '/collections';
    rerender(shell());
    expect(screen.getByRole('button', { name: 'Mở menu' }).getAttribute('aria-expanded')).toBe('false');
  });

  it('has one h1 and no serious or critical axe violations', async () => {
    nav.pathname = '/collections';
    const { container } = renderUi(shell({ banners: h(Banner, { variant: 'error', title: 'Scan thất bại' }) }));
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(await seriousViolations(container)).toEqual([]);
  });
});
