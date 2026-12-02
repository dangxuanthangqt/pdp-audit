// /rules/import, the refusals and the accessibility (rule import and editing, phase 04). Read only: nothing here changes the rules.
//   1. invalid file   refused in the browser (type, empty, 2 MB) without a request; a refused file: sentence, place, copy, report, no apply
//   2. axe + 375 px   the start, the errors, the review and the dialog, serious/critical = 0; no sideways scroll at 375 px
// Sorts after rules-browser.spec.ts like rules-import.spec.ts (the specs that read the rules run first).

import { expect, test } from './support/e2e-test';
import { countOf, invalidFile, validPartialFile } from './support/rules-import-files';
import {
  awaitImpact, CARD_PATH, draftRequests, IMPACT_SPEC_TIMEOUT_MS, json, noSidewaysScroll, pickerAlert, seriousViolations, settled, step,
} from './support/rules-import-page';

test.describe.configure({ timeout: IMPACT_SPEC_TIMEOUT_MS });

test('invalid file: refused in the browser without a request; a refused file shows its errors, copy and report, and nothing to apply', async ({ page, request, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const sets = countOf('rule_change_sets');
  const drafts = countOf('rule_drafts');
  await page.goto('/rules/import');
  const requests = draftRequests(page);
  const picker = page.getByLabel('Tệp quy tắc .json');
  const submit = page.getByRole('button', { name: 'Kiểm tra tệp' });

  await picker.setInputFiles({ name: 'rules.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
  await expect(pickerAlert(page)).toHaveText('Chỉ nhận tệp .json.');
  await picker.setInputFiles({ name: 'empty.json', mimeType: 'application/json', buffer: Buffer.alloc(0) });
  await expect(pickerAlert(page)).toHaveText('Tệp trống.');
  await picker.setInputFiles({ name: 'big.json', mimeType: 'application/json', buffer: Buffer.alloc(2 * 1024 * 1024 + 1, 'a') });
  await expect(pickerAlert(page)).toHaveText('Tệp lớn hơn 2 MB nên không nhận.');
  await expect(submit).toBeDisabled();
  expect(requests).toEqual([]);

  await picker.setInputFiles(json('e2e-invalid.json', await invalidFile(request)));
  await expect(pickerAlert(page)).toHaveCount(0);
  await submit.click();

  const summary = page.getByText(/^Tệp có 1 lỗi nên chưa nhập gì\./);
  await expect(summary).toBeFocused();
  await expect(step(page, 2)).toContainText('1 lỗi');
  await expect(page.getByText('Giá trị không nằm trong danh sách cho phép.')).toBeVisible();
  await expect(page.getByText(`${CARD_PATH} › group`, { exact: true })).toBeVisible();
  await expect(page.getByText(/Trong tệp: units\[0\]\.value\.group/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Áp dụng/ })).toHaveCount(0);
  await expect(step(page, 3)).toContainText('Chưa tới bước này');

  await page.getByRole('button', { name: /^Sao chép dòng kỹ thuật của lỗi tại/ }).click();
  await expect(page.getByText('Đã sao chép')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(`${CARD_PATH} › group`);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải báo cáo lỗi' }).click();
  const saved = await download;
  expect(saved.suggestedFilename()).toBe('bao-cao-loi-e2e-invalid.txt');
  const report = await (async () => {
    const stream = await saved.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks).toString('utf8');
  })();
  expect(report).toContain('Tệp: e2e-invalid.json');
  expect(report).toMatch(/sha256: [0-9a-f]{64}/);
  expect(report).toContain(`Chỗ lỗi: ${CARD_PATH} › group`);
  expect(report).toContain('Dòng kỹ thuật: ');

  // The refusal wrote nothing: no change set, no draft.
  expect(countOf('rule_change_sets')).toBe(sets);
  expect(countOf('rule_drafts')).toBe(drafts);
});

test('axe finds nothing serious or critical at the start, on the errors, on the review and in the dialog; 375 px has no sideways scroll', async ({ page, request }) => {
  await page.goto('/rules/import');
  expect(await seriousViolations(page)).toEqual([]);

  await page.getByLabel('Tệp quy tắc .json').setInputFiles(json('e2e-invalid.json', await invalidFile(request)));
  await page.getByRole('button', { name: 'Kiểm tra tệp' }).click();
  await expect(page.getByText(/^Tệp có 1 lỗi/)).toBeFocused();
  expect(await seriousViolations(page)).toEqual([]);
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await noSidewaysScroll(page), 'errors at 375 px').toBe(true);
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.getByLabel('Tệp quy tắc .json').setInputFiles(json('e2e-valid.json', await validPartialFile(request)));
  await page.getByRole('button', { name: 'Kiểm tra tệp' }).click();
  await expect(page.getByText('Đã kiểm tra: 1 đơn vị đổi.')).toBeFocused();
  await awaitImpact(page);
  expect(await seriousViolations(page)).toEqual([]);
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await noSidewaysScroll(page), 'review at 375 px').toBe(true);

  await page.getByRole('button', { name: 'Áp dụng thay đổi…' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await settled(page);
  expect(await seriousViolations(page)).toEqual([]);
  expect(await noSidewaysScroll(page), 'dialog at 375 px').toBe(true);

  // Leave nothing open on the server: close the dialog and discard the file.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Bỏ tệp này' }).click();
  await expect(step(page, 1)).toContainText('Chưa chọn tệp');
});
