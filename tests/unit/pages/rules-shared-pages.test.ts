// @vitest-environment jsdom
// The edit page of the shared settings and the way into it (rule import and editing phase 06): /rules/shared/<name>/edit with its own
// header and trail, the form of that group (all 8 render, axe has nothing serious), a 404 for a name that is no group, the Edit
// button in each of the 8 panels of /rules/shared, the loader. Seed rules, throwaway data dir.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { screen, within } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EditSharedUnitPage from '@/app/(pages)/rules/shared/[unit]/edit/page';
import RulesSharedPage from '@/app/(pages)/rules/shared/page';
import { loadSharedUnitEdit } from '@/components/features/rules-edit/shared-units/load-shared-unit-edit';
import { closeDb } from '@/lib/db/client';
import { REQUIRED_ODOO_FIELDS } from '@/lib/rules/standard/validate-shared-units';
import { SHARED_UNIT_NAMES } from '@/lib/rules/standard/schemas-shared';
import { renderPageUi, seriousViolations, setupVirtualViewport } from './render-helpers';

vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => h('img', { src, alt }) }));
vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));

setupVirtualViewport(1600);

let dataDir = '';
const savedEnv = { ...process.env };
beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-rules-shared-page-'));
  process.env.PDP_DATA_DIR = dataDir;
});
afterEach(() => {
  closeDb();
  fs.rmSync(dataDir, { recursive: true, force: true });
  process.env = { ...savedEnv };
});

const edit = async (unit: string) => EditSharedUnitPage({ params: Promise.resolve({ unit }) });

describe('the edit page', () => {
  it('has its own header: one h1, a description, the trail ending in the group (the crumb before it leads back to its panel); the form; no tab', async () => {
    const view = renderPageUi(h('div', null, await edit('thresholds')));
    expect(screen.getByRole('heading', { level: 1, name: 'Sửa cấu hình chung' })).toBeTruthy();
    expect(screen.getByText(/^Đổi giá trị dùng chung cho nhiều quy tắc\./)).toBeTruthy();
    const trail = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(trail).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Dashboard', '/'], ['Quy tắc', '/rules'], ['Cấu hình chung', '/rules/shared#shared-thresholds'],
    ]);
    expect(within(trail).getByText('Ngưỡng chung')).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Quy tắc' })).toBeNull();
    expect((screen.getByLabelText(/^SKU cũ tối đa/) as HTMLInputElement).value).toBe('5000');
    expect(screen.queryByRole('heading', { level: 2, name: /^Xóa/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Xem thay đổi' })).toBeTruthy();
    expect(await seriousViolations(view.container)).toEqual([]);
  }, 60_000);

  it.each(SHARED_UNIT_NAMES)('%s: the page renders its form and the decision of the group; no serious accessibility violation', async (unit) => {
    const view = renderPageUi(h('div', null, await edit(unit)));
    expect(screen.getByRole('form', { name: 'Biểu mẫu cấu hình chung' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Quyết định của nhóm' })).toBeTruthy();
    expect(await seriousViolations(view.container)).toEqual([]);
  }, 120_000);

  it('a name that is no group is the 404 (the page throws not-found)', async () => {
    await expect(async () => renderPageUi(h('div', null, await edit('no-such-group')))).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK|NEXT_NOT_FOUND/);
    await expect(async () => renderPageUi(h('div', null, await edit('__proto__')))).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK|NEXT_NOT_FOUND/);
  }, 60_000);
});

describe('the way in, from /rules/shared', () => {
  it('an Edit button in each of the 8 panels, named with the group', async () => {
    renderPageUi(h('div', null, await RulesSharedPage()));
    const links = screen.getAllByRole('link', { name: /^Sửa / });
    expect(links.map((a) => a.getAttribute('href'))).toEqual(SHARED_UNIT_NAMES.map((n) => `/rules/shared/${n}/edit`));
    expect(screen.getByRole('link', { name: 'Sửa Cột Odoo' }).textContent).toBe('Sửa');
  }, 60_000);
});

describe('loadSharedUnitEdit', () => {
  it('gives the unit, the schema fields, the Odoo field lists from the validator, who and today', async () => {
    const loaded = await loadSharedUnitEdit('odoo-columns');
    if (loaded.state !== 'ok') throw new Error('not ok');
    const { data } = loaded;
    expect((data.value as { columns: unknown[] }).columns).toHaveLength(25);
    expect(data.info.find((i) => i.path === 'columns[].header')?.required).toBe(true);
    expect(data.odoo.required).toEqual(REQUIRED_ODOO_FIELDS);
    expect(data.odoo.all).toHaveLength(25);
    expect(data.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isInteger(data.version)).toBe(true);
    expect(await loadSharedUnitEdit('thresholds', () => { throw new Error('boom'); })).toEqual({ state: 'error', message: 'boom' });
  }, 60_000);

  it('two reads do not share a value (the form changes its own copy)', async () => {
    const [a, b] = await Promise.all([loadSharedUnitEdit('naming'), loadSharedUnitEdit('naming')]);
    if (a.state !== 'ok' || b.state !== 'ok') throw new Error('not ok');
    expect(a.data.value).toEqual(b.data.value);
    expect(a.data.value).not.toBe(b.data.value);
  }, 60_000);
});
