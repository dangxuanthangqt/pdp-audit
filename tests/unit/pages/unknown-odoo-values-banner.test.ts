// @vitest-environment jsdom
// Dashboard banner about new Odoo values (plan 261201-1558 phase 10), on a throwaway data dir with the test rule source:
// nothing at all when no value is new; only values an Odoo load saw as new (`isNew`), never a configuration that only
// lacks a product type; at most 3 sentences, the count of every new value and the link to the full list.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cleanup, screen, within } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { UnknownOdooValuesBanner } from '@/components/features/dashboard/unknown-odoo-values-banner';
import { closeDb, getDbHandle } from '@/lib/db/client';
import { recordOdooValueSightings, type OdooValueSighting } from '@/lib/db/schema/odoo-known-values';
import { loadOdoo } from '@/lib/scan/odoo-load';
import { FakeOdoo } from '../../helpers/builders';
import { renderPageUi, seriousViolations } from './render-helpers';

let dataDir = '';
const savedEnv = { ...process.env };
beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdp-odoo-banner-'));
  process.env.PDP_DATA_DIR = dataDir;
});
afterEach(() => {
  cleanup();
  closeDb();
  fs.rmSync(dataDir, { recursive: true, force: true });
  process.env = { ...savedEnv };
});

const SOURCE = { at: '2026-12-01T11:00:00', source: 'export.xlsx|2026-11-11T10:00:00' };
const sight = (rows: OdooValueSighting[]) => recordOdooValueSightings(getDbHandle().sqlite, rows, SOURCE);
/** Loaded Odoo products whose configuration no product type covers: listed by the loader with isNew false. */
const loadWithoutProfile = () => loadOdoo(getDbHandle(), new FakeOdoo({ A: { sku: 'A', product_configuration: 'Mystery Box' } }));

describe('UnknownOdooValuesBanner', () => {
  it('renders nothing when no value is new', async () => {
    expect(await UnknownOdooValuesBanner()).toBeNull();
    await loadWithoutProfile();
    expect(await UnknownOdooValuesBanner()).toBeNull(); // a configuration without a product type alone is not "new"
  });

  it('shows only the values an Odoo load saw as new, as a warning with the full-list link', async () => {
    await loadWithoutProfile();
    sight([{ field: 'license_name', value: 'Bluey', productCount: 12 }]);
    const view = renderPageUi(h('div', null, await UnknownOdooValuesBanner()));
    const banner = screen.getByRole('alert');
    expect(within(banner).getByText('Odoo có 1 giá trị chưa có trong quy tắc')).toBeTruthy();
    expect(within(banner).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      "Odoo có giá trị license mới: 'Bluey' (12 sản phẩm)",
    ]);
    expect(banner.textContent).not.toContain('Mystery Box');
    expect(within(banner).getByRole('link', { name: 'Xem đủ ở Quy tắc › Lịch sử' }).getAttribute('href')).toBe('/rules/history#unknown-odoo-values');
    expect(await seriousViolations(view.container)).toEqual([]);
  });

  it('lists at most 3 values and counts every new one in the title', async () => {
    sight(['Bluey', 'Peppa', 'Paw Patrol', 'Hello Kitty', 'Snoopy'].map((value, i) => ({ field: 'license_name', value, productCount: 10 - i })));
    renderPageUi(h('div', null, await UnknownOdooValuesBanner()));
    const banner = screen.getByRole('alert');
    expect(within(banner).getByText('Odoo có 5 giá trị chưa có trong quy tắc')).toBeTruthy();
    expect(within(banner).getAllByRole('listitem')).toHaveLength(3);
    expect(within(banner).getByRole('link', { name: 'Xem đủ ở Quy tắc › Lịch sử' })).toBeTruthy();
  });
});
