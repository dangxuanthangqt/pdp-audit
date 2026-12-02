// What the history-and-undo spec needs beyond rules-import-files.ts: change sets made through the API the way a person's
// screens make them (an edit of one profile, an import of a file), the undo of one on the screen, and the way to put the
// rules back EXACTLY as a snapshot had them whatever the spec did. Not a spec.

import fs from 'node:fs';
import path from 'node:path';
import type { APIRequestContext, Page } from '@playwright/test';
import { expect } from './e2e-test';
import { exportedRules } from './rules-import-files';
import { awaitImpact } from './rules-import-page';
import { runInfo } from './run-info';
import { queryOne } from './test-database';

type Rules = Awaited<ReturnType<typeof exportedRules>>;

async function apply(request: APIRequestContext, made: Awaited<ReturnType<APIRequestContext['post']>>, reason: string): Promise<number> {
  const sent = await made.text();
  expect(made.status(), sent).toBe(201);
  const { draftId } = JSON.parse(sent) as { draftId: number };
  const applied = await request.post(`/api/rules/drafts/${draftId}/apply`, { data: { reason } });
  expect(applied.status(), await applied.text()).toBe(200);
  return ((await applied.json()) as { changeSetId: number }).changeSetId;
}

/** One edit of one profile through the API (what the edit page sends), applied with a reason; returns its change set. */
export async function editProfile(request: APIRequestContext, slug: string, change: (value: Record<string, unknown>) => void, reason: string): Promise<number> {
  const entry = (await exportedRules(request)).units.find((u) => u.unit === `product-types/${slug}`);
  if (!entry) throw new Error(`no profile ${slug}`);
  const value = structuredClone(entry.value);
  change(value);
  return apply(request, await request.post('/api/rules/drafts', { data: { unit: entry.unit, value } }), reason);
}

/** A rules file imported through the API (what the import screen sends), applied with a reason; returns its change set. */
export async function importFile(request: APIRequestContext, text: string, fileName: string, reason: string): Promise<number> {
  const made = await request.post('/api/rules/drafts', { multipart: { file: { name: fileName, mimeType: 'application/json', buffer: Buffer.from(text) } } });
  return apply(request, made, reason);
}

/**
 * Put the rules back as `snapshot` had them: every unit that differs (or exists now and not then) written back as ONE change
 * by "someone else" (a person's rules never end up different because a spec failed halfway). Nothing differs: nothing is written.
 */
export async function putRulesBack(request: APIRequestContext, snapshot: Rules): Promise<void> {
  const now = await exportedRules(request);
  const had = new Map(snapshot.units.map((u) => [u.unit, u.value]));
  const has = new Map(now.units.map((u) => [u.unit, u.value]));
  const units = [
    ...snapshot.units.filter((u) => JSON.stringify(has.get(u.unit)) !== JSON.stringify(u.value)).map((u) => ({ unit: u.unit, value: u.value })),
    ...now.units.filter((u) => !had.has(u.unit)).map((u) => ({ unit: u.unit, value: null })),
  ];
  if (units.length === 0) return;
  await apply(request, await request.post('/api/rules/drafts', { data: { units } }), 'e2e: put the rules back');
}

/** The file the apply of an undo reported as its backup must be on disk (the app backs up before it writes). */
export const backupFileExists = (name: string): boolean => fs.existsSync(path.join(runInfo().dataDir, 'backups', name));

/**
 * Walk the undo screen of change set `id` to the end: the draft is made on open, wait for the impact, open the dialog, give the
 * reason, confirm. Returns the backup the apply reported (the file name), read from the response the page got.
 */
export async function undoOnScreen(page: Page, id: number, reason: string): Promise<string | null> {
  await page.goto(`/rules/history/${id}/undo`);
  await expect(page.getByRole('heading', { level: 1, name: `Hoàn tác lần #${id}` })).toBeVisible();
  await awaitImpact(page);
  const open = page.getByRole('button', { name: 'Hoàn tác…' });
  await expect(open).toBeEnabled();
  await open.click();
  const dialog = page.getByRole('dialog', { name: `Hoàn tác lần #${id}?` });
  await dialog.getByRole('textbox', { name: 'Lý do hoàn tác' }).fill(reason);
  const response = page.waitForResponse((r) => r.url().endsWith('/apply') && r.request().method() === 'POST');
  await dialog.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  const body = (await (await response).json()) as { backup: string | null };
  await expect(page.getByText(`Đã hoàn tác lần #${id}`)).toBeVisible();
  return body.backup;
}

/** A change of a profile's value: one more line in its notes (the smallest edit that is a real change). */
export const note = (text: string) => (value: Record<string, unknown>) => {
  value.notes = [...((value.notes as string[] | undefined) ?? []), text];
};

/** How many change sets of one source the History holds. */
export const sourceCount = (source: string): number => queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM rule_change_sets WHERE source = ?', source)?.n ?? 0;
