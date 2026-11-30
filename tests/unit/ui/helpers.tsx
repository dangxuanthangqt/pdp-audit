import { cleanup, render, type RenderResult } from '@testing-library/react';
import axe from 'axe-core';
import type { ReactElement } from 'react';
import { afterEach } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';

afterEach(cleanup);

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
