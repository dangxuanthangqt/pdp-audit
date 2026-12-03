// Real data, no network: the most important rules flow on a real profile and a real product. A product with a PASS price gets
// its profile's non-license price lowered to $1 through the edit form (impact shown, reason asked, change set written); the
// "check" job (stored data only) makes its price FAIL and the product page offers "Sửa quy tắc này"; undoing the change set from
// the History restores the rules text byte for byte, and one more check gives the product its old result back.
// Choice of rule (docs/business-rules/PRICING_RULES.md §2): a price lower than the site's is always FAIL, old SKU or not, so
// $1 flips any PASS non-licensed product with no title variant, whatever the real prices are. Nothing is hard-coded.
// The rules are put back in `finally` whatever happens; the database is a throw-away copy anyway.

import { changeSets, currentRulesText, exportedRules } from '../e2e/support/rules-import-files';
import { openApplyDialog, openEdit, ownNonLicense } from '../e2e/support/rules-profile-page';
import { putRulesBack, undoOnScreen } from '../e2e/support/rules-undo-files';
import { queryOne } from '../e2e/support/test-database';
import { NEW_PRICE, pickRuleTarget } from './support/pick-rule-target-product';
import { expect, test } from './support/real-e2e-test';
import { awaitRealImpact, runCheckJob } from './support/real-rules-impact';
import { touchedProducts } from './support/touched-products';

const REASON = 'e2e thật: hạ giá non-license để thử luồng sửa quy tắc';
const UNDO_REASON = 'e2e thật: hoàn tác thử';

const priceRow = (handle: string) =>
  queryOne<{ status: string; site_value: string | null; rule_text: string | null }>(
    "SELECT status, site_value, rule_text FROM check_results WHERE handle = ? AND check_item = 'price'", handle);

test('a rule change flips a real product, the History undo restores it', async ({ page, request, run, targets }) => {
  test.setTimeout(900_000);
  const target = await pickRuleTarget(request, targets.map((t) => t.handle), touchedProducts(run));
  test.skip(!target, 'no scanned product has a PASS price with a plain non-license rule (scan first, or name collections with E2E_REAL_COLLECTIONS)');
  if (!target) return;

  const rulesBefore = await currentRulesText(request);
  const snapshot = await exportedRules(request);
  const lastSet = changeSets().at(-1)?.id ?? 0;
  try {
    // 1. Edit the profile's own non-license price in the form, see the impact, give a reason, apply.
    await openEdit(page, target.slug);
    await ownNonLicense(page).fill(String(NEW_PRICE));
    await page.getByRole('button', { name: 'Xem thay đổi' }).click();
    const impactStart = Date.now();
    expect(await awaitRealImpact(page), 'the preview counts at least the product that is about to change').toBeGreaterThanOrEqual(1);
    await test.info().attach('impact-seconds.txt', { body: String(Math.round((Date.now() - impactStart) / 1000)), contentType: 'text/plain' });
    const dialog = await openApplyDialog(page);
    await dialog.getByRole('textbox', { name: 'Lý do thay đổi' }).fill(REASON);
    await dialog.getByRole('button', { name: 'Áp dụng', exact: true }).click();
    await expect(page.getByText('Đã lưu hồ sơ')).toBeVisible();

    // 2. Exactly one change set, in the History.
    const made = changeSets().filter((c) => c.id > lastSet);
    expect(made).toHaveLength(1);
    expect(made[0]).toMatchObject({ source: 'ui', reason: REASON });
    expect(await currentRulesText(request)).not.toBe(rulesBefore);
    await page.goto(`/rules/history?set=${made[0]!.id}`);
    await expect(page.getByText(`Lần #${made[0]!.id} đã đổi 1 đơn vị (1 mục).`)).toBeVisible();

    // 3. The check job (stored data) turns the product's price into a failure; its page offers the edit chip.
    await runCheckJob(page, request, target.collection);
    expect(priceRow(target.handle)?.status, 'the lower price makes the price check fail').toBe('FAIL');
    await page.goto(`/products/${encodeURIComponent(target.handle)}`);
    // The chip sits on the "Price" row and again on the "Odoo original price" row: both lead to the same form.
    const chips = page.getByRole('link', { name: `Sửa quy tắc này: Giá của ${target.configuration}` });
    const editHref = `/rules/product-types/${target.slug}/edit?field=price`;
    await expect(chips.first()).toHaveAttribute('href', editHref);
    for (const chip of await chips.all()) await expect(chip).toHaveAttribute('href', editHref);

    // 4. Undo from the History screen: the rules text is exactly as before; an undo change set was written.
    await undoOnScreen(page, made[0]!.id, UNDO_REASON);
    expect(changeSets().at(-1)).toMatchObject({ source: 'undo', source_ref: `undo:${made[0]!.id}`, reason: UNDO_REASON });
    expect(await currentRulesText(request)).toBe(rulesBefore);

    // 5. One more check gives the product its old result back.
    await runCheckJob(page, request, target.collection);
    expect(priceRow(target.handle)).toEqual(target.before);
  } finally {
    await putRulesBack(request, snapshot);
  }
  expect(await currentRulesText(request)).toBe(rulesBefore);
});
