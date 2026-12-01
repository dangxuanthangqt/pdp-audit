// @vitest-environment jsdom
// The 4 Rules pages (UI plan 261201-1558 phase 10) on a throwaway data dir and the imported Python copies: the shared
// tabs, the anchors every view-model link points at, the expanded product type, the history page blocks (new Odoo
// values, Python source) and the banner of each rules state. Read only: no text box, no form that writes.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { screen, within } from '@testing-library/react';
import { createElement as h, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeDb } from '@/lib/db/client';
import { LEGACY_RULE_COPIES } from '@/lib/rules/legacy/legacy-rule-copies';
import { rulesImportBlock } from '@/lib/rules/import/rules-import-status';
import { setDefaultRuleSourceForTests } from '@/lib/rules/sources/default-rule-source';
import RulesPage from '@/app/(pages)/rules/page';
import RulesCatalogPage from '@/app/(pages)/rules/catalog/page';
import RulesSharedPage from '@/app/(pages)/rules/shared/page';
import RulesHistoryPage from '@/app/(pages)/rules/history/page';
import { RulesStateBanner } from '@/components/features/rules-reports/rules-state-banner';
import { brokenThresholdsSource } from '../../fixtures/rules-standard/broken-unit';
import { importedRuleSource } from '../../helpers/use-imported-rule-source';
import { currentSearch } from './navigation-mock';
import { renderPageUi, seriousViolations, setupVirtualViewport } from './render-helpers';

vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => h('img', { src, alt }) }));
vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));

setupVirtualViewport(1600);

const mounted = (node: ReactNode) => renderPageUi(h('div', null, node));
const params = (p: Record<string, string> = {}) => ({ searchParams: Promise.resolve(p) });
const noViolations = async (container: HTMLElement) => expect(await seriousViolations(container)).toEqual([]);
const TABS = ['Hồ sơ sản phẩm', 'Danh mục quy tắc', 'Cấu hình chung', 'Lịch sử'];

function expectTabs(current: string) {
  const nav = screen.getByRole('navigation', { name: 'Quy tắc' });
  const links = within(nav).getAllByRole('link');
  expect(links.map((l) => l.textContent)).toEqual(TABS);
  expect(links.filter((l) => l.getAttribute('aria-current') === 'page').map((l) => l.textContent)).toEqual([current]);
}

let dataDir = '';
const savedEnv = { ...process.env };
beforeEach(() => {
  currentSearch.value = '';
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-rules-pages-'));
  process.env.PDP_DATA_DIR = dataDir;
});
afterEach(() => {
  closeDb();
  fs.rmSync(dataDir, { recursive: true, force: true });
  process.env = { ...savedEnv };
});

