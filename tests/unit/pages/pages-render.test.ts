// @vitest-environment jsdom
// Every page rendered with its loader replaced by a DTO built from the Python golden data (pages that read tables and
// files directly run on a throwaway data dir). Checks the text the team expects, the states, the links, axe, and a11y basics.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadCollection } from '@/components/features/collection-detail/load-collection';
import { loadDashboard } from '@/components/features/dashboard/load-dashboard';
import { loadMismatches } from '@/components/features/mismatches/load-mismatches';
import { loadProduct } from '@/components/features/product-detail/load-product';
import { loadSeason, loadSeasonPanel } from '@/components/features/season/load-season';
import { failed, notFound, ok, unavailable } from '@/components/features/shared/load-result';
import { closeDb, getDbHandle } from '@/lib/db/client';
import CollectionPage from '@/app/(pages)/collections/[handle]/page';
import CollectionsPage from '@/app/(pages)/collections/page';
import DashboardPage from '@/app/(pages)/page';
import MismatchesPage from '@/app/(pages)/mismatches/page';
import ProductPage from '@/app/(pages)/products/[handle]/page';
import ReportsPage from '@/app/(pages)/reports/page';
import RulesPage from '@/app/(pages)/rules/page';
import SeasonIndexPage from '@/app/(pages)/season/page';
import SeasonPage from '@/app/(pages)/season/[slug]/page';
import SettingsPage from '@/app/(pages)/settings/page';
import SourcesPage from '@/app/(pages)/sources/page';
import { mockFetch } from './fetch-mock';
import { collectionView, dashboard, goldenProducts, productDetail, seasonView } from './fixtures';
import { currentSearch } from './navigation-mock';
import { renderPageUi, seriousViolations, setupVirtualViewport } from './render-helpers';

vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => h('img', { src, alt }) }));
vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));
vi.mock('@/components/features/dashboard/load-dashboard', () => ({ loadDashboard: vi.fn() }));
vi.mock('@/components/features/collection-detail/load-collection', () => ({ loadCollection: vi.fn() }));
vi.mock('@/components/features/product-detail/load-product', () => ({ loadProduct: vi.fn() }));
vi.mock('@/components/features/season/load-season', () => ({ loadSeason: vi.fn(), loadSeasonPanel: vi.fn() }));
vi.mock('@/components/features/mismatches/load-mismatches', async (orig) => ({ ...(await orig<object>()), loadMismatches: vi.fn() }));

setupVirtualViewport(1600);

const products = goldenProducts(30);
const mounted = (node: ReactNode) => renderPageUi(h('div', null, node));
const search = (sp: Record<string, string> = {}) => Promise.resolve(sp);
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
  vi.mocked(loadDashboard).mockReset();
});

