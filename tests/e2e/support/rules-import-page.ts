// What the /rules/import specs share: reading the page (steps, the problem line), waiting for the impact (the worker works
// it out), axe and the 375 px check. Not a spec.

import { createRequire } from 'node:module';
import type { Page } from '@playwright/test';
import type { AxeResults } from 'axe-core';
import { expect } from './e2e-test';
import { JOB_TIMEOUT_MS } from './job-panel';

export const CARD_PATH = 'product-types/lovepop-card';
/** The headline of a finished impact: how many products change, or that none does. */
export const IMPACT_DONE = /Không sản phẩm nào đổi kết quả|sản phẩm đổi kết quả\./;
/** The neutral notice of an impact that was never worked out. */
export const NOT_MEASURED = 'Chưa đo ảnh hưởng';
/** A spec that waits for the impact (up to JOB_TIMEOUT_MS) and does the rest of its steps: the default 90 s is too short. */
export const IMPACT_SPEC_TIMEOUT_MS = JOB_TIMEOUT_MS * 2 + 30_000;

const AXE_SCRIPT = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

export const json = (name: string, content: string) => ({ name, mimeType: 'application/json', buffer: Buffer.from(content) });

/** Every request to the draft routes the page makes, as "METHOD /path" (filled as they happen). */
export function draftRequests(page: Page): string[] {
  const seen: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).pathname.startsWith('/api/rules/drafts')) seen.push(`${r.method()} ${new URL(r.url()).pathname}`);
  });
  return seen;
}

export async function seriousViolations(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: AXE_SCRIPT });
  const results = await page.evaluate(() => (window as unknown as { axe: { run: (ctx: Document) => Promise<AxeResults> } }).axe.run(document));
  return results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.impact} ${v.id}: ${v.help} (${v.nodes.length}×, e.g. ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')})`);
}

export const noSidewaysScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

export const step = (page: Page, n: number) => page.getByRole('heading', { level: 2, name: new RegExp(`^Bước ${n}/4`) });
/** The problem line under the drop zone (the route announcer of Next is an alert too, so `getByRole('alert')` alone is two). */
export const pickerAlert = (page: Page) => page.getByRole('region', { name: /^Bước 1\/4/ }).getByRole('alert');
/** The dialog fades in over 150 ms: measure contrast on the settled page, not mid-fade (infinite spinners never settle and do not change colour). */
export const settled = (page: Page) =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity));

/**
 * Wait until the impact is worked out. "Not measured" is a FAILURE here: reading an open draft queues a lost job again
 * (app/api/rules/drafts/[id]), so a draft that stays unmeasured is a defect, not a state to click through.
 */
export async function awaitImpact(page: Page): Promise<void> {
  const done = page.getByText(IMPACT_DONE);
  const notMeasured = page.getByText(NOT_MEASURED);
  await expect(done.or(notMeasured)).toBeVisible({ timeout: JOB_TIMEOUT_MS });
  await expect(notMeasured, 'the impact of a fresh draft must be worked out, never "not measured"').toHaveCount(0);
  await expect(done).toBeVisible();
}

export async function checkFile(page: Page, file: ReturnType<typeof json>) {
  await page.goto('/rules/import');
  await page.getByLabel('Tệp quy tắc .json').setInputFiles(file);
  await page.getByRole('button', { name: 'Kiểm tra tệp' }).click();
}
