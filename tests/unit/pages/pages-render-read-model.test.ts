// @vitest-environment jsdom
// Pages rendered with their loader replaced by a DTO built from the Python golden data. Checks the text the team expects, the states, the links, axe, and a11y basics.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadCollection } from '@/components/features/collection-detail/load-collection';
import { loadCollectionMembers } from '@/components/features/collection-detail/load-collection-members';
import { loadDashboard } from '@/components/features/dashboard/load-dashboard';
import { loadMismatches } from '@/components/features/mismatches/load-mismatches';
import { loadProduct } from '@/components/features/product-detail/load-product';
import { loadSeason, loadSeasonPanel } from '@/components/features/season/load-season';
import { failed, notFound, ok } from '@/components/features/shared/load-result';
import CollectionPage from '@/app/(pages)/collections/[handle]/page';
import CollectionsPage from '@/app/(pages)/collections/page';
import DashboardPage from '@/app/(pages)/page';
import MismatchesPage from '@/app/(pages)/mismatches/page';
import ProductPage from '@/app/(pages)/products/[handle]/page';
import SeasonIndexPage from '@/app/(pages)/season/page';
import SeasonPage from '@/app/(pages)/season/[slug]/page';
import { mockFetch } from './fetch-mock';
import { collectionView, dashboard, goldenProducts, productDetail, seasonView } from './fixtures';
import { ruleLinkKey, type RuleLinkMap } from '@/lib/rules/locate/rule-links-for-rows';
import { currentSearch } from './navigation-mock';
import { renderPageUi, seriousViolations, setupVirtualViewport } from './render-helpers';

vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => h('img', { src, alt }) }));
vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));
vi.mock('@/components/features/dashboard/load-dashboard', () => ({ loadDashboard: vi.fn() }));
// The new-Odoo-values banner is an async server component that reads the database (own test: unknown-odoo-values-banner.test.ts).
vi.mock('@/components/features/dashboard/unknown-odoo-values-banner', () => ({ UnknownOdooValuesBanner: () => null }));
vi.mock('@/components/features/collection-detail/load-collection', () => ({ loadCollection: vi.fn() }));
vi.mock('@/components/features/collection-detail/load-collection-members', () => ({ loadCollectionMembers: vi.fn() }));
vi.mock('@/components/features/product-detail/load-product', () => ({ loadProduct: vi.fn() }));
vi.mock('@/components/features/season/load-season', () => ({ loadSeason: vi.fn(), loadSeasonPanel: vi.fn() }));
vi.mock('@/components/features/mismatches/load-mismatches', async (orig) => ({ ...(await orig<object>()), loadMismatches: vi.fn() }));

setupVirtualViewport(1600);

const products = goldenProducts(30);
const mounted = (node: ReactNode) => renderPageUi(h('div', null, node));
const search = (sp: Record<string, string> = {}) => Promise.resolve(sp);
/** Links for the first FAIL row of a product that has a configuration: one profile place, so the page shows "Sửa quy tắc này: Giá của …". */
function linksForFailingRow(candidates: readonly { configuration: string; rows: readonly { item: string; status: string }[] }[]) {
  const product = candidates.find((p) => p.configuration && p.rows.some((r) => r.status === 'FAIL'))!;
  const item = product.rows.find((r) => r.status === 'FAIL')!.item;
  const ruleLinks: RuleLinkMap = { [ruleLinkKey(product.configuration, item)]: [{ kind: 'profile', unit: 'some-profile', field: 'price', ruleId: 'R-1' }] };
  return { ruleLinks, name: `Sửa quy tắc này: Giá của ${product.configuration}` };
}
const noViolations = async (container: HTMLElement) => expect(await seriousViolations(container)).toEqual([]);

