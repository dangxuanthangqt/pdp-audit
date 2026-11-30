// @vitest-environment jsdom
// Đúng/Sai on the product page: one pair of buttons per AI check, the current verdict read from the API, pending state,
// toasts, and nothing at all for a product that was never image-checked.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ImageFeedback } from '@/components/features/image-check/image-feedback';
import type { ImageCheckLine } from '@/components/features/image-check/image-feedback-item';
import { ImageCheckSlot } from '@/components/features/product-detail/image-check-slot';
import { ProductDetail } from '@/lib/views/types';
import { mockFetch } from './fetch-mock';
import { productDetail, row } from './fixtures';
import { renderPageUi, seriousViolations, setupVirtualViewport } from './render-helpers';

vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));
setupVirtualViewport();

const CHECKS: ImageCheckLine[] = [
  { key: 'product_type_match', label: 'Product type', status: 'PASS', reason: '' },
  { key: 'subject_match', label: 'Subject', status: 'FAIL', reason: 'Shows a reindeer, the title says moose' },
  { key: 'cover_text_match', label: 'Cover text', status: 'PASS', reason: '' },
  { key: 'inside_text_match', label: 'Inside text', status: 'MANUAL', reason: 'Inside not visible' },
  { key: 'feature_claims', label: 'Feature claims', status: 'PASS', reason: '' },
  { key: 'wrong_images', label: 'Wrong images', status: 'PASS', reason: '' },
];
const answer = (feedback: Record<string, { verdict: 'correct' | 'incorrect'; note: string | null }> = {}) => ({
  body: { handle: 'moose-card', prompt_version: 'v1-1a2b3c4d', checked_at: '2026-12-01T10:00:00', feedback },
});
const GET = 'GET /api/image-check/feedback';
const POST = 'POST /api/image-check/feedback';
const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed');

