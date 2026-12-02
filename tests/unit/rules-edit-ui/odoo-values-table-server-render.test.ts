// @vitest-environment jsdom
// The block as the browser really gets it: rendered to HTML on the server, parsed (the HTML parser turns a NUL into U+FFFD),
// then hydrated. The row that follows a value marked as seen must still be found for the focus after the refresh.
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { UnknownOdooValuesBlock } from '@/components/features/rules-reports/unknown-odoo-values-block';
import type { UnknownOdooValueRow, UnknownOdooValues } from '@/lib/views/unknown-odoo-values-read-model';
import '../ui/helpers';

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
beforeEach(() => {
  router.refresh.mockClear();
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ acknowledged: 1 }), { status: 200, headers: { 'content-type': 'application/json' } })));
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

const row = (over: Partial<UnknownOdooValueRow>): UnknownOdooValueRow => ({
  field: 'license_name', value: 'Bluey', products: 12, isNew: true, withoutProfile: false, firstSeenAt: null, firstSeenSource: null, lastSeenAt: null, lastSeenSource: 'x.xlsx|2026-11-11', current: true, ...over,
});
const ROWS = [row({}), row({ field: 'recipient', value: 'Grandpa', products: 2 }), row({ field: 'occasion', value: 'Bluey Day', products: 1 })];
const tree = (values: UnknownOdooValueRow[]) => {
  const data: UnknownOdooValues = { values, total: values.length, byField: {}, currentSource: 'x.xlsx|2026-11-11', namedByRules: 0 };
  return h(ToastProvider, null, h(UnknownOdooValuesBlock, { data, profiles: [] }));
};

async function hydrated(values: UnknownOdooValueRow[]): Promise<Root> {
  const container = document.createElement('div');
  document.body.append(container);
  container.innerHTML = renderToString(tree(values));
  let root!: Root;
  await act(async () => {
    root = hydrateRoot(container, tree(values));
  });
  return root;
}

async function markFirstAsSeen(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Đã xem License: Bluey' }));
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Đánh dấu' }));
  await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(1));
}

describe('focus after "Mark as seen" on a server-rendered page', () => {
  it('the row keys in the HTML survive the parser: no NUL / U+FFFD in any attribute', async () => {
    await hydrated(ROWS);
    for (const tr of document.querySelectorAll('tr[data-row-key]')) expect(tr.getAttribute('data-row-key')).not.toMatch(/[\u0000�]/);
  });

  it('focus goes to the first action of the row that followed the marked one', async () => {
    const user = userEvent.setup();
    const root = await hydrated(ROWS);
    await markFirstAsSeen(user);
    await act(async () => root.render(tree(ROWS.slice(1))));
    await waitFor(() => expect(document.activeElement?.getAttribute('aria-label')).toBe('Đã xem Người nhận: Grandpa'));
  });

  it('when the marked row was the last one, focus goes to the block heading', async () => {
    const user = userEvent.setup();
    const root = await hydrated([ROWS[0]!]);
    await markFirstAsSeen(user);
    await act(async () => root.render(tree([])));
    await waitFor(() => expect(document.activeElement?.id).toBe('unknown-odoo-values-title'));
  });
});
