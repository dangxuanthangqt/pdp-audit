// What the profile form specs share: opening the page, the boxes they type in, a change made "by someone else" through the API
// (to move the rules version under an open form), and the reason + Apply steps. Not a spec.

import fs from 'node:fs';
import path from 'node:path';
import type { APIRequestContext, Locator, Page } from '@playwright/test';
import { expect } from './e2e-test';
import { exportedRules } from './rules-import-files';

export const editPath = (slug: string): string => `/rules/product-types/${slug}/edit`;

/** The sentence the server's price-token rule gets in Vietnamese (read from the catalog, so a rewording does not break the spec). */
export const PRICE_TOKEN_SENTENCE = (JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../../messages/vi/rule-issues.json'), 'utf8')) as { field: { priceToken: string } }).field.priceToken;

/** The first plain-version price of the page: the profile's own (rows of title variants come after it). */
export const ownNonLicense = (page: Page): Locator => page.getByRole('group', { name: /^Bản thường/ }).first().getByLabel('Số tiền');

/** Open the edit page of a profile and wait until it has been checked once ("nothing changed yet"). */
export async function openEdit(page: Page, slug: string): Promise<void> {
  await page.goto(editPath(slug));
  await expect(page.getByLabel(/^Cấu hình/)).toBeVisible();
  await expect(page.getByText('Chưa đổi gì.', { exact: true })).toBeVisible();
}

/** The three cards Thêm / Sửa / Xóa of the review, as their numbers. */
export const diffCounts = (page: Page): Locator => page.locator('dl').filter({ has: page.getByText('Sửa', { exact: true }) }).getByRole('definition');

/**
 * Someone else changes the group of another profile through the API (so the rules version moves under the open form).
 * Returns the change set, to undo.
 */
export async function changeFromOutside(request: APIRequestContext, slug: string, group: string): Promise<number> {
  const file = await exportedRules(request);
  const entry = file.units.find((u) => u.unit === `product-types/${slug}`);
  if (!entry) throw new Error(`no profile ${slug}`);
  const made = await request.post('/api/rules/drafts', { data: { unit: entry.unit, value: { ...entry.value, group } } });
  expect(made.status()).toBe(201);
  const { draftId } = (await made.json()) as { draftId: number };
  const applied = await request.post(`/api/rules/drafts/${draftId}/apply`, { data: { reason: 'e2e: someone else changed the rules' } });
  expect(applied.status()).toBe(200);
  return ((await applied.json()) as { changeSetId: number }).changeSetId;
}

/** Open the apply dialog once the impact is there. */
export async function openApplyDialog(page: Page): Promise<Locator> {
  const apply = page.getByRole('button', { name: 'Áp dụng thay đổi…' });
  await expect(apply).toBeEnabled({ timeout: 90_000 });
  await apply.click();
  return page.getByRole('dialog');
}
