// @vitest-environment jsdom
// The folded "Nâng cao" blocks of the profile form (plan 261202-2229 phase 07): closed while everything inside is at its default,
// open at first when a value is not, opened by an error that lands inside, opened by a link to a field inside, and closed by hand
// without being forced open again. A new profile starts on "Một giá".
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { answer, issue, profileOf, propsFor, serve, showEditor } from './profile-editor-test-kit';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/rules/edit');
});

const UNIT = 'product-types/bouquet';
/** Every folded "Nâng cao" block on the page, in page order (the profile's own comes last, the price ones sit in the price panel). */
const blocks = () => [...document.querySelectorAll('summary')].filter((s) => s.textContent?.startsWith('Nâng cao')).map((s) => s.parentElement as HTMLDetailsElement);
const profileBlock = () => blocks().at(-1)!;
const priceBlock = () => blocks()[0]!;

/** A "fixed" profile with nothing unusual in it. */
const plain = () => {
  const p = profileOf('Bouquet');
  delete (p as { notes?: unknown }).notes;
  delete (p.price as { title_variants?: unknown }).title_variants;
  delete (p.price as { manual_prices?: unknown }).manual_prices;
  delete (p as { description?: unknown }).description;
  return p;
};

describe('the profile\'s own "Nâng cao" (Cover / Inside and notes)', () => {
  it('is closed when Cover / Inside is "auto" and there are no notes', () => {
    serve();
    showEditor(propsFor(plain()));
    expect(profileBlock().open).toBe(false);
    expect(profileBlock().textContent).toContain('Cover / Inside và ghi chú');
  });

  it('starts open when Cover / Inside is not "auto"', () => {
    serve();
    const p = plain();
    p.description = { cover_inside: 'exempt' };
    showEditor(propsFor(p));
    expect(profileBlock().open).toBe(true);
  });

  it('starts open when the profile has notes', () => {
    serve();
    const p = plain();
    p.notes = ['Dùng cho bản đặc biệt'];
    showEditor(propsFor(p));
    expect(profileBlock().open).toBe(true);
  });

  it('opens when an error lands inside it, and a click on its title cannot shut it while the error is there', async () => {
    serve({ check: () => answer({ blocking: [issue(UNIT, 'description.cover_inside')] }) });
    const user = userEvent.setup();
    showEditor(propsFor(plain()));
    expect(profileBlock().open).toBe(false);
    await waitFor(() => expect(profileBlock().open).toBe(true), { timeout: 3000 });
    await user.click(profileBlock().querySelector('summary')!);
    await act(async () => {
      profileBlock().dispatchEvent(new Event('toggle'));
    });
    expect(profileBlock().open).toBe(true);
  });

  it('a link to a field inside (?field=) opens it and puts the focus there', () => {
    serve();
    window.history.replaceState(null, '', '/rules/edit?field=description.cover_inside');
    showEditor(propsFor(plain()));
    expect(profileBlock().open).toBe(true);
    expect(profileBlock().contains(document.activeElement)).toBe(true);
  });

  it('with no error inside, what the person opens by hand and then shuts stays shut', async () => {
    serve();
    const user = userEvent.setup();
    showEditor(propsFor(plain()));
    const summary = profileBlock().querySelector('summary')!;
    await user.click(summary);
    await act(async () => {
      profileBlock().dispatchEvent(new Event('toggle'));
    });
    expect(profileBlock().open).toBe(true);
    await user.click(summary);
    await act(async () => {
      profileBlock().dispatchEvent(new Event('toggle'));
    });
    expect(profileBlock().open).toBe(false);
  });
});

describe('the price panel\'s "Nâng cao" (prices by a word in the title, manual prices)', () => {
  it('is closed when the profile has none of them, and open when it has one', () => {
    serve();
    showEditor(propsFor(plain()));
    expect(screen.getByRole('combobox', { name: /^Cách tính giá/ })).toBeTruthy();
    expect(priceBlock().textContent).toContain('giá theo chữ trong tên');
    expect(priceBlock().open).toBe(false);
    cleanup();

    const p = plain();
    (p.price as { title_variants?: unknown }).title_variants = [{ keyword: 'Disney', name: 'Disney', prices: { non_license: 15 } }];
    showEditor(propsFor(p));
    expect(priceBlock().open).toBe(true);
  });

  it('opens for a link to a list inside it (?field=price.title_variants)', () => {
    serve();
    window.history.replaceState(null, '', '/rules/edit?field=price.title_variants');
    showEditor(propsFor(plain()));
    expect(priceBlock().open).toBe(true);
  });
});

describe('a new profile', () => {
  it('starts with the price method "Một giá"', () => {
    serve();
    showEditor(propsFor(null));
    const method = screen.getByRole('combobox', { name: /^Cách tính giá/ }) as HTMLSelectElement;
    expect(method.value).toBe('fixed');
    expect(method.selectedOptions[0]!.textContent).toBe('Một giá');
  });

  it('choosing another method on it does not say a method was dropped (there was none)', async () => {
    serve();
    const user = userEvent.setup();
    showEditor(propsFor(null));
    const method = screen.getByRole('combobox', { name: /^Cách tính giá/ });
    await user.selectOptions(method, 'peer_mode');
    expect(screen.queryByText(/Đã đổi cách tính giá/)).toBeNull();
  });
});
