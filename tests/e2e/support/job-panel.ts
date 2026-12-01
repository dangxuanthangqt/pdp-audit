// A job button (JobLauncher) and the progress panel it renders under itself (JobProgress: a status line that goes
// "Đang chờ worker nhận job" → "Đang chạy" → "Hoàn tất" / "Thất bại", then the result or the error).

import type { Locator, Page } from '@playwright/test';
import { expect } from './e2e-test';

/** Jobs wait for the worker's 2 s poll, run, then the page polls every 2 s: generous, but only an upper bound. */
export const JOB_TIMEOUT_MS = 60_000;

export interface StartedJob {
  /** The launcher's box: button, progress, result. */
  panel: Locator;
  id: number;
}

/** Click a job button and return its panel and the job id the API answered (POST /api/jobs, 202 or 409). */
export async function startJob(page: Page, buttonName: string): Promise<StartedJob> {
  const button = page.getByRole('button', { name: buttonName, exact: true });
  const created = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/jobs' && r.request().method() === 'POST');
  await button.click();
  const response = await created;
  expect([202, 409], `POST /api/jobs answered ${response.status()}`).toContain(response.status());
  const body = (await response.json()) as { job: { id: number } };
  return { panel: button.locator('xpath=..'), id: body.job.id };
}

/** Wait until the panel's status line says the job ended with `outcome` (followed by " · n/n" when it counted). */
export async function expectJobEnds(job: StartedJob, outcome: 'Hoàn tất' | 'Thất bại'): Promise<void> {
  await expect(job.panel.getByRole('status')).toHaveText(new RegExp(`^${outcome}( · \\d+/\\d+)?$`), { timeout: JOB_TIMEOUT_MS });
}
