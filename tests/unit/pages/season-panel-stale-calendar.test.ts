// @vitest-environment jsdom
// The dashboard season panel only reads the holiday cache (user decision 2): a stale cache shows "Lịch lễ cũ" with the
// button that queues the `holidays` job; a fresh one shows no warning and keeps the button in the panel header.
import { screen, within } from '@testing-library/react';
import { createElement as h } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SeasonPanel } from '@/components/features/season/season-panel';
import { dashboard, goldenProducts } from './fixtures';
import { renderPageUi, setupVirtualViewport } from './render-helpers';

vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));
setupVirtualViewport();

const seasons = dashboard(goldenProducts(3)).seasons;

describe('SeasonPanel and a stale holiday calendar', () => {
  it('stale: a "Lịch lễ cũ" warning with the holidays job button and the last fetch date', () => {
    renderPageUi(h(SeasonPanel, { panel: { ...seasons, calendar_stale: true } }));
    const banner = screen.getByText('Lịch lễ cũ').closest('[role]') as HTMLElement;
    expect(within(banner).getByRole('button', { name: 'Làm mới lịch lễ' })).toBeTruthy();
    expect(banner.textContent).toContain('2026-11-17');
    expect(screen.getAllByRole('button', { name: 'Làm mới lịch lễ' })).toHaveLength(1);
  });

  it('never fetched: says so', () => {
    renderPageUi(h(SeasonPanel, { panel: { ...seasons, fetched_at: null, rows: [], calendar_stale: true } }));
    expect(screen.getByText(/Chưa lấy lịch lễ lần nào/)).toBeTruthy();
  });

  it('fresh: no warning, the button stays in the panel header', () => {
    renderPageUi(h(SeasonPanel, { panel: { ...seasons, calendar_stale: false } }));
    expect(screen.queryByText('Lịch lễ cũ')).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Làm mới lịch lễ' })).toHaveLength(1);
  });
});
