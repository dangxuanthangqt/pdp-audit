// @vitest-environment jsdom
// The add page counts a change against the value it started from (`baseline`). Opened with a configuration filled in
// (`?configuration=` of the Odoo value flow, plan 261202-0025 phase 07) the start value already has that configuration:
// without a baseline, "Review the changes" stayed locked and the status read "Nothing changed" for a profile not yet saved.
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { duplicateOf } from '@/components/features/rules-edit/profile/profile-duplicate';
import { profileOf, propsFor, serve, showEditor } from './profile-editor-test-kit';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
afterEach(() => vi.unstubAllGlobals());

const review = () => screen.getByRole('button', { name: 'Xem thay đổi' }) as HTMLButtonElement;
const copy = () => duplicateOf(profileOf('Bouquet'));

describe('the add page and its baseline', () => {
  it('a copy opened with a configuration filled in can be reviewed at once: the baseline is the copy without it', async () => {
    serve();
    showEditor(propsFor({ ...copy(), configuration: 'Giant Card' }, { mode: 'new', duplicateOf: 'Bouquet', baseline: copy() }));
    expect(await screen.findByText('Chưa thấy lỗi.')).toBeTruthy();
    expect(review().disabled).toBe(false);
    expect(screen.queryByText('Chưa đổi gì.')).toBeNull();
  });

  it('without a baseline the page still counts against what it opened with (nothing typed: locked, "Nothing changed")', async () => {
    serve();
    showEditor(propsFor({ ...copy(), configuration: 'Giant Card' }, { mode: 'new', duplicateOf: 'Bouquet' }));
    expect(await screen.findByText('Chưa đổi gì.')).toBeTruthy();
    expect(review().disabled).toBe(true);
  });

  it('a null baseline is the blank profile: a configuration alone is already a change', async () => {
    serve();
    showEditor(propsFor({ ...copy(), configuration: 'Giant Card' }, { mode: 'new', baseline: null }));
    expect(await screen.findByText('Chưa thấy lỗi.')).toBeTruthy();
    expect(review().disabled).toBe(false);
  });

  it('the edit page is unchanged: a profile opened as it is stays locked', async () => {
    serve();
    showEditor(propsFor(profileOf('Bouquet')));
    expect(await screen.findByText('Chưa đổi gì.')).toBeTruthy();
    expect(review().disabled).toBe(true);
  });
});
