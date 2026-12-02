// @vitest-environment jsdom
// Leaving a page with unsaved edits (plan 261202-0025 phase 05). The App Router has no hook to stop a link, so a click on
// an inside link is caught before the router sees it; closing the tab asks the browser; a draft left behind is dropped on
// the server. Nothing stops the Back button (it would need a fake history entry). Real DOM events, router faked.
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useProfileLeaveGuard } from '@/components/features/rules-edit/profile/use-profile-leave-guard';

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

const link = (attrs: Record<string, string> = {}): HTMLAnchorElement => {
  const a = document.createElement('a');
  a.href = '/rules';
  for (const [k, v] of Object.entries(attrs)) a.setAttribute(k, v);
  document.body.append(a);
  return a;
};
const click = (a: Element, init: MouseEventInit = {}): MouseEvent => {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init });
  act(() => {
    a.dispatchEvent(event);
  });
  return event;
};
const guard = (over: Partial<Parameters<typeof useProfileLeaveGuard>[0]> = {}) =>
  renderHook((p: Parameters<typeof useProfileLeaveGuard>[0]) => useProfileLeaveGuard(p), { initialProps: { dirty: true, draftId: null, finished: false, ...over } });

beforeEach(() => {
  router.push.mockClear();
  document.body.innerHTML = '';
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}')));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('inside links', () => {
  it('with unsaved edits a click on a link is stopped and asks; Stay forgets it', () => {
    const { result } = guard();
    const event = click(link());
    expect(event.defaultPrevented).toBe(true);
    expect(result.current.pendingHref).toBe('/rules');
    act(() => result.current.stay());
    expect(result.current.pendingHref).toBeNull();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('Leave goes to the link through the router, and the next click is not stopped any more', () => {
    const { result } = guard();
    click(link());
    act(() => result.current.leave());
    expect(router.push).toHaveBeenCalledWith('/rules');
    expect(click(link()).defaultPrevented).toBe(false);
  });

  it('the click handler keeps the search and the hash of the link', () => {
    const { result } = guard();
    click(link({ href: '/rules?group=card#bouquet' }));
    expect(result.current.pendingHref).toBe('/rules?group=card#bouquet');
  });

  it('nothing unsaved: not stopped', () => {
    const { result } = guard({ dirty: false });
    expect(click(link()).defaultPrevented).toBe(false);
    expect(result.current.pendingHref).toBeNull();
  });

  it.each([
    ['a new tab', { target: '_blank' }, {}],
    ['a download', { download: '' }, {}],
    ['another site', { href: 'https://example.com/x' }, {}],
    ['a link to a place on this same page', { href: '#top' }, {}],
    ['a click with Ctrl', {}, { ctrlKey: true }],
    ['a click with the middle button', {}, { button: 1 }],
  ])('%s is not stopped', (_name, attrs, init) => {
    const { result } = guard();
    expect(click(link(attrs), init).defaultPrevented).toBe(false);
    expect(result.current.pendingHref).toBeNull();
  });

  it('a click inside a link (on its icon) counts as the link', () => {
    const { result } = guard();
    const a = link();
    const icon = document.createElement('span');
    a.append(icon);
    click(icon);
    expect(result.current.pendingHref).toBe('/rules');
  });

  it('after the change was saved nothing is stopped', () => {
    guard({ dirty: true, finished: true });
    expect(click(link()).defaultPrevented).toBe(false);
  });
});

describe('closing the tab', () => {
  const unload = () => {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event;
  };

  it('asks the browser while there are unsaved edits, not otherwise', () => {
    const dirty = guard();
    expect(unload().defaultPrevented).toBe(true);
    dirty.unmount();
    const clean = guard({ dirty: false });
    expect(unload().defaultPrevented).toBe(false);
    clean.unmount();
  });
});

describe('a draft left behind', () => {
  const deleted = () => vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === 'DELETE').map(([url]) => String(url));

  it('is dropped when the page is hidden (once) and when the screen goes away', () => {
    const { unmount } = guard({ draftId: 7 });
    window.dispatchEvent(new Event('pagehide'));
    unmount();
    expect(deleted()).toEqual(['/api/rules/drafts/7']);
  });

  it('is dropped when the screen goes away without a pagehide', () => {
    guard({ draftId: 8 }).unmount();
    expect(deleted()).toEqual(['/api/rules/drafts/8']);
  });

  it('is kept when it was applied, and there is nothing to drop without a draft', () => {
    guard({ draftId: 9, finished: true }).unmount();
    guard({ draftId: null }).unmount();
    expect(deleted()).toEqual([]);
  });
});