describe('Dashboard', () => {
  it('shows the season panel, tiles, reopened Done, missing references and data ages', async () => {
    vi.mocked(loadDashboard).mockResolvedValue(ok(dashboard(products)));
    const view = mounted(await DashboardPage());
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Ưu tiên mùa sắp tới/ }).textContent).toContain('Priority – upcoming seasons');
    expect(screen.getByRole('link', { name: 'Christmas' })).toHaveProperty('href', expect.stringMatching(/\/season\/christmas$/));
    expect(screen.getByText('Fri 25 Dec 2026')).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Thiếu giá tham chiếu/ }).textContent).toContain('Missing reference prices');
    expect(screen.getByText('Dịp chưa có ngày, cần kiểm tra:')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Số liệu tổng' }).textContent).toContain('Sản phẩm đã kiểm tra');
    expect(screen.getByText(/price \$19 → \$24/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Làm mới catalog' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Làm mới lịch lễ' })).toBeTruthy();
    expect(screen.getByText('1,240')).toBeTruthy();
    await noViolations(view.container);
  });

  it('says plainly that data is not available instead of showing empty numbers', async () => {
    vi.mocked(loadDashboard).mockResolvedValue(unavailable());
    mounted(await DashboardPage());
    expect(screen.getByRole('heading', { name: 'Chưa có dữ liệu để hiển thị' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Số liệu tổng' })).toBeNull();
  });

  it('shows a load error in words', async () => {
    vi.mocked(loadDashboard).mockResolvedValue(failed(new Error('no such table: products')));
    mounted(await DashboardPage());
    expect(screen.getByRole('heading', { name: 'Không đọc được dữ liệu' })).toBeTruthy();
    expect(screen.getByText('no such table: products')).toBeTruthy();
  });
});

describe('Collections', () => {
  it('lists collections with counts, "not scanned yet" and the bubble note, and filters by the URL', async () => {
    vi.mocked(loadDashboard).mockResolvedValue(ok(dashboard(products)));
    const view = mounted(await CollectionsPage({ searchParams: search() }));
    expect(screen.getByRole('table', { name: 'Danh sách collection' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Holiday Card Packs' })).toHaveProperty('href', expect.stringMatching(/\/collections\/holiday-card-packs$/));
    expect(screen.getByText('Chưa quét')).toBeTruthy();
    expect(screen.getByText(/bubble “Packs” trên holiday-card-packs/)).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Chỉ collection đã quét' })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Hiện tất cả collection đã publish' })).toBeTruthy();
    await noViolations(view.container);

    view.unmount();
    mounted(await CollectionsPage({ searchParams: search({ scanned: '1' }) }));
    expect(screen.queryByText('Never Scanned')).toBeNull();
    expect(vi.mocked(loadDashboard)).toHaveBeenLastCalledWith({ showAll: false });
  });

  it('asks for every published collection with ?all=1 and searches title or handle', async () => {
    vi.mocked(loadDashboard).mockResolvedValue(ok(dashboard(products)));
    mounted(await CollectionsPage({ searchParams: search({ all: '1', q: 'NEVER' }) }));
    expect(vi.mocked(loadDashboard)).toHaveBeenLastCalledWith({ showAll: true });
    expect(screen.getByRole('link', { name: 'Never Scanned' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Holiday Card Packs' })).toBeNull();
  });
});

describe('Collection detail', () => {
  const params = (handle = 'holiday-card-packs') => Promise.resolve({ handle });

  it('shows the header, the Claude Code image hint, filters, the product table and the actions', async () => {
    vi.mocked(loadCollection).mockResolvedValue(ok(collectionView(products, { children: [{ handle: 'packs-a', label: 'Pack A', scanned: true, products: 4, fail: 1, manual: 0, pending: 2, last_scanned_at: '2026-11-17T14:21:17' }, { handle: 'packs-b', label: 'Pack B', scanned: false }], children_source: 'manual' })));
    const view = mounted(await CollectionPage({ params: params(), searchParams: search() }));
    expect(screen.getByRole('heading', { level: 1, name: 'Holiday Card Packs' })).toBeTruthy();
    expect(screen.getByText('/check-images holiday-card-packs')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Collection trên lovepop.com/ })).toHaveProperty('href', 'https://www.lovepop.com/collections/holiday-card-packs');
    expect(screen.getByRole('button', { name: 'Quét lại collection' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Quét offline/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Xuất Excel' }).getAttribute('href')).toBe('/api/export?collection=holiday-card-packs');
    expect(screen.getByRole('button', { name: /^Done mọi sản phẩm PASS \(\d+\)$/ })).toBeTruthy();
    expect(screen.getByRole('table', { name: 'Bubble của collection Holiday Card Packs' })).toBeTruthy();
    expect(screen.getByText('Chưa quét', { selector: 'td' })).toBeTruthy();
    expect(screen.getByRole('table', { name: 'Sản phẩm của collection Holiday Card Packs' })).toBeTruthy();
    expect(screen.getByRole('search')).toBeTruthy();
    await noViolations(view.container);
  });

  it('puts the active filters into the Excel link and keeps the page param out of it', async () => {
    vi.mocked(loadCollection).mockResolvedValue(ok(collectionView(products)));
    mounted(await CollectionPage({ params: params(), searchParams: search({ issues: '1', status: 'FAIL', page: '2' }) }));
    expect(screen.getByRole('link', { name: 'Xuất Excel' }).getAttribute('href')).toBe('/api/export?collection=holiday-card-packs&issues=1&status=FAIL');
    expect(vi.mocked(loadCollection)).toHaveBeenLastCalledWith('holiday-card-packs', expect.objectContaining({ issues: true, status: 'FAIL', page: 2 }));
  });

  it('a collection never scanned says so and offers the first scan', async () => {
    vi.mocked(loadCollection).mockResolvedValue(ok(collectionView([], { scanned: false, last_scanned_at: null, grid_count: null, shopify_count: null, all_pass_keys: [] })));
    mounted(await CollectionPage({ params: params('never-scanned'), searchParams: search() }));
    expect(screen.getByRole('heading', { name: 'Collection này chưa được quét' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Quét collection' })).toBeTruthy();
    expect(screen.queryByRole('table', { name: /Sản phẩm của collection/ })).toBeNull();
  });

  it('shows a pager when there is more than one page and links keep the filters', async () => {
    vi.mocked(loadCollection).mockResolvedValue(ok(collectionView(products, { page: 2, pages: 3, base_url: '/collections/holiday-card-packs' })));
    mounted(await CollectionPage({ params: params(), searchParams: search({ issues: '1', page: '2' }) }));
    const nav = screen.getByRole('navigation', { name: 'Phân trang' });
    expect(within(nav).getByText('Trang 2 / 3')).toBeTruthy();
    expect(within(nav).getByRole('link', { name: /Trang trước/ }).getAttribute('href')).toBe('/collections/holiday-card-packs?issues=1');
    expect(within(nav).getByRole('link', { name: /Trang sau/ }).getAttribute('href')).toBe('/collections/holiday-card-packs?issues=1&page=3');
  });

  it('an invalid handle is a 404, not a crash', async () => {
    vi.mocked(loadCollection).mockResolvedValue(notFound());
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let digest = '';
    try {
      mounted(await CollectionPage({ params: params('a/b'), searchParams: search() }));
    } catch (error) {
      digest = String((error as { digest?: string }).digest);
    }
    expect(digest).toBe('NEXT_HTTP_ERROR_FALLBACK;404');
  });
});

describe('Product detail', () => {
  it('shows images, site vs Odoo, the checks with review, the image slot and the history', async () => {
    const product = productDetail();
    vi.mocked(loadProduct).mockResolvedValue(ok(product));
    const view = mounted(await ProductPage({ params: Promise.resolve({ handle: product.handle }) }));
    expect(screen.getByRole('heading', { level: 1, name: product.title })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Trên site (lovepop.com)' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Trong Odoo' })).toBeTruthy();
    expect(screen.getAllByText(/default_code|product_configuration|retail_price/).length).toBeGreaterThan(0);
    expect(screen.getByRole('table', { name: `Các check của ${product.title}` })).toBeTruthy();
    expect(screen.getAllByRole('checkbox', { name: /^Quy tắc sai: / })).toHaveLength(product.rows.length);
    expect(screen.getByRole('heading', { name: 'Đúng/Sai ảnh' })).toBeTruthy();
    expect(screen.getByRole('table', { name: 'Lịch sử check và review' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Holiday Card Packs' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy();
    await noViolations(view.container);
  });

  it('warns when a product reopened after Done and when a Fixed row still fails', async () => {
    const base = productDetail();
    const rows = base.rows.map((r, i) => (i === 0 ? { ...r, status: 'FAIL' as const, review_status: 'FIXED' as const, fixed_but_failing: true } : r));
    vi.mocked(loadProduct).mockResolvedValue(ok({ ...base, rows, reopened: { sku: base.key, done_at: '2026-11-10T09:00:00', note: null, fingerprint_hash: null, snapshot: null, reopened_at: '2026-11-17T10:00:00', reopen_diff: ['price $19 → $24'], active: false } }));
    mounted(await ProductPage({ params: Promise.resolve({ handle: base.handle }) }));
    expect(screen.getByText('Đã đổi từ khi Done ngày 2026-11-10')).toBeTruthy();
    expect(screen.getByText('Có dòng đã đánh dấu Đã sửa nhưng lần check mới vẫn lỗi')).toBeTruthy();
  });

  it('flags a rule as wrong through the API and shows the result', async () => {
    const product = productDetail();
    vi.mocked(loadProduct).mockResolvedValue(ok(product));
    const api = mockFetch({ 'POST /api/reviews': { body: { ok: true } } });
    mounted(await ProductPage({ params: Promise.resolve({ handle: product.handle }) }));
    await userEvent.click(screen.getByRole('checkbox', { name: `Quy tắc sai: ${product.rows[0]!.label}` }));
    await waitFor(() => expect(api.callsTo('POST', '/api/reviews')).toHaveLength(1));
    expect(api.calls[0]!.body).toEqual({ key: product.key, handle: product.handle, item: product.rows[0]!.item, rule_wrong: true });
    expect(await screen.findByText('Đã báo quy tắc sai', { selector: 'span' })).toBeTruthy();
  });

  it('a product that does not exist is a 404', async () => {
    vi.mocked(loadProduct).mockResolvedValue(notFound());
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(async () => mounted(await ProductPage({ params: Promise.resolve({ handle: 'nope' }) }))).rejects.toMatchObject({ digest: 'NEXT_HTTP_ERROR_FALLBACK;404' });
  });
});

describe('Season', () => {
  it('detail page: refresh job, export link, Part A, the Part B heading and the listing', async () => {
    vi.mocked(loadSeason).mockResolvedValue(ok(seasonView(products)));
    const view = mounted(await SeasonPage({ params: Promise.resolve({ slug: 'christmas' }), searchParams: search({ issues: '1' }) }));
    expect(screen.getByRole('heading', { level: 1, name: 'Mùa Christmas' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /A\. Collection theo mùa/ }).textContent).toContain('Seasonal collections');
    expect(screen.getByRole('heading', { name: /B\. Chưa nằm trong collection Christmas nào/ }).textContent).toContain('Not yet in any Christmas collection');
    expect(screen.getByRole('button', { name: 'Làm mới danh sách và check' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Xuất Excel' }).getAttribute('href')).toBe('/api/export?season=christmas&issues=1');
    expect(screen.getByRole('table', { name: 'Sản phẩm của mùa Christmas' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Tất cả các dịp/ }).getAttribute('href')).toBe('/season');
    await noViolations(view.container);
  });

  it('warns that Part B may be incomplete while collection lists are missing or old', async () => {
    const v = seasonView(products);
    vi.mocked(loadSeason).mockResolvedValue(ok({ ...v, season: { ...v.season, not_loaded: 1, stale: 3, not_on_site: ['LP1', 'LP2'] } }));
    mounted(await SeasonPage({ params: Promise.resolve({ slug: 'christmas' }), searchParams: search() }));
    expect(screen.getByText('Danh sách này có thể chưa đầy đủ')).toBeTruthy();
    expect(screen.getByText(/1 danh sách collection theo mùa chưa tải và 2 danh sách cũ hơn 24 giờ/)).toBeTruthy();
    expect(screen.getByText('LP1, LP2')).toBeTruthy();
  });

  it('an unknown occasion is a 404', async () => {
    vi.mocked(loadSeason).mockResolvedValue(notFound());
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(async () => mounted(await SeasonPage({ params: Promise.resolve({ slug: 'no-such-day' }), searchParams: search() }))).rejects.toMatchObject({ digest: 'NEXT_HTTP_ERROR_FALLBACK;404' });
  });

  it('index page lists the upcoming occasions with links to each season', async () => {
    vi.mocked(loadSeasonPanel).mockResolvedValue(ok(dashboard(products).seasons));
    const view = mounted(await SeasonIndexPage());
    expect(screen.getByRole('heading', { level: 1, name: 'Season' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Christmas' }).getAttribute('href')).toBe('/season/christmas');
    await noViolations(view.container);
  });
});

describe('Mismatches', () => {
  const groups = [
    { kind: 'grid_only' as const, label: 'On the live collection grid but not in Shopify', items: [{ handle: 'grid-1', sku: null, title: 'Grid One', collections: ['xmas'], detail: 'only on the grid' }] },
    { kind: 'shopify_only' as const, label: 'In Shopify but not on the grid', items: [] },
    { kind: 'not_in_odoo' as const, label: 'On the site but not in Odoo', items: [{ handle: 'no-odoo', sku: 'LP9', title: 'No Odoo', collections: [], detail: 'SKU not in export' }] },
    { kind: 'duplicate_title' as const, label: 'Duplicate titles', items: [] },
  ];

  it('shows the four groups with counts, and filters to one by ?group=', async () => {
    vi.mocked(loadMismatches).mockResolvedValue(ok(groups));
    const view = mounted(await MismatchesPage({ searchParams: search() }));
    const nav = screen.getByRole('navigation', { name: 'Lọc theo nhóm' });
    expect(within(nav).getByRole('link', { name: 'Chỉ có trên trang live (1)' })).toBeTruthy();
    expect(within(nav).getByRole('link', { name: 'Trùng tên (0)' })).toBeTruthy();
    expect(screen.getAllByRole('region').length).toBeGreaterThan(3);
    await noViolations(view.container);
    view.unmount();
    mounted(await MismatchesPage({ searchParams: search({ group: 'not_in_odoo' }) }));
    expect(screen.getByRole('link', { name: 'No Odoo' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Grid One' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Có trên site, không có trong Odoo (1)' }).getAttribute('aria-current')).toBe('page');
  });

  it('does not list SKUs that exist only in Odoo (the groups are exactly the four kinds)', async () => {
    vi.mocked(loadMismatches).mockResolvedValue(ok(groups));
    mounted(await MismatchesPage({ searchParams: search() }));
    expect(screen.getByText(/SKU chỉ có trong Odoo không nằm trong danh sách này/)).toBeTruthy();
  });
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
