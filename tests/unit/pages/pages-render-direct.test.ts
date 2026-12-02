// @vitest-environment jsdom
// Pages that read tables and files the app owns (sources, rules, reports, settings), on a throwaway data dir, plus the
// invalid-rules notice. Checks the text the team expects, the states, axe and that no secret value is rendered.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeDb } from '@/lib/db/client';
import { setDefaultRuleSourceForTests } from '@/lib/rules/sources/default-rule-source';
import ReportsPage from '@/app/(pages)/reports/page';
import RulesPage from '@/app/(pages)/rules/page';
import SettingsPage from '@/app/(pages)/settings/page';
import SourcesPage from '@/app/(pages)/sources/page';
import { brokenThresholdsSource } from '../../fixtures/rules-standard/broken-unit';
import { importedRuleSource } from '../../helpers/use-imported-rule-source';
import { currentSearch } from './navigation-mock';
import { pickComboboxOption } from '../ui/helpers';
import { renderPageUi, seriousViolations, setupVirtualViewport } from './render-helpers';

vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => h('img', { src, alt }) }));
vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));

setupVirtualViewport(1600);

const mounted = (node: ReactNode) => renderPageUi(h('div', null, node));
const noViolations = async (container: HTMLElement) => expect(await seriousViolations(container)).toEqual([]);

let dataDir = '';
const savedEnv = { ...process.env };
beforeEach(() => {
  currentSearch.value = '';
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-pages-render-'));
  process.env.PDP_DATA_DIR = dataDir;
});
afterEach(() => {
  closeDb();
  fs.rmSync(dataDir, { recursive: true, force: true });
  process.env = { ...savedEnv };
});

describe('Pages that read tables and files directly', () => {
  it('Sources: upload, job buttons, empty histories and no 429 banner on a fresh install', async () => {
    const view = mounted(await SourcesPage());
    expect(screen.getByRole('heading', { level: 1, name: 'Nguồn dữ liệu · Lần chạy' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Chọn file .xlsx' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Làm mới sản phẩm trên site' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Kiểm tra truy cập/ })).toBeTruthy();
    expect(screen.getByText('Chưa có lần chạy nào. Bấm một nút ở trên để bắt đầu.')).toBeTruthy();
    expect(screen.getByText('Chưa có lần bị chặn nào.')).toBeTruthy();
    expect(screen.queryByText(/đã chặn \d+ lần/)).toBeNull();
    await noViolations(view.container);
  });

  it('Rules: the product types of one group, read only (the history is on /rules/history: rules-standard-pages.test.ts)', async () => {
    const view = mounted(await RulesPage({ searchParams: Promise.resolve({ group: 'floral' }) }));
    expect(screen.getByRole('heading', { level: 1, name: 'Quy tắc' })).toBeTruthy();
    expect(view.container.querySelectorAll('tbody[id]')).toHaveLength(9);
    expect(screen.queryByRole('textbox')).toBeNull();
    await noViolations(view.container);
  }, 60_000);

  it('Reports: export form builds the download link from the choices; "rule wrong" list is empty at first', async () => {
    const view = mounted(await ReportsPage());
    expect(screen.getByRole('link', { name: 'Tải Excel' }).getAttribute('href')).toBe('/api/export');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Chỉ sản phẩm có vấn đề' }));
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Kết quả' }), 'FAIL');
    expect(screen.getByRole('link', { name: 'Tải Excel' }).getAttribute('href')).toBe('/api/export?issues=1&status=FAIL');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Phạm vi' }), 'season');
    expect(screen.queryByRole('link', { name: 'Tải Excel' })).toBeNull(); // pick a season first
    // Nothing picked yet: the button shows the muted placeholder, not a "Chọn mùa…" option in foreground colour.
    const seasonButton = screen.getByRole('combobox', { name: 'Mùa' });
    expect(seasonButton.textContent).toBe('Chọn mùa…');
    expect(seasonButton.querySelector('span')?.className).toContain('text-muted-foreground');
    await pickComboboxOption(userEvent.setup(), 'Mùa', 'Christmas');
    expect(screen.getByRole('link', { name: 'Tải Excel' }).getAttribute('href')).toBe('/api/export?season=christmas&issues=1&status=FAIL');
    expect(screen.getByText(/Chưa ai báo quy tắc sai/)).toBeTruthy();
    await noViolations(view.container);
  });

  it('Settings: read only, secret header shows a state and never a value', async () => {
    process.env.CF_SECRET_HEADER_NAME = 'X-Bypass';
    process.env.CF_SECRET_HEADER_VALUE = 'never-show-this-value';
    const view = mounted(await SettingsPage());
    expect(screen.getByText('Đã cấu hình')).toBeTruthy();
    expect(view.container.textContent).not.toContain('never-show-this-value');
    expect(screen.getByText('default_code')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
    await noViolations(view.container);
  });

  it('a broken rule unit is shown (not thrown) and scan buttons are disabled with the reason', async () => {
    const source = brokenThresholdsSource();
    setDefaultRuleSourceForTests(() => source);
    try {
      mounted(await SourcesPage());
      expect(screen.getByText('Quy tắc đang có lỗi, việc kiểm tra tạm dừng')).toBeTruthy();
      expect(screen.getByLabelText('Chi tiết lỗi').textContent).toMatch(/^shared\/thresholds › /);
      expect(screen.getByRole('button', { name: 'Làm mới sản phẩm trên site' })).toHaveProperty('disabled', true);
      expect(screen.getByRole('button', { name: 'Kiểm tra' })).toHaveProperty('disabled', true);
    } finally {
      setDefaultRuleSourceForTests(importedRuleSource);
    }
  });

});
