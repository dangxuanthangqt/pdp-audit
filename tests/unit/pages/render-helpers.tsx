import { cleanup, render, type RenderResult } from '@testing-library/react';
import axe from 'axe-core';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { router } from './navigation-mock';

/** JSX lives here so the test files stay plain `.test.ts` (the suites' include globs match *.test.ts). */
export function renderPageUi(ui: ReactElement): RenderResult {
  return render(<ToastProvider>{ui}</ToastProvider>);
}

/** jsdom has no layout: give scroll containers a viewport so the virtualised tables render a window of rows. */
export function setupVirtualViewport(height = 640) {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(height);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1280);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    cleanup();
    for (const fn of Object.values(router)) fn.mockClear();
  });
}

/** axe violations of impact serious/critical (colour contrast is proven from the tokens, jsdom cannot paint). */
export async function seriousViolations(root: Element): Promise<string[]> {
  const result = await axe.run(root, { rules: { 'color-contrast': { enabled: false } } });
  return result.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(' | ')})`);
}