describe('Đúng/Sai on the product page', () => {
  it('shows the current verdicts (not by colour alone), the prompt version and one pair of buttons per check', async () => {
    mockFetch({ [GET]: answer({ subject_match: { verdict: 'incorrect', note: 'It is a moose' } }) });
    const view = renderPageUi(h(ImageFeedback, { handle: 'moose-card', checks: CHECKS }));
    expect(await screen.findAllByRole('group', { name: /^Đánh giá kết quả/ })).toHaveLength(6);
    expect(screen.getByText('v1-1a2b3c4d')).toBeTruthy();
    expect(pressed('Sai: Subject')).toBe('true');
    expect(pressed('Đúng: Subject')).toBe('false');
    expect(pressed('Đúng: Product type')).toBe('false');
    expect(screen.getByText('Bạn đã đánh giá: Sai')).toBeTruthy();
    expect(screen.getAllByText('Chưa đánh giá')).toHaveLength(5);
    expect((screen.getByLabelText('Ghi chú cho Subject (không bắt buộc)') as HTMLInputElement).value).toBe('It is a moose');
    expect(screen.getByText('Shows a reindeer, the title says moose')).toBeTruthy();
    expect(await seriousViolations(view.container)).toEqual([]);
  });

  it('posts the verdict for the check and reflects the answer; pressing the same button again removes it', async () => {
    const fetchApi = mockFetch({
      [GET]: answer(),
      [POST]: (call) => {
        const b = call.body as { checkKey: string; verdict: 'correct' | 'incorrect' | null };
        return answer(b.verdict ? { [b.checkKey]: { verdict: b.verdict, note: null } } : {});
      },
    });
    renderPageUi(h(ImageFeedback, { handle: 'moose-card', checks: CHECKS }));
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Đúng: Product type' }));
    expect(fetchApi.callsTo('POST', '/api/image-check/feedback')[0]?.body).toEqual({ handle: 'moose-card', checkKey: 'product_type_match', verdict: 'correct' });
    await waitFor(() => expect(pressed('Đúng: Product type')).toBe('true'));
    expect(screen.getByText('Bạn đã đánh giá: Đúng')).toBeTruthy();
    expect(await screen.findByText('Đã ghi: Đúng cho Product type')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Đúng: Product type' }));
    expect(fetchApi.callsTo('POST', '/api/image-check/feedback')[1]?.body).toEqual({ handle: 'moose-card', checkKey: 'product_type_match', verdict: null });
    await waitFor(() => expect(pressed('Đúng: Product type')).toBe('false'));
    expect(await screen.findByText('Đã bỏ đánh giá của Product type')).toBeTruthy();
  });

  it('is pending while the request runs: that check is disabled and busy, the others stay usable', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((r) => (release = r));
    const base = mockFetch({ [GET]: answer(), [POST]: answer({ subject_match: { verdict: 'incorrect', note: null } }) });
    const real = base.fetchMock.getMockImplementation()!;
    base.fetchMock.mockImplementation(async (input, init) => {
      if (init?.method === 'POST') await gate;
      return real(input, init);
    });
    renderPageUi(h(ImageFeedback, { handle: 'moose-card', checks: CHECKS }));
    await userEvent.click(await screen.findByRole('button', { name: 'Sai: Subject' }));
    const busy = screen.getByRole('button', { name: 'Sai: Subject' });
    expect(busy).toHaveProperty('disabled', true);
    expect(busy.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole('button', { name: 'Đúng: Subject' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'Đúng: Product type' })).toHaveProperty('disabled', false);
    release();
    await waitFor(() => expect(pressed('Sai: Subject')).toBe('true'));
    expect(screen.getByRole('button', { name: 'Sai: Subject' })).toHaveProperty('disabled', false);
  });

  it('saves a note with the same verdict', async () => {
    const fetchApi = mockFetch({
      [GET]: answer({ subject_match: { verdict: 'incorrect', note: null } }),
      [POST]: (call) => answer({ subject_match: { verdict: 'incorrect', note: (call.body as { note: string }).note } }),
    });
    renderPageUi(h(ImageFeedback, { handle: 'moose-card', checks: CHECKS }));
    const item = (await screen.findByLabelText('Ghi chú cho Subject (không bắt buộc)')).closest('li')!;
    const save = within(item).getByRole('button', { name: 'Lưu ghi chú' });
    expect(save).toHaveProperty('disabled', true);
    await userEvent.type(within(item).getByLabelText('Ghi chú cho Subject (không bắt buộc)'), '  It is a moose ');
    await userEvent.click(save);
    expect(fetchApi.callsTo('POST', '/api/image-check/feedback')[0]?.body).toEqual({ handle: 'moose-card', checkKey: 'subject_match', verdict: 'incorrect', note: 'It is a moose' });
    await waitFor(() => expect(within(item).getByRole('button', { name: 'Lưu ghi chú' })).toHaveProperty('disabled', true));
  });

  it('keeps the previous verdict and toasts the API message when the save fails', async () => {
    mockFetch({ [GET]: answer(), [POST]: { status: 404, body: { error: 'Product moose-card has no image check yet.' } } });
    renderPageUi(h(ImageFeedback, { handle: 'moose-card', checks: CHECKS }));
    await userEvent.click(await screen.findByRole('button', { name: 'Đúng: Subject' }));
    expect(await screen.findByText('Không lưu được đánh giá của Subject')).toBeTruthy();
    expect(screen.getByText('Product moose-card has no image check yet.')).toBeTruthy();
    expect(pressed('Đúng: Subject')).toBe('false');
  });

  it('shows nothing for a product that was never image-checked (404) or has no check lines', async () => {
    const api = mockFetch({ [GET]: { status: 404, body: { error: 'Product moose-card has no image check yet.' } } });
    const view = renderPageUi(h(ImageFeedback, { handle: 'moose-card', checks: CHECKS }));
    await waitFor(() => expect(api.callsTo('GET', '/api/image-check/feedback')).toHaveLength(1));
    await waitFor(() => expect(view.container.textContent).toBe(''));
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('says a failed read in words and retries on demand', async () => {
    let fail = true;
    mockFetch({ [GET]: () => (fail ? { status: 500, body: { error: 'database is locked' } } : answer()) });
    renderPageUi(h(ImageFeedback, { handle: 'moose-card', checks: CHECKS }));
    expect((await screen.findByRole('alert')).textContent).toContain('database is locked');
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findAllByRole('group', { name: /^Đánh giá kết quả/ })).toHaveLength(6);
  });
});

describe('the image panel of the product page', () => {
  const IMAGE_ITEM = 'image_desc';
  const withImageRow = (detail: Record<string, unknown>): ProductDetail => {
    const p = productDetail();
    const image = row({ handle: p.handle, check_item: IMAGE_ITEM, status: 'FAIL', reason: 'Subject differs', site_value: '', rule_text: '', basis: '[]', detail: '{}' }, { detail });
    return ProductDetail.parse({ ...p, rows: [...p.rows.filter((r) => r.item !== IMAGE_ITEM), image] });
  };
  const stored = { checks: Object.fromEntries(CHECKS.map((c) => [c.key, { status: c.status, reason: c.reason }])) };

  it('offers Đúng/Sai for the six stored checks of this product, in Python order', async () => {
    const product = withImageRow(stored);
    const api = mockFetch({ [GET]: answer() });
    renderPageUi(h(ImageCheckSlot, { product }));
    expect(await screen.findAllByRole('group', { name: /^Đánh giá kết quả/ })).toHaveLength(6);
    expect(api.calls[0]?.url).toBe(`/api/image-check/feedback?handle=${encodeURIComponent(product.handle)}`);
    expect(screen.getAllByRole('group', { name: /^Đánh giá kết quả/ }).map((g) => g.getAttribute('aria-label'))).toEqual(CHECKS.map((c) => `Đánh giá kết quả ${c.label}`));
  });

  it('has no Đúng/Sai and asks nothing when the product has no image result', () => {
    const api = mockFetch();
    renderPageUi(h(ImageCheckSlot, { product: withImageRow({}) }));
    expect(screen.queryByRole('group')).toBeNull();
    expect(api.calls).toHaveLength(0);
  });
});
