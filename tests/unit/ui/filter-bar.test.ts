// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FilterBar } from '@/components/data-table/filter-bar';
import { STATUSES } from '@/lib/checks/model';
import type { FilterField } from '@/lib/ui/url-filters';
import viMessages from '@/messages/vi/index.ts';
import { pickComboboxOption, renderUi, seriousViolations } from './helpers';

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
  { key: 'status', label: 'Trạng thái', type: 'select', options: STATUSES.map((s) => ({ value: s, label: viMessages.common.status[s] })) },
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

  // Fake timers: the wait is advanced by hand, so a loaded machine cannot let the debounce fire between two keystrokes.
  // Each keystroke is one change event with the text so far (userEvent would wait on the faked setTimeout and hang).
  describe('search debounce (fake timers)', () => {
    beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
    afterEach(() => void vi.useRealTimers());
    const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
    const type = (text: string) => fireEvent.change(screen.getByLabelText('Tìm kiếm'), { target: { value: text } });

    it('updates the URL once, DEBOUNCE ms after the last keystroke, with the whole text', () => {
      renderUi(h(FilterBar, { fields, searchDebounceMs: 300 }));
      for (const text of ['g', 'gi', 'gif', 'gift']) type(text);
      expect((screen.getByLabelText('Tìm kiếm') as HTMLInputElement).value).toBe('gift'); // the box shows it at once
      advance(299);
      expect(current().searchParams.has('q')).toBe(false);
      advance(1);
      expect(current().searchParams.get('q')).toBe('gift');
    });

    it('each keystroke restarts the wait', () => {
      renderUi(h(FilterBar, { fields, searchDebounceMs: 300 }));
      type('gi');
      advance(200);
      type('gift');
      advance(200); // 400 ms after the first keys, but only 200 after the last one
      expect(current().searchParams.has('q')).toBe(false);
      advance(100);
      expect(current().searchParams.get('q')).toBe('gift');
    });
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

  describe('searchable select', () => {
    const searchable: FilterField[] = [
      { key: 'item', label: 'Check', type: 'select', searchable: true, options: [{ value: 'alt_text', label: 'Alt text' }, { value: 'title', label: 'Tiêu đề' }] },
    ];

    it('renders a combobox button, not a <select>, showing "Tất cả" until a value is chosen', () => {
      renderUi(h(FilterBar, { fields: searchable }));
      const trigger = screen.getByRole('combobox', { name: 'Check' });
      expect(trigger.tagName).toBe('BUTTON');
      expect(trigger.textContent).toBe('Tất cả');
    });

    it('writes the chosen value to the URL, keeps foreign params and resets page; "Tất cả" removes the key', async () => {
      nav.set('/collections?sort=name&page=3');
      renderUi(h(FilterBar, { fields: searchable }));
      const user = userEvent.setup();
      await pickComboboxOption(user, 'Check', 'Tiêu đề');
      expect(current().searchParams.get('item')).toBe('title');
      expect(current().searchParams.get('sort')).toBe('name');
      expect(current().searchParams.has('page')).toBe(false);
      expect(screen.getByRole('combobox', { name: 'Check' }).textContent).toBe('Tiêu đề');
      await pickComboboxOption(user, 'Check', 'Tất cả');
      expect(current().searchParams.has('item')).toBe(false);
    });

    it('still ignores a URL value the field does not offer', () => {
      nav.set('/collections?item=BOGUS');
      renderUi(h(FilterBar, { fields: searchable }));
      expect(screen.getByRole('combobox', { name: 'Check' }).textContent).toBe('Tất cả');
    });
  });

  it('has no serious or critical axe violations', async () => {
    const { container } = renderUi(h(FilterBar, { fields }));
    expect(await seriousViolations(container)).toEqual([]);
  });
});
