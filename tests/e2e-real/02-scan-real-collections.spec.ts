// Real data, real lovepop.com: scan the 1-2 small collections the setup picked and check what must hold whatever the
// site answers (structure, not values). One scan per test, in order, read-only towards the site (GET only, ~2 requests/s).

import { nowIso } from '@/lib/db/time';
import { dashboardReadModel, collectionReadModel } from '../e2e/support/read-models';
import { expect, test } from './support/real-e2e-test';
import { runScanJob, scanTimeoutMs } from './support/real-scan-job';
import { lastScannedAt, membersOf, scanResultProblems } from './support/scan-result-invariants';

test.describe.configure({ mode: 'serial' });

const startedAtByHandle = new Map<string, string>();

test.describe('scan the target collections', { tag: '@network' }, () => {
  test.beforeEach(({ targets }) => {
    expect(targets.length, 'the setup picks 1-2 target collections').toBeGreaterThan(0);
  });

  for (const index of [0, 1]) {
    test(`target ${index + 1}: the scan ends Hoàn tất and leaves consistent results`, async ({ page, request, run, targets }, testInfo) => {
      const target = targets[index];
      test.skip(!target, `only ${targets.length} target collection(s) this run`);
      if (!target) return;
      testInfo.setTimeout(scanTimeoutMs());

      const startedAt = nowIso();
      startedAtByHandle.set(target.handle, startedAt);
      const { job, panelText } = await runScanJob(page, request, run, target.handle);

      expect(job.status).toBe('done');
      expect((lastScannedAt(target.handle) ?? '') >= startedAt, 'collections.last_scanned_at is set by the scan').toBe(true);

      const members = membersOf(target.handle);
      expect(members.length, `the scan of ${target.handle} stored its products`).toBeGreaterThan(0);
      expect(scanResultProblems(target.handle, startedAt)).toEqual([]);

      const view = await collectionReadModel(request, target.handle);
      expect(view.total).toBe(members.length);
      expect(view.products.map((p) => p.handle)).toEqual(members.map((m) => m.handle));

      await expect(page.getByText(`Đang hiện ${view.shown_count} / ${view.total} sản phẩm`)).toBeVisible();
      expect(panelText).toMatch(new RegExp(`^Hoàn tất( · ${members.length}/${members.length})?$`));

      const result = job.result as { storefront_requests?: number } | null;
      await testInfo.attach('scan-load.json', {
        body: JSON.stringify({ collection: target.handle, products: members.length, storefront_requests: result?.storefront_requests ?? null }, null, 2),
        contentType: 'application/json',
      });
    });
  }

  test('the dashboard read model and the scanned-collections list show the collections just scanned', async ({ page, targets }) => {
    const scanned = targets.filter((t) => startedAtByHandle.has(t.handle));
    test.skip(scanned.length === 0, 'no scan ran in this run');
    const d = await dashboardReadModel();
    for (const t of scanned) {
      const row = d.collections.find((c) => c.handle === t.handle);
      expect(row, `${t.handle} on the dashboard read model`).toBeTruthy();
      expect(row?.scanned).toBe(true);
      expect((row?.last_scanned_at ?? '') >= startedAtByHandle.get(t.handle)!, `${t.handle} last_scanned_at is new`).toBe(true);
    }
    await page.goto('/collections?scanned=1');
    for (const t of scanned) await expect(page.locator(`a[href^="/collections/${t.handle}"]`).first(), t.handle).toBeVisible();
  });
});