beforeEach(() => {
  currentSearch.value = '';
});
afterEach(() => {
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
    expect(screen.getByRole('button', { name: 'Làm mới sản phẩm trên site' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Làm mới lịch lễ' })).toBeTruthy();
    expect(screen.getByText('1,240')).toBeTruthy();
    await noViolations(view.container);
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
    expect(screen.getByText('Chưa kiểm tra')).toBeTruthy();
    expect(screen.getByText(/bubble “Packs” trên holiday-card-packs/)).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Chỉ collection đã kiểm tra' })).toBeTruthy();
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

  it('on a fresh install (no collection, no search or filter) says how to read the list, with a link to Data sources', async () => {
    vi.mocked(loadDashboard).mockResolvedValue(ok({ ...dashboard(products), collections: [] }));
    const view = mounted(await CollectionsPage({ searchParams: search() }));
    expect(screen.getByText('Chưa có collection nào.')).toBeTruthy();
    expect(screen.getByText('Bấm Làm mới sản phẩm trên site ở Nguồn dữ liệu · Lần chạy để đọc danh sách collection từ lovepop.com.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Mở Nguồn dữ liệu · Lần chạy' })).toHaveProperty('href', expect.stringMatching(/\/sources$/));
    expect(screen.queryByText('Không có collection nào khớp')).toBeNull();
    await noViolations(view.container);
  });

  it('keeps the "no match" message when a search or filter leaves no collection', async () => {
    const cases: Record<string, string>[] = [{ q: 'nothing-like-this' }, { scanned: '1' }];
    for (const sp of cases) {
      // A search over real collections, and the scanned-only filter over an empty list: both are "no match", not a fresh install.
      vi.mocked(loadDashboard).mockResolvedValue(ok({ ...dashboard(products), collections: sp.q ? dashboard(products).collections : [] }));
      const view = mounted(await CollectionsPage({ searchParams: search(sp) }));
      expect(screen.getByText('Không có collection nào khớp')).toBeTruthy();
      expect(screen.queryByText('Chưa có collection nào.')).toBeNull();
      expect(screen.queryByRole('link', { name: 'Mở Nguồn dữ liệu · Lần chạy' })).toBeNull();
      view.unmount();
    }
  });
});

describe('Collection detail', () => {
  const params = (handle = 'holiday-card-packs') => Promise.resolve({ handle });

  it('shows the header, the image check link, filters, the product table and the actions', async () => {
    vi.mocked(loadCollection).mockResolvedValue(ok(collectionView(products, { children: [{ handle: 'packs-a', label: 'Pack A', scanned: true, products: 4, fail: 1, manual: 0, pending: 2, last_scanned_at: '2026-11-17T14:21:17' }, { handle: 'packs-b', label: 'Pack B', scanned: false }], children_source: 'manual' })));
    const view = mounted(await CollectionPage({ params: params(), searchParams: search() }));
    expect(screen.getByRole('heading', { level: 1, name: 'Holiday Card Packs' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'mở màn Kiểm tra ảnh' }).getAttribute('href')).toBe('/image-check?collection=holiday-card-packs');
    expect(screen.getByRole('link', { name: /Collection trên lovepop.com/ })).toHaveProperty('href', 'https://www.lovepop.com/collections/holiday-card-packs');
    expect(screen.getByRole('button', { name: 'Kiểm tra lại collection' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Kiểm tra offline/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Xuất Excel' }).getAttribute('href')).toBe('/api/export?collection=holiday-card-packs');
    expect(screen.getByRole('button', { name: /^Done mọi sản phẩm PASS \(\d+\)$/ })).toBeTruthy();
    expect(screen.getByRole('table', { name: 'Bubble của collection Holiday Card Packs' })).toBeTruthy();
    expect(screen.getByText('Chưa kiểm tra', { selector: 'td' })).toBeTruthy();
    expect(screen.getByRole('table', { name: 'Sản phẩm của collection Holiday Card Packs' })).toBeTruthy();
    expect(screen.getByRole('search')).toBeTruthy();
    await noViolations(view.container);
  });

  it('passes the rule links of the loader to the table: a FAIL row gets its "Sửa quy tắc này" chip', async () => {
    const { ruleLinks, name } = linksForFailingRow(products);
    vi.mocked(loadCollection).mockResolvedValue(ok(collectionView(products, {}, ruleLinks)));
    mounted(await CollectionPage({ params: params(), searchParams: search() }));
    expect(screen.getAllByRole('link', { name }).length).toBeGreaterThan(0);
  });

  it('shows no chip when the loader gives no links', async () => {
    vi.mocked(loadCollection).mockResolvedValue(ok(collectionView(products)));
    mounted(await CollectionPage({ params: params(), searchParams: search() }));
    expect(screen.queryAllByRole('link', { name: /^Sửa quy tắc này/ })).toHaveLength(0);
  });

  it('puts the active filters into the Excel link and keeps the page param out of it', async () => {
    vi.mocked(loadCollection).mockResolvedValue(ok(collectionView(products)));
    mounted(await CollectionPage({ params: params(), searchParams: search({ issues: '1', status: 'FAIL', page: '2' }) }));
    expect(screen.getByRole('link', { name: 'Xuất Excel' }).getAttribute('href')).toBe('/api/export?collection=holiday-card-packs&issues=1&status=FAIL');
    expect(vi.mocked(loadCollection)).toHaveBeenLastCalledWith('holiday-card-packs', expect.objectContaining({ issues: true, status: 'FAIL', page: 2 }));
  });

  const neverScanned = () => vi.mocked(loadCollection).mockResolvedValue(ok(collectionView([], { scanned: false, last_scanned_at: null, grid_count: null, shopify_count: null, all_pass_keys: [] })));

  it('a collection never scanned whose list was not read offers to read it, and still offers the first scan', async () => {
    neverScanned();
    vi.mocked(loadCollectionMembers).mockResolvedValue(ok({ rows: [], read_at: null }));
    mounted(await CollectionPage({ params: params('never-scanned'), searchParams: search() }));
    expect(screen.getByText('Chưa đọc danh sách sản phẩm của collection này')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Xem danh sách sản phẩm' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Kiểm tra collection' })).toBeTruthy();
    expect(screen.queryByRole('table', { name: /Sản phẩm của collection/ })).toBeNull();
  });

  it('a collection never scanned whose list was read shows its products, marked as not checked yet', async () => {
    neverScanned();
    const row = { handle: 'penguin', title: 'Holiday Penguin', sku: 'LP1', price: 19, available: true, product_type: 'Card', last_seen_at: '2026-11-12T09:00:00' };
    vi.mocked(loadCollectionMembers).mockResolvedValue(ok({ rows: [row], read_at: '2026-11-12T10:00:00' }));
    mounted(await CollectionPage({ params: params('never-scanned'), searchParams: search() }));
    expect(screen.getByText('Danh sách sản phẩm chưa được kiểm tra')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Holiday Penguin' }).getAttribute('href')).toBe('/products/penguin');
    expect(screen.queryByRole('button', { name: 'Xem danh sách sản phẩm' })).toBeNull();
  });

  it('a collection never scanned still says so when its list cannot be read', async () => {
    neverScanned();
    vi.mocked(loadCollectionMembers).mockResolvedValue(failed(new Error('no such table: collection_products')));
    mounted(await CollectionPage({ params: params('never-scanned'), searchParams: search() }));
    expect(screen.getByText('Collection này chưa được kiểm tra')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Kiểm tra collection' })).toBeTruthy();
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

  it('passes the rule links of the loader to the checks table: a FAIL row gets its "Sửa quy tắc này" chip', async () => {
    const base = productDetail();
    const rows = base.rows.map((r, i) => (i === 0 ? { ...r, status: 'FAIL' as const } : r));
    const { ruleLinks, name } = linksForFailingRow([{ configuration: base.configuration, rows }]);
    vi.mocked(loadProduct).mockResolvedValue(ok({ ...base, rows, ruleLinks }));
    mounted(await ProductPage({ params: Promise.resolve({ handle: base.handle }) }));
    expect(screen.getAllByRole('link', { name }).length).toBeGreaterThan(0);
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

  it('says under the same-title group that its rule is fixed in the app, with no rule column or button', async () => {
    vi.mocked(loadMismatches).mockResolvedValue(ok(groups));
    mounted(await MismatchesPage({ searchParams: search() }));
    expect(screen.getAllByText('Quy tắc tên trùng là cố định trong app; hãy đổi tên sản phẩm.')).toHaveLength(1);
    expect(screen.queryByRole('columnheader', { name: 'Quy tắc' })).toBeNull();
    expect(screen.queryByRole('link', { name: /^Sửa quy tắc này/ })).toBeNull();
  });

  it('does not list SKUs that exist only in Odoo (the groups are exactly the four kinds)', async () => {
    vi.mocked(loadMismatches).mockResolvedValue(ok(groups));
    mounted(await MismatchesPage({ searchParams: search() }));
    expect(screen.getByText(/SKU chỉ có trong Odoo không nằm trong danh sách này/)).toBeTruthy();
  });
});
