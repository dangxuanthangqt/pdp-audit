// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FilterBar } from '@/components/data-table/filter-bar';
import { STATUSES } from '@/lib/checks/model';
import { STATUS_META } from '@/lib/ui/status-meta';
import type { FilterField } from '@/lib/ui/url-filters';
import { renderUi, seriousViolations } from './helpers';

// In-memory stand-in for the Next.js router: replace() updates the URL and re-renders subscribers.
const nav = vi.hoisted(() => {
  let url = '/';
  const listeners = new Set<() => void>();
  return {
    get: () => url,
    set: (next: string) => {
      url = next;
      listeners.forEach((l) => l());
    },
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
  };
});
vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react');
  const parse = (u: string) => new URL(u, 'http://local');
  return {
    usePathname: () => parse(useSyncExternalStore(nav.subscribe, nav.get)).pathname,
    useSearchParams: () => new URLSearchParams(parse(useSyncExternalStore(nav.subscribe, nav.get)).search),
    useRouter: () => ({ replace: (href: string) => nav.set(href), push: (href: string) => nav.set(href) }),
  };
});

const fields: FilterField[] = [
  { key: 'q', label: 'Tìm kiếm', type: 'search', placeholder: 'SKU, handle hoặc tên' },
  { key: 'status', label: 'Trạng thái', type: 'select', options: STATUSES.map((s) => ({ value: s, label: STATUS_META[s].label })) },
];
const current = () => new URL(nav.get(), 'http://local');

describe('FilterBar <-> URL', () => {
  beforeEach(() => nav.set('/collections'));

  it('reads initial values from the URL and ignores values a select does not offer', () => {
    nav.set('/collections?q=wreath&status=FAIL');
    renderUi(h(FilterBar, { fields }));
    expect((screen.getByLabelText('Tìm kiếm') as HTMLInputElement).value).toBe('wreath');
    expect((screen.getByLabelText('Trạng thái') as HTMLSelectElement).value).toBe('FAIL');
  });

  it('drops an invalid select value from the controls', () => {
    nav.set('/collections?status=BOGUS');
    renderUi(h(FilterBar, { fields }));
    expect((screen.getByLabelText('Trạng thái') as HTMLSelectElement).value).toBe('');
  });

  it('writes a select change to the URL, keeps foreign params, and resets page', async () => {
    nav.set('/collections?sort=name&page=3');
    renderUi(h(FilterBar, { fields }));
    await userEvent.selectOptions(screen.getByLabelText('Trạng thái'), 'PASS');
    expect(current().pathname).toBe('/collections');
    expect(current().searchParams.get('status')).toBe('PASS');
    expect(current().searchParams.get('sort')).toBe('name');
    expect(current().searchParams.has('page')).toBe(false);
  });

  it('debounces typing in the search box before updating the URL', async () => {
    renderUi(h(FilterBar, { fields, searchDebounceMs: 30 }));
    await userEvent.type(screen.getByLabelText('Tìm kiếm'), 'gift');
    expect(current().searchParams.has('q')).toBe(false);
    await waitFor(() => expect(current().searchParams.get('q')).toBe('gift'));
  });

  it('follows the URL when it changes elsewhere (Back button)', async () => {
    renderUi(h(FilterBar, { fields }));
    nav.set('/collections?status=MANUAL');
    await waitFor(() => expect((screen.getByLabelText('Trạng thái') as HTMLSelectElement).value).toBe('MANUAL'));
  });

  it('shows a clear button only when a filter is active, and clears only its own keys', async () => {
    nav.set('/collections?sort=name');
    renderUi(h(FilterBar, { fields }));
    expect(screen.queryByRole('button', { name: 'Xóa bộ lọc' })).toBeNull();
    await userEvent.selectOptions(screen.getByLabelText('Trạng thái'), 'FAIL');
    await userEvent.click(await screen.findByRole('button', { name: 'Xóa bộ lọc' }));
    expect(current().searchParams.has('status')).toBe(false);
    expect(current().searchParams.get('sort')).toBe('name');
  });

  it('has no serious or critical axe violations', async () => {
    const { container } = renderUi(h(FilterBar, { fields }));
    expect(await seriousViolations(container)).toEqual([]);
  });
});
