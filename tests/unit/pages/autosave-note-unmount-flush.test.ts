// @vitest-environment jsdom
// AutosaveNote must not lose a note when it unmounts before the debounce fires (W4): the listing is virtualised, so
// scrolling a row out of view unmounts its note field while the user is still within the 1 s debounce.
import { act, fireEvent, screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AutosaveNote } from '@/components/features/shared/autosave-note';
import { renderPageUi, setupVirtualViewport } from './render-helpers';

vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));
setupVirtualViewport();

describe('AutosaveNote unmount', () => {
  it('saves an unsaved draft when the field unmounts inside the debounce', () => {
    const onSave = vi.fn(async () => undefined);
    const view = renderPageUi(h(AutosaveNote, { value: 'old', label: 'Ghi chú', onSave, debounceMs: 1000 }));
    fireEvent.change(screen.getByLabelText('Ghi chú'), { target: { value: 'new note' } });
    expect(onSave).not.toHaveBeenCalled();
    act(() => view.unmount());
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith('new note');
  });

  it('does not save again on unmount when nothing changed or the draft was already saved', async () => {
    vi.useFakeTimers();
    try {
      const onSave = vi.fn(async () => undefined);
      const view = renderPageUi(h(AutosaveNote, { value: 'old', label: 'Ghi chú', onSave, debounceMs: 1000 }));
      fireEvent.change(screen.getByLabelText('Ghi chú'), { target: { value: 'typed' } });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
      expect(onSave).toHaveBeenCalledTimes(1);
      act(() => view.unmount());
      expect(onSave).toHaveBeenCalledTimes(1);
      const untouched = vi.fn(async () => undefined);
      renderPageUi(h(AutosaveNote, { value: 'same', label: 'Khác', onSave: untouched })).unmount();
      expect(untouched).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
