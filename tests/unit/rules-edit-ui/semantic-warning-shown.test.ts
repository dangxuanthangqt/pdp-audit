// @vitest-environment jsdom
// A warning by meaning (plan 261202-2229 phase 11) as the person sees it: the sentence shows in words, and it does not stop
// them from going on to the review.
import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { answer, issue, profileOf, propsFor, serve, showEditor } from './profile-editor-test-kit';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('a warning by meaning in the profile form', () => {
  it('the price warning shows in words, counts as a warning, and the review stays open to them', async () => {
    serve({
      check: () =>
        answer({
          warnings: [
            issue('product-types/bouquet', 'price.prices.non_license', {
              code: 'SEMANTIC_PRICE_JUMP', severity: 'warning', sentence: { key: 'ruleIssues.SEMANTIC_PRICE_JUMP', params: {} },
            }),
          ],
        }),
    });
    const user = userEvent.setup();
    showEditor(propsFor(profileOf('Bouquet')));
    await user.selectOptions(screen.getByLabelText(/^Nhóm/), 'card'); // something to review
    expect(await screen.findByText(/khác giá cũ hơn một nửa, hoặc bằng 0/, undefined, { timeout: 3000 })).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('button', { name: /Xem thay đổi/ }).hasAttribute('disabled')).toBe(false));
  });
});
