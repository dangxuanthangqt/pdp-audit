// What the shared settings edit specs share: opening a page, finding a row of a list, a change made "by someone else" through the
// API (to move the rules version under an open form, and to put a group back as it was). Not a spec.

import type { APIRequestContext, Locator, Page } from '@playwright/test';
import { expect } from './e2e-test';
import { exportedRules } from './rules-import-files';

export const sharedEditPath = (unit: string): string => `/rules/shared/${unit}/edit`;

/** Open the edit page of a group and wait until it has been checked once ("nothing changed yet"). */
export async function openSharedEdit(page: Page, unit: string): Promise<void> {
  await page.goto(sharedEditPath(unit));
  await expect(page.getByRole('form', { name: 'Biểu mẫu cấu hình chung' })).toBeVisible();
  await expect(page.getByText('Chưa đổi gì.', { exact: true })).toBeVisible();
}

/** The row of a list that holds this code (an Odoo field name, a pattern set's name): the `<li>` around its `<code>`. */
export const rowWithCode = (page: Page, code: string): Locator => page.locator('li').filter({ has: page.locator('code', { hasText: new RegExp(`^${code}$`) }) });

/** The value of a shared group in the rules now. */
export async function sharedValue(request: APIRequestContext, unit: string): Promise<Record<string, unknown>> {
  const found = (await exportedRules(request)).units.find((u) => u.unit === `shared/${unit}`);
  if (!found) throw new Error(`no shared unit ${unit}`);
  return structuredClone(found.value);
}

/** Write a group's value through the API as its own change set (someone else editing, or putting a group back). Returns the change set. */
export async function writeSharedValue(request: APIRequestContext, unit: string, value: Record<string, unknown>, reason: string): Promise<number> {
  const made = await request.post('/api/rules/drafts', { data: { unit: `shared/${unit}`, value } });
  expect(made.status()).toBe(201);
  const { draftId } = (await made.json()) as { draftId: number };
  const applied = await request.post(`/api/rules/drafts/${draftId}/apply`, { data: { reason } });
  expect(applied.status()).toBe(200);
  return ((await applied.json()) as { changeSetId: number }).changeSetId;
}
