// @vitest-environment jsdom
// Step 1 shows what the last prepare did for ONE collection; choosing another collection must not leave that outcome
// (or its finished job panel) on screen as if it belonged to the new one.
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, BATCH, job, mount, resetImageCheckState, state } from './image-check-test-kit';
import { pickComboboxOption } from '../ui/helpers';
import { setupVirtualViewport } from './render-helpers';

vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));
vi.mock('@/components/features/image-check/load-image-check', () => ({ loadImageCheck: vi.fn() }));
setupVirtualViewport();

beforeEach(resetImageCheckState);

describe('step 1 after a finished prepare', () => {
  it('clears the outcome and the job panel when another collection is chosen', async () => {
    api({
      'POST /api/image-check/prepare': { status: 202, body: { job: { id: 5 } } },
      'GET /api/jobs/5': () => {
        state.batch = { ...BATCH };
        return { body: job(5, { result: { message: 'Prepared 18 products', collection: 'pop-up-christmas-cards', products: 18, image_error_count: 0, skipped: { done: 3, already_checked: 19, configuration: 0, no_images: 0 } } }) };
      },
    });
    await mount();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Chuẩn bị' }));
    expect(await screen.findByText(/^Hoàn tất/)).toBeTruthy();
    expect(screen.getByText(/Batch mới của pop-up-christmas-cards có 18 sản phẩm/)).toBeTruthy();

    state.batch = null; // the other collection has no batch folder
    await pickComboboxOption(user, 'Collection', /^Holiday Card Packs \(holiday-card-packs\)/);
    await waitFor(() => expect(screen.queryByText(/Batch mới của pop-up-christmas-cards/)).toBeNull());
    expect(screen.queryByText(/^Hoàn tất/)).toBeNull();
  });
});
