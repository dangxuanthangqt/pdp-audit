// @vitest-environment jsdom
// Components added in phase 08 pass B: DataTable full-width rows, FilterBar toggle, ReviewStatusSelect width,
// PageHeader breadcrumbs override, banners slot without a gap.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DataTable, createDataTableColumnHelper } from '@/components/data-table/data-table';
import { FilterBar } from '@/components/data-table/filter-bar';
import { AppShell } from '@/components/shell/app-shell';
import { PageHeader } from '@/components/shell/page-header';
import { ReviewStatusSelect } from '@/components/status/review-status-select';
import { detailCrumbs } from '@/lib/ui/nav-items';
import { parseFilters, type FilterField } from '@/lib/ui/url-filters';
import viMessages from '@/messages/vi/index.ts';
import { renderUi, seriousViolations } from './helpers';

const nav = vi.hoisted(() => {
  let url = '/';
  const listeners = new Set<() => void>();
  return {
    pathname: '/collections/x',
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
    usePathname: () => nav.pathname,
    useSearchParams: () => new URLSearchParams(parse(useSyncExternalStore(nav.subscribe, nav.get)).search),
    useRouter: () => ({ replace: (href: string) => nav.set(href), push: (href: string) => nav.set(href) }),
  };
});

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);
  nav.set('/collections/x');
});

describe('FilterBar toggle field', () => {
  const fields: FilterField[] = [
    { key: 'q', label: 'Tìm', type: 'search' },
    { key: 'issues', label: 'Chỉ sản phẩm có vấn đề', type: 'toggle' },
  ];

  it('is on only as "1", and ignores any other value in the URL', () => {
    expect(parseFilters(new URLSearchParams('issues=1'), fields)).toEqual({ issues: '1' });
    expect(parseFilters(new URLSearchParams('issues=yes'), fields)).toEqual({});
    expect(parseFilters(new URLSearchParams('issues=0'), fields)).toEqual({});
  });

  it('writes issues=1 when checked, removes it when unchecked, resets the page, keeps foreign keys', async () => {
    nav.set('/collections/x?page=3&keep=1');
    const view = renderUi(h(FilterBar, { fields }));
    const box = screen.getByRole('checkbox', { name: 'Chỉ sản phẩm có vấn đề' });
    expect(box).toHaveProperty('checked', false);
    await userEvent.click(box);
    await waitFor(() => expect(new URL(nav.get(), 'http://l').search).toBe('?keep=1&issues=1'));
    expect(screen.getByRole('checkbox', { name: 'Chỉ sản phẩm có vấn đề' })).toHaveProperty('checked', true);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Chỉ sản phẩm có vấn đề' }));
    await waitFor(() => expect(new URL(nav.get(), 'http://l').search).toBe('?keep=1'));
    expect(await seriousViolations(view.container)).toEqual([]);
  });

  it('"Xóa bộ lọc" clears a toggle that is on', async () => {
    nav.set('/collections/x?issues=1');
    renderUi(h(FilterBar, { fields }));
    await userEvent.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }));
    await waitFor(() => expect(new URL(nav.get(), 'http://l').search).toBe(''));
  });
});

describe('DataTable full-width rows and row classes', () => {
  type Row = { id: string; kind: 'head' | 'item'; text: string };
  const col = createDataTableColumnHelper<Row>();
  const columns = col.columns([col.accessor('text', { header: 'Nội dung' }), col.accessor('kind', { header: 'Loại' })]);
  const data: Row[] = [
    { id: 'h', kind: 'head', text: 'Nhóm A' },
    { id: 'i1', kind: 'item', text: 'dòng 1' },
  ];
  const table = (selection = false) =>
    h(DataTable<Row>, {
      data, columns, getRowId: (r: Row) => r.id, label: 'Bảng thử', enableSelection: selection,
      renderFullRow: (r: Row) => (r.kind === 'head' ? h('strong', null, `Tiêu đề ${r.text}`) : undefined),
      getRowClassName: (r: Row) => (r.kind === 'head' ? 'row-head' : undefined),
    });

  it('spans a full row across every column and leaves ordinary rows as cells', () => {
    renderUi(table());
    const head = screen.getByText('Tiêu đề Nhóm A').closest('tr')!;
    expect(head.querySelectorAll('td')).toHaveLength(1);
    expect(head.querySelector('td')!.getAttribute('colspan')).toBe('2');
    expect(head.className).toContain('row-head');
    const item = screen.getByText('dòng 1').closest('tr')!;
    expect(item.querySelectorAll('td')).toHaveLength(2);
    expect(item.className).not.toContain('row-head');
  });

  it('keeps the selection checkbox on a full-width row and spans the rest', async () => {
    renderUi(table(true));
    const head = screen.getByText('Tiêu đề Nhóm A').closest('tr')!;
    expect(head.querySelectorAll('td')).toHaveLength(2);
    expect(head.querySelectorAll('td')[1]!.getAttribute('colspan')).toBe('2');
    await userEvent.click(within(head).getByRole('checkbox'));
    expect(head.getAttribute('aria-selected')).toBe('true');
  });
});

describe('ReviewStatusSelect width', () => {
  it('is w-36 by default and takes the caller\'s classes', () => {
    const first = renderUi(h(ReviewStatusSelect, { value: null, onChange: async () => {}, label: 'Review A' }));
    expect(screen.getByRole('combobox', { name: 'Review A' }).className).toContain('w-36');
    first.unmount();
    renderUi(h(ReviewStatusSelect, { value: null, onChange: async () => {}, label: 'Review A', className: 'w-full' }));
    expect(screen.getByRole('combobox', { name: 'Review A' }).className).toContain('w-full');
  });
});

describe('PageHeader breadcrumbs', () => {
  it('derives the trail from the URL by default', () => {
    nav.pathname = '/collections/holiday-card-packs';
    renderUi(h(PageHeader, { title: 'T' }));
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(crumbs).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Dashboard', 'Collections', 'holiday-card-packs']);
  });

  it('shows the name of the item when the page passes its own trail', () => {
    renderUi(h(PageHeader, { title: 'Holiday Card Packs', crumbs: detailCrumbs({ label: 'Collections', href: '/collections' }, 'Holiday Card Packs', (key) => viMessages.shell.sections[key]) }));
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(crumbs).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Dashboard', 'Collections', 'Holiday Card Packs']);
    expect(within(crumbs).getByRole('link', { name: 'Collections' }).getAttribute('href')).toBe('/collections');
    expect(within(crumbs).getByText('Holiday Card Packs').getAttribute('aria-current')).toBe('page');
  });

  it('has no breadcrumbs on the root page', () => {
    nav.pathname = '/';
    renderUi(h(PageHeader, { title: 'Dashboard' }));
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
  });
});

describe('AppShell banners slot', () => {
  it('a banner component that renders nothing leaves an empty region that is hidden (no gap)', () => {
    renderUi(h(AppShell, { banners: h(() => null), children: h('p', null, 'x') }));
    const region = document.querySelector('main')!.parentElement!.firstElementChild as HTMLElement;
    expect(region.tagName).toBe('DIV');
    expect(region.children).toHaveLength(0);
    expect(region.className).toContain('empty:hidden');
  });
});
