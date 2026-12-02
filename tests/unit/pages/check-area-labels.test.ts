// @vitest-environment jsdom
// Row 30: the check areas (Price, Name, Description, Image-Description, Season) have one Vietnamese name everywhere the UI
// shows them: the Reports form, the collection / season filters and the Dashboard missing-references table. The Excel sheet
// names stay English (AREAS in lib/domain/check-items.ts is data, not UI text).
import { cleanup, screen, within } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MissingReferencesPanel } from '@/components/features/dashboard/missing-references-panel';
import { ListingFilterBar } from '@/components/features/listing/listing-filter-bar';
import { ReportForm } from '@/components/features/rules-reports/report-form';
import { AREAS } from '@/lib/domain/check-items';
import en from '@/messages/en/index.ts';
import vi_ from '@/messages/vi/index.ts';
import { currentSearch } from './navigation-mock';
import { renderPageUi } from './render-helpers';

vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));

afterEach(() => {
  cleanup();
  currentSearch.value = '';
});

const VI = ['Giá', 'Tên', 'Mô tả', 'Ảnh so với mô tả'];
const optionTexts = (select: HTMLElement) => within(select).getAllByRole('option').map((o) => o.textContent);

describe('check area labels', () => {
  it('Reports form: Vietnamese names, Season only for one season', () => {
    renderPageUi(h(ReportForm, { collections: [], seasons: [] }));
    expect(optionTexts(screen.getByRole('combobox', { name: 'Nhóm check' }))).toEqual(['Tất cả', ...VI]);
  });

  it('collection filters: the same names; season filters add Mùa vụ', () => {
    renderPageUi(h(ListingFilterBar, { configs: [], seasonPage: false, hasListingSplit: false }));
    expect(optionTexts(screen.getByRole('combobox', { name: 'Nhóm check' }))).toEqual(expect.arrayContaining(VI));
    expect(optionTexts(screen.getByRole('combobox', { name: 'Nhóm check' }))).not.toContain('Mùa vụ');
    cleanup();
    renderPageUi(h(ListingFilterBar, { configs: [], seasonPage: true, hasListingSplit: false }));
    expect(optionTexts(screen.getByRole('combobox', { name: 'Nhóm check' }))).toContain('Mùa vụ');
  });

  it('Dashboard missing references: the area column uses the Vietnamese name', () => {
    const group = { area: 'price' as const, what: 'x', count: 1, prices: '$1 ×1', examples: [] };
    renderPageUi(h(MissingReferencesPanel, { groups: [group], storefrontUrl: 'https://www.lovepop.com' }));
    expect(screen.getByRole('cell', { name: 'Giá' })).toBeTruthy();
  });

  it('the shared table covers every area: Vietnamese names, and English names equal to the Excel sheet names', () => {
    const areas = Object.keys(AREAS).sort();
    expect(Object.keys(vi_.common.checkArea).sort()).toEqual(areas);
    expect(vi_.common.checkArea).toEqual({ price: 'Giá', name: 'Tên', desc: 'Mô tả', image: 'Ảnh so với mô tả', season: 'Mùa vụ' });
    expect(en.common.checkArea).toEqual(AREAS);
  });
});
