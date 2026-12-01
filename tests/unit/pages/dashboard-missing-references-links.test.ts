// @vitest-environment jsdom
// The example links of "Thiếu giá tham chiếu" point at the configured storefront (LOVEPOP_BASE_URL, read by the page on
// the server), not at a hardcoded www.lovepop.com: a staging storefront or the E2E stub gets its own links.
import { screen, within } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadDashboard } from '@/components/features/dashboard/load-dashboard';
import { productPageUrl } from '@/components/features/dashboard/missing-references-panel';
import { ok } from '@/components/features/shared/load-result';
import DashboardPage from '@/app/(pages)/page';
import { dashboard, goldenProducts } from './fixtures';
import { renderPageUi, setupVirtualViewport } from './render-helpers';

vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => h('img', { src, alt }) }));
vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));
vi.mock('@/components/features/dashboard/load-dashboard', () => ({ loadDashboard: vi.fn() }));
// The new-Odoo-values banner is an async server component that reads the database (own test: unknown-odoo-values-banner.test.ts).
vi.mock('@/components/features/dashboard/unknown-odoo-values-banner', () => ({ UnknownOdooValuesBanner: () => null }));

setupVirtualViewport(1600);

const saved = process.env.LOVEPOP_BASE_URL;
beforeEach(() => void vi.mocked(loadDashboard).mockResolvedValue(ok(dashboard(goldenProducts(30)))));
afterEach(() => {
  if (saved === undefined) delete process.env.LOVEPOP_BASE_URL;
  else process.env.LOVEPOP_BASE_URL = saved;
});

const exampleLinks = () => {
  const region = screen.getByRole('region', { name: 'Bảng thiếu tham chiếu (cuộn ngang nếu thiếu chỗ)' });
  return within(region).getAllByRole('link').map((a) => a.getAttribute('href'));
};

describe('dashboard missing-reference example links', () => {
  it('use LOVEPOP_BASE_URL from the page', async () => {
    process.env.LOVEPOP_BASE_URL = 'http://127.0.0.1:4010/';
    renderPageUi(await DashboardPage());
    expect(exampleLinks()).toEqual(['http://127.0.0.1:4010/products/a-wreath', 'http://127.0.0.1:4010/products/b-wreath']);
  });

  it('fall back to www.lovepop.com when it is not set', async () => {
    delete process.env.LOVEPOP_BASE_URL;
    renderPageUi(await DashboardPage());
    expect(exampleLinks()).toEqual(['https://www.lovepop.com/products/a-wreath', 'https://www.lovepop.com/products/b-wreath']);
  });

  it('productPageUrl encodes the handle and tolerates trailing slashes', () => {
    expect(productPageUrl('https://shop.example//', 'a b/c')).toBe('https://shop.example/products/a%20b%2Fc');
  });
});
