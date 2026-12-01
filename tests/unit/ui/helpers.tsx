import { cleanup, render, screen, type RenderResult } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import axe from 'axe-core';
import type { ReactElement } from 'react';
import { afterEach } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';

afterEach(cleanup);

// jsdom has no layout, so Radix Popover (ResizeObserver) and cmdk (scrollIntoView) need these two stubs. Defined only when missing.
if (typeof window !== 'undefined') {
  window.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.HTMLElement.prototype.scrollIntoView ??= function scrollIntoView() {};
}

export function renderUi(ui: ReactElement): RenderResult {
  return render(<ToastProvider>{ui}</ToastProvider>);
}

/**
 * axe violations of impact serious/critical. color-contrast is skipped here because jsdom has no
 * layout/paint; contrast is proven separately from the token values (status-contrast.test.ts).
 */
export async function seriousViolations(root: Element): Promise<string[]> {
  const result = await axe.run(root, { rules: { 'color-contrast': { enabled: false } } });
  return result.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(' | ')})`);
}

/**
 * Choose an option of a Combobox: click the trigger (found by its accessible name, because the open list's search box is also a
 * `combobox`), then click the option. `option` is matched against the option's accessible name.
 */
export async function pickComboboxOption(user: UserEvent, name: string, option: string | RegExp): Promise<void> {
  await user.click(screen.getByRole('combobox', { name }));
  await user.click(await screen.findByRole('option', { name: option }));
}
