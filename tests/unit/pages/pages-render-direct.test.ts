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
import { closeDb, getDbHandle } from '@/lib/db/client';
import ReportsPage from '@/app/(pages)/reports/page';
import RulesPage from '@/app/(pages)/rules/page';
import SettingsPage from '@/app/(pages)/settings/page';
import SourcesPage from '@/app/(pages)/sources/page';
import { currentSearch } from './navigation-mock';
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
    expect(screen.getByRole('heading', { level: 1, name: 'Nguồn dữ liệu · Jobs' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Chọn file .xlsx' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Làm mới catalog' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Kiểm tra truy cập/ })).toBeTruthy();
    expect(screen.getByText('Chưa có job nào. Bấm một nút ở trên để bắt đầu.')).toBeTruthy();
    expect(screen.getByText('Chưa có lần bị chặn nào.')).toBeTruthy();
    expect(screen.queryByText(/đã chặn \d+ lần/)).toBeNull();
    await noViolations(view.container);
  });

  it('Rules: nine files, read only, with the YAML text', async () => {
    const view = mounted(await RulesPage());
    expect(screen.getAllByText('Hợp lệ')).toHaveLength(9);
    expect(screen.getByLabelText('Nội dung rules/retail_prices.yaml (chỉ đọc)').textContent).toContain('configurations');
    expect(screen.queryByRole('textbox')).toBeNull();
    await noViolations(view.container);
  });

  it('Reports: export form builds the download link from the choices; "rule wrong" list is empty at first', async () => {
    const view = mounted(await ReportsPage());
    expect(screen.getByRole('link', { name: 'Tải Excel' }).getAttribute('href')).toBe('/api/export');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Chỉ sản phẩm có vấn đề' }));
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Kết quả' }), 'FAIL');
    expect(screen.getByRole('link', { name: 'Tải Excel' }).getAttribute('href')).toBe('/api/export?issues=1&status=FAIL');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Phạm vi' }), 'season');
    expect(screen.queryByRole('link', { name: 'Tải Excel' })).toBeNull(); // pick a season first
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Mùa' }), 'christmas');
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

  it('a broken rule file is shown (not thrown) and scan buttons are disabled with the reason', async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-rules-page-'));
    try {
      for (const dir of ['rules', 'config']) fs.cpSync(path.join(process.cwd(), dir), path.join(root, dir), { recursive: true });
      fs.appendFileSync(path.join(root, 'config', 'settings.yaml'), '\nold_sku_maxx: 1\n');
      getDbHandle(); // open (and migrate) the database from the real project root first
      vi.spyOn(process, 'cwd').mockReturnValue(root);
      mounted(await SourcesPage());
      expect(screen.getByText('File luật hoặc cấu hình bị sai định dạng')).toBeTruthy();
      expect(screen.getByLabelText('Chi tiết lỗi').textContent).toMatch(/^config\/settings\.yaml: /);
      expect(screen.getByRole('button', { name: 'Làm mới catalog' })).toHaveProperty('disabled', true);
      expect(screen.getByRole('button', { name: 'Quét' })).toHaveProperty('disabled', true);
    } finally {
      vi.restoreAllMocks();
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
