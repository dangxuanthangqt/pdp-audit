// @vitest-environment jsdom
// The two profile pages and the way into them (rule import and editing phase 05): /rules/product-types/<code>/edit and
// /new with their own header and trail, the form for the real profile, a 404 for a code or a `from` that is no profile, the
// buttons Edit / Duplicate in the row detail (no Delete there), Add product type above the table. Seed rules, throwaway data dir.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { screen, within } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EditProfilePage from '@/app/(pages)/rules/product-types/[slug]/edit/page';
import NewProfilePage from '@/app/(pages)/rules/product-types/new/page';
import RulesPage from '@/app/(pages)/rules/page';
import { loadProfileEdit, todayInZone } from '@/components/features/rules-edit/profile/load-profile-edit';
import { closeDb } from '@/lib/db/client';
import { renderPageUi, seriousViolations, setupVirtualViewport } from './render-helpers';

vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => h('img', { src, alt }) }));
vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));

setupVirtualViewport(1600);

let dataDir = '';
const savedEnv = { ...process.env };
beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-rules-profile-page-'));
  process.env.PDP_DATA_DIR = dataDir;
});
afterEach(() => {
  closeDb();
  fs.rmSync(dataDir, { recursive: true, force: true });
  process.env = { ...savedEnv };
});

const edit = async (slug: string) => EditProfilePage({ params: Promise.resolve({ slug }) });
const add = async (from?: string) => NewProfilePage({ searchParams: Promise.resolve(from ? { from } : {}) });

describe('the edit page', () => {
  it('has its own header: one h1, a description, the trail ending in the configuration; the form of that profile; no tab', async () => {
    const view = renderPageUi(h('div', null, await edit('bouquet')));
    expect(screen.getByRole('heading', { level: 1, name: 'Sửa hồ sơ sản phẩm' })).toBeTruthy();
    expect(screen.getByText(/^Đổi quy tắc giá, tên và mô tả của một loại sản phẩm\./)).toBeTruthy();
    const trail = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(trail).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Dashboard', '/'], ['Quy tắc', '/rules'], ['Hồ sơ sản phẩm', '/rules#bouquet'],
    ]);
    expect(within(trail).getByText('Bouquet')).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Quy tắc' })).toBeNull();
    expect((screen.getByLabelText(/^Cấu hình/) as HTMLInputElement).value).toBe('Bouquet');
    expect(screen.getByRole('heading', { level: 2, name: 'Xóa hồ sơ' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Xem thay đổi' })).toBeTruthy();
    expect(await seriousViolations(view.container)).toEqual([]);
  }, 60_000);

  it('a code that is no profile is the 404 (the page throws not-found)', async () => {
    await expect(async () => renderPageUi(h('div', null, await edit('no-such-profile')))).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK|NEXT_NOT_FOUND/);
  }, 60_000);
});

describe('the add page', () => {
  it('blank: no decision, no Delete, the group to choose, the trail ends in the page', async () => {
    const view = renderPageUi(h('div', null, await add()));
    expect(screen.getByRole('heading', { level: 1, name: 'Thêm hồ sơ sản phẩm' })).toBeTruthy();
    expect((screen.getByLabelText(/^Cấu hình/) as HTMLInputElement).value).toBe('');
    expect(screen.getByLabelText(/^Nhóm/)).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 2, name: 'Xóa hồ sơ' })).toBeNull();
    expect(screen.queryByText(/Đang nhân bản/)).toBeNull();
    expect(await seriousViolations(view.container)).toEqual([]);
  }, 60_000);

  it('?from=<code>: values copied, configuration empty, the banner says so, no decision is filled', async () => {
    renderPageUi(h('div', null, await add('bouquet')));
    expect(screen.getByText(/^Đang nhân bản từ Bouquet\./)).toBeTruthy();
    expect((screen.getByLabelText(/^Cấu hình/) as HTMLInputElement).value).toBe('');
    expect(screen.getAllByText('Chưa ghi ai quyết định.').length).toBeGreaterThan(3);
  }, 60_000);

  it('?from= a code that is no profile is the 404', async () => {
    await expect(async () => renderPageUi(h('div', null, await add('no-such-profile')))).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK|NEXT_NOT_FOUND/);
  }, 60_000);
});

describe('the way in, from /rules', () => {
  it('Add product type above the table; Edit and Duplicate in each row (named with the profile); no Delete', async () => {
    renderPageUi(h('div', null, await RulesPage({ searchParams: Promise.resolve({}) })));
    expect(screen.getByRole('link', { name: 'Thêm hồ sơ' }).getAttribute('href')).toBe('/rules/product-types/new');
    expect(screen.getByRole('link', { name: 'Sửa hồ sơ Bouquet' }).getAttribute('href')).toBe('/rules/product-types/bouquet/edit');
    expect(screen.getByRole('link', { name: 'Nhân bản hồ sơ Bouquet' }).getAttribute('href')).toBe('/rules/product-types/new?from=bouquet');
    expect(screen.getAllByRole('link', { name: /^Sửa hồ sơ / })).toHaveLength(72);
    expect(screen.queryByRole('link', { name: /^Xóa/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Xóa/ })).toBeNull();
  }, 60_000);
});

describe('loadProfileEdit', () => {
  it('gives the profile, every code that exists, the pattern sets, the schema fields, who and today; edit and copy do not share a value', async () => {
    const loaded = await loadProfileEdit({ mode: 'edit', slug: 'bouquet' });
    if (loaded.state !== 'ok') throw new Error('not ok');
    const { data } = loaded;
    expect(data).toMatchObject({ originalSlug: 'bouquet', duplicateOf: null, value: { configuration: 'Bouquet' } });
    expect(data.existing).toHaveLength(72);
    expect(data.patternSets.length).toBeGreaterThan(0);
    expect(data.info.find((i) => i.path === 'group')?.enum).toContain('card');
    expect(data.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isInteger(data.version)).toBe(true);
    const copy = await loadProfileEdit({ mode: 'new', from: 'bouquet' });
    if (copy.state !== 'ok') throw new Error('not ok');
    expect(copy.data).toMatchObject({ originalSlug: null, duplicateOf: 'Bouquet', value: { configuration: '' } });
    expect(JSON.stringify(copy.data.value)).not.toContain('decision');
    expect(await loadProfileEdit({ mode: 'edit', slug: 'nope' })).toEqual({ state: 'not_found' });
    expect(await loadProfileEdit({ mode: 'edit', slug: 'x' }, () => { throw new Error('boom'); })).toEqual({ state: 'error', message: 'boom' });
  }, 60_000);

  it('today is the date in the given time zone', () => {
    const instant = new Date('2026-12-02T20:30:00Z');
    expect(todayInZone(instant, 'Asia/Ho_Chi_Minh')).toBe('2026-12-03');
    expect(todayInZone(instant, 'America/Los_Angeles')).toBe('2026-12-02');
  });
});
