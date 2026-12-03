// @vitest-environment jsdom
import { renderHook, screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { describe, expect, it } from 'vitest';
import { DataFreshness } from '@/components/status/data-freshness';
import { useRelativeAge } from '@/components/status/use-relative-age';
import { NAV_ITEMS, breadcrumbsForPath, isActivePath, type SectionKey } from '@/lib/ui/nav-items';
import viMessages from '@/messages/vi/index.ts';
import { renderUi, seriousViolations } from './helpers';

const sectionLabel = (key: SectionKey) => viMessages.shell.sections[key];

describe('navigation model', () => {
  it('covers the eleven top-level pages (nine from the blueprint, how-it-works and the guide), each with a unique route', () => {
    expect(NAV_ITEMS.map((i) => i.href)).toEqual(['/', '/collections', '/season', '/mismatches', '/sources', '/image-check', '/rules', '/reports', '/settings', '/how-it-works', '/guide']);
  });

  it('matches active paths by segment, not by prefix text', () => {
    expect(isActivePath('/collections/x', '/collections')).toBe(true);
    expect(isActivePath('/collections-old', '/collections')).toBe(false);
    expect(isActivePath('/collections', '/')).toBe(false);
  });

  it('builds breadcrumbs for list, detail and unknown routes (last crumb has no link)', () => {
    expect(breadcrumbsForPath('/', sectionLabel)).toEqual([{ label: 'Dashboard' }]);
    expect(breadcrumbsForPath('/collections/gift%20sets', sectionLabel)).toEqual([
      { label: 'Dashboard', href: '/' },
      { label: 'Collections', href: '/collections' },
      { label: 'gift sets' },
    ]);
    expect(breadcrumbsForPath('/products/VB12268', sectionLabel).map((c) => c.label)).toEqual(['Dashboard', 'Sản phẩm', 'VB12268']);
    expect(breadcrumbsForPath('/%E0%A4%A', sectionLabel).at(-1)).toEqual({ label: '%E0%A4%A' });
  });
});

describe('formatAge / DataFreshness', () => {
  const now = new Date('2026-11-30T12:00:00');

  it('formats minutes, hours and days in Vietnamese', () => {
    const formatAge = renderHook(() => useRelativeAge()).result.current;
    expect(formatAge(new Date('2026-11-30T11:59:40'), now)).toBe('vừa xong');
    expect(formatAge(new Date('2026-11-30T11:15:00'), now)).toBe('45 phút trước');
    expect(formatAge(new Date('2026-11-30T09:00:00'), now)).toBe('3 giờ trước');
    expect(formatAge(new Date('2026-11-27T12:00:00'), now)).toBe('3 ngày trước');
    expect(formatAge(new Date('2026-12-01T12:00:00'), now)).toBe('vừa xong');
  });

  it('flags stale data with words and an icon, not colour alone', async () => {
    const { container } = renderUi(h(DataFreshness, { label: 'Odoo export', timestamp: '2026-11-27T12:00:00', now }));
    expect(container.textContent).toBe('Odoo export: 3 ngày trước (đã cũ)');
    expect(container.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('requires `now` from the caller: a hidden new Date() differs between server and browser (hydration mismatch)', () => {
    // @ts-expect-error `now` is a required prop
    const element = h(DataFreshness, { label: 'Catalog', timestamp: null });
    expect(element.props).not.toHaveProperty('now');
  });

  it('offers the fix link only when the source is stale or missing', () => {
    const fix = { href: '/sources#odoo-upload', label: 'Tải file Odoo mới' };
    const link = () => screen.queryByRole('link', { name: fix.label });
    const { unmount } = renderUi(h(DataFreshness, { label: 'Odoo', timestamp: '2026-11-27T12:00:00', staleAfterHours: 24, now, fix }));
    expect(link()?.getAttribute('href')).toBe(fix.href);
    unmount();
    const missing = renderUi(h(DataFreshness, { label: 'Odoo', timestamp: null, now, fix }));
    expect(link()).not.toBeNull();
    missing.unmount();
    renderUi(h(DataFreshness, { label: 'Odoo', timestamp: '2026-11-30T10:00:00', now, fix }));
    expect(link()).toBeNull();
  });

  it('shows fresh data plainly', () => {
    const { container } = renderUi(h(DataFreshness, { label: 'Catalog', timestamp: '2026-11-30T10:00:00', now }));
    expect(container.textContent).toBe('Catalog: 2 giờ trước');
  });

  it('says so when the source was never loaded or the timestamp is unreadable', () => {
    renderUi(h('div', null, h(DataFreshness, { label: 'Catalog', timestamp: null, now }), h(DataFreshness, { label: 'Odoo', timestamp: 'garbage', now })));
    expect(screen.getByText('Catalog: chưa có dữ liệu')).toBeTruthy();
    expect(screen.getByText('Odoo: chưa có dữ liệu')).toBeTruthy();
  });
});