describe('Rules pages', () => {
  it('/rules: tabs, one anchored row per product type, the expanded Lovepop Card Pack, no YAML wording', async () => {
    const view = mounted(await RulesPage(params()));
    expect(screen.getByRole('heading', { level: 1, name: 'Quy tắc' })).toBeTruthy();
    expectTabs('Hồ sơ sản phẩm');
    expect(view.container.querySelectorAll('tbody[id]')).toHaveLength(72);
    expect(view.container.textContent).not.toMatch(/file YAML/i); // the header no longer speaks of YAML files (rule data may name a .yaml source)
    const row = view.container.querySelector('#lovepop-card-pack')!;
    expect(row).toBeTruthy();
    const pack = within(row as HTMLElement);
    expect(pack.getByText('Pop-Up Card 3-Pack')).toBeTruthy();
    expect(pack.getAllByText('$34').length).toBeGreaterThan(0);
    expect(pack.getAllByText('$41').length).toBeGreaterThan(0);
    expect(pack.getAllByText('Chưa xác nhận').length).toBeGreaterThan(0);
    expect(pack.getByText(/Vi · 2026-11-12/)).toBeTruthy();
    expect(pack.getByRole('link', { name: 'PRICE-REF-PACK' }).getAttribute('href')).toBe('/rules/catalog#PRICE-REF-PACK');
    expect(pack.getByRole('link', { name: 'pack' }).getAttribute('href')).toBe('/rules/shared#shared-naming--pattern_sets');
    expect(pack.getByRole('link', { name: /Xem lịch sử của hồ sơ này/ }).getAttribute('href')).toBe('/rules/history?unit=product-types%2Flovepop-card-pack');
    expect(screen.queryByRole('textbox')).toBeNull();
  }, 60_000);

  it('/rules: the group tab and the filters from the URL keep only matching rows; nothing matches → empty state', async () => {
    const view = mounted(await RulesPage(params({ group: 'pack-bundle' })));
    expect(view.container.querySelectorAll('tbody[id]')).toHaveLength(12);
    const groups = screen.getByRole('navigation', { name: 'Lọc theo nhóm' });
    expect(within(groups).getByRole('link', { current: 'page' }).textContent).toMatch(/^Pack \/ bundle/);
    view.unmount();
    mounted(await RulesPage(params({ q: 'no such configuration' })));
    expect(screen.getByText('Không có hồ sơ khớp bộ lọc')).toBeTruthy();
  }, 60_000);

  it('/rules passes axe', async () => {
    const view = mounted(await RulesPage(params({ group: 'pack-bundle' })));
    await noViolations(view.container);
  }, 60_000);

  it('/rules/catalog: anchored rules, params link to their shared key', async () => {
    const view = mounted(await RulesCatalogPage());
    expectTabs('Danh mục quy tắc');
    expect(view.container.querySelector('#PRICE-REF-PACK')).toBeTruthy();
    const gap = within(view.container.querySelector('#SEASON-GAP') as HTMLElement);
    expect(gap.getByRole('link', { name: 'shared:seasons.occasions' }).getAttribute('href')).toBe('/rules/shared#shared-seasons--occasions');
    await noViolations(view.container);
  }, 60_000);

  it('/rules/shared: the 8 shared units and their keys are anchored, occasions keep their stored order', async () => {
    const view = mounted(await RulesSharedPage());
    expectTabs('Cấu hình chung');
    for (const unit of ['thresholds', 'title-keywords', 'naming', 'spelling', 'recipients', 'odoo-columns', 'seasons', 'collection-children']) {
      expect(view.container.querySelector(`#shared-${unit}`), unit).toBeTruthy();
    }
    const occasions = view.container.querySelector('#shared-seasons--occasions') as HTMLElement;
    const firstKeys = within(occasions).getAllByRole('rowheader').slice(0, 4).map((c) => c.textContent);
    expect(firstKeys).toEqual(['Thanksgiving', 'Hanukkah', 'Christmas', 'Kwanzaa']);
    await noViolations(view.container);
  }, 60_000);

  it('/rules/history: change sets, current problems, new Odoo values and the 9 Python copies, read only', async () => {
    const view = mounted(await RulesHistoryPage(params()));
    expectTabs('Lịch sử');
    expect(screen.getByText('Chưa có thay đổi nào')).toBeTruthy();
    expect(view.container.querySelector('#unknown-odoo-values')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: /Giá trị Odoo mới/ })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: /^File quy tắc gốc \(chỉ xem\)/ })).toBeTruthy();
    expect(screen.getAllByText('Hợp lệ')).toHaveLength(Object.keys(LEGACY_RULE_COPIES).length);
    expect(screen.getByLabelText('Nội dung rules/retail_prices.yaml (chỉ đọc)').textContent).toContain('configurations');
    expect(screen.queryByRole('textbox')).toBeNull();
    await noViolations(view.container);
  }, 60_000);

  it('/rules/history: a filter that is not valid is dropped and said', async () => {
    mounted(await RulesHistoryPage(params({ unit: 'product-types/nope', page: 'x' })));
    expect(screen.getByText('Đã bỏ bộ lọc không hợp lệ')).toBeTruthy();
  }, 60_000);

  it('a broken rule unit shows the invalid banner on the Rules page instead of throwing', async () => {
    setDefaultRuleSourceForTests(() => brokenThresholdsSource());
    try {
      mounted(await RulesPage(params()));
      expect(screen.getByText('Quy tắc đang có lỗi, quét và kiểm tra tạm dừng')).toBeTruthy();
      expect(screen.getByLabelText('Chi tiết lỗi').textContent).toMatch(/shared\/thresholds › /);
    } finally {
      setDefaultRuleSourceForTests(importedRuleSource);
    }
  }, 60_000);
});

describe('Rules state banner', () => {
  const technical = ['rules: Rules import failed: boom (developer: fix it, then run npm run rules:sync)'];

  it('stale: the fixed sentence, the technical line to copy', () => {
    mounted(h(RulesStateBanner, { state: { state: 'stale', messageCode: 'RULES_STALE', technical, version: '1' } }));
    expect(screen.getByText('Đang hiện quy tắc tốt gần nhất, kiểm tra tạm dừng')).toBeTruthy();
    expect(screen.getByText(rulesImportBlock('RULES_STALE', '').message)).toBeTruthy();
    expect(screen.getByLabelText('Chi tiết lỗi').textContent).toBe(technical[0]);
  });

  it('empty: its own title and sentence', () => {
    mounted(h(RulesStateBanner, { state: { state: 'empty', messageCode: 'RULES_EMPTY', technical, version: '0' } }));
    expect(screen.getByText('Chưa có quy tắc')).toBeTruthy();
    expect(screen.getByText(rulesImportBlock('RULES_EMPTY', '').message)).toBeTruthy();
  });

  it('invalid: the existing rule problem notice; ok: nothing', () => {
    const view = mounted(h(RulesStateBanner, { state: { state: 'invalid', messageCode: null, technical, version: '1' } }));
    expect(screen.getByText('Quy tắc đang có lỗi, quét và kiểm tra tạm dừng')).toBeTruthy();
    view.unmount();
    const okView = mounted(h(RulesStateBanner, { state: { state: 'ok', messageCode: null, technical: [], version: '1' } }));
    expect(okView.container.textContent).toBe('');
  });
});
