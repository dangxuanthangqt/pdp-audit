// @vitest-environment jsdom
// /rules/import (rule import and editing phase 04) as a page: its own header (not a fifth tab), the trail back to the Rules
// pages, the four steps, and the state banner of the rules (an empty or broken set of rules must still be importable).
// Also the two buttons at the top of /rules. Throwaway data dir and the seed of the rules, as rules-standard-pages.test.ts.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { screen, within } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RulesImportPage from '@/app/(pages)/rules/import/page';
import RulesPage from '@/app/(pages)/rules/page';
import { loadRulesState } from '@/components/features/rules-edit/load-rules-state';
import { closeDb } from '@/lib/db/client';
import { setDefaultRuleSourceForTests } from '@/lib/rules/sources/default-rule-source';
import { brokenThresholdsSource } from '../../fixtures/rules-standard/broken-unit';
import { importedRuleSource } from '../../helpers/use-imported-rule-source';
import { renderPageUi, seriousViolations, setupVirtualViewport } from './render-helpers';

vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => h('img', { src, alt }) }));
vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));

setupVirtualViewport(1600);

let dataDir = '';
const savedEnv = { ...process.env };
beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-rules-import-page-'));
  process.env.PDP_DATA_DIR = dataDir;
});
afterEach(() => {
  closeDb();
  fs.rmSync(dataDir, { recursive: true, force: true });
  process.env = { ...savedEnv };
});

describe('/rules/import', () => {
  it('has its own header with the trail, one h1, a description, and the four steps; no tab of the Rules pages', async () => {
    const view = renderPageUi(h('div', null, await RulesImportPage()));
    expect(screen.getByRole('heading', { level: 1, name: 'Nhập tệp quy tắc' })).toBeTruthy();
    expect(screen.getByText(/Đổi nhiều quy tắc một lần bằng tệp\./)).toBeTruthy();
    const trail = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(trail).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual([['Dashboard', '/'], ['Quy tắc', '/rules']]);
    expect(within(trail).getByText('Nhập tệp quy tắc')).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Quy tắc' })).toBeNull();
    expect(within(screen.getByRole('list', { name: 'Các bước nhập tệp quy tắc' })).getAllByRole('listitem')).toHaveLength(4);
    expect(await seriousViolations(view.container)).toEqual([]);
  }, 60_000);

  it('a broken rule unit shows the banner and the flow stays usable: importing is the way out', async () => {
    setDefaultRuleSourceForTests(() => brokenThresholdsSource());
    try {
      renderPageUi(h('div', null, await RulesImportPage()));
      expect(screen.getByText('Quy tắc đang có lỗi, quét và kiểm tra tạm dừng')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Chọn tệp' }).hasAttribute('disabled')).toBe(false);
    } finally {
      setDefaultRuleSourceForTests(importedRuleSource);
    }
  }, 60_000);

  it('a rules read that throws is the load problem, not a white page', async () => {
    const loaded = await loadRulesState(() => {
      throw new Error('boom');
    });
    expect(loaded).toEqual({ state: 'error', message: 'boom' });
  });
});

describe('/rules header', () => {
  it('has the import button (main) and the download of the rules in use, nothing else, and the page no longer says read only', async () => {
    renderPageUi(h('div', null, await RulesPage({ searchParams: Promise.resolve({}) })));
    const scope = screen;
    expect(scope.getByRole('link', { name: 'Nhập tệp quy tắc' }).getAttribute('href')).toBe('/rules/import');
    const download = scope.getByRole('link', { name: 'Tải bộ quy tắc hiện tại' });
    expect(download.getAttribute('href')).toBe('/api/rules/export');
    expect(download.hasAttribute('download')).toBe(true);
    expect(scope.queryByRole('link', { name: 'Tải lược đồ' })).toBeNull();
    expect(screen.getByText(/Đổi một hồ sơ thì bấm Sửa trong dòng của nó, đổi nhiều quy tắc thì nhập tệp/)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/chỉ xem/);
  }, 60_000);
});
