// @vitest-environment jsdom
// W2: listing rows leave the image-check detail out (`detail_deferred`); opening "Chi tiết" loads it from
// GET /api/products/<handle> and shows the six verdicts; a failed load says so and can be retried.
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { CheckRuleCell } from '@/components/features/listing/check-row-cells';
import type { ProductRow } from '@/lib/views/types';
import { mockFetch } from './fetch-mock';
import { renderPageUi, setupVirtualViewport } from './render-helpers';

vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));
setupVirtualViewport();

const deferred: ProductRow = {
  item: 'image_desc', label: 'Image vs description', area: 'desc', status: 'FAIL', reason: 'Wrong subject', site_value: '',
  rule_text: 'Images match the title', basis: [], detail: {}, detail_deferred: true, checked_at: '2026-11-20T10:00:00',
  review_status: '', note: '', status_at_review: null, changed_since_review: false, rule_wrong: false, fixed_but_failing: false, review_updated_at: null,
};
const full = { ...deferred, detail_deferred: undefined, detail: { image_checks: [{ status: 'FAIL', label: 'Subject', reason: 'A moose, not a penguin' }] } };

describe('deferred image-check detail', () => {
  it('loads the detail from the product API when "Chi tiết" is opened, once', async () => {
    const api = mockFetch({ 'GET /api/products/penguin-card': { body: { handle: 'penguin-card', rows: [full] } } });
    renderPageUi(h(CheckRuleCell, { handle: 'penguin-card', configuration: 'Lovepop Card', row: deferred }));
    expect(api.calls).toHaveLength(0);
    await userEvent.click(screen.getByText('Chi tiết'));
    expect(await screen.findByText(/\[FAIL\] Subject: A moose, not a penguin/)).toBeTruthy();
    await userEvent.click(screen.getByText('Chi tiết'));
    await userEvent.click(screen.getByText('Chi tiết'));
    expect(api.callsTo('GET', '/api/products/penguin-card')).toHaveLength(1);
  });

  it('a failed load says so and retries on the next open', async () => {
    let fail = true;
    mockFetch({ 'GET /api/products/penguin-card': () => (fail ? { status: 503, body: { error: 'database unavailable' } } : { body: { rows: [full] } }) });
    renderPageUi(h(CheckRuleCell, { handle: 'penguin-card', configuration: 'Lovepop Card', row: deferred }));
    await userEvent.click(screen.getByText('Chi tiết'));
    expect(await screen.findByText(/Không tải được chi tiết: database unavailable/)).toBeTruthy();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    await waitFor(() => expect(screen.getByText(/A moose, not a penguin/)).toBeTruthy());
  });

  it('a row with its detail present renders it without any request', async () => {
    const api = mockFetch();
    renderPageUi(h(CheckRuleCell, { handle: 'penguin-card', configuration: 'Lovepop Card', row: full as ProductRow }));
    await userEvent.click(screen.getByText('Chi tiết'));
    expect(screen.getByText(/A moose, not a penguin/)).toBeTruthy();
    expect(api.calls).toHaveLength(0);
  });
});
