// @vitest-environment jsdom
// The 18 UI-text fixes of 02/12 that change what a page shows (not only a message): the collection image hint is a link
// (row 12), the product breadcrumb and Status panel (16), the image-check frame before and after a change (13), the
// Part B notice and empty state of a season (20, 21) and the "whole collection" Done dialog (5).
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadCollection } from '@/components/features/collection-detail/load-collection';
import { loadProduct } from '@/components/features/product-detail/load-product';
import { loadSeason } from '@/components/features/season/load-season';
import { ok } from '@/components/features/shared/load-result';
import CollectionPage from '@/app/(pages)/collections/[handle]/page';
import ProductPage from '@/app/(pages)/products/[handle]/page';
import SeasonPage from '@/app/(pages)/season/[slug]/page';
import { IMAGE_ITEM } from '@/lib/domain/check-items';
import { collectionView, goldenProducts, productDetail, row, seasonView } from './fixtures';
import { currentSearch } from './navigation-mock';
import { renderPageUi, setupVirtualViewport } from './render-helpers';

vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => h('img', { src, alt }) }));
vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));
vi.mock('@/components/features/collection-detail/load-collection', () => ({ loadCollection: vi.fn() }));
vi.mock('@/components/features/product-detail/load-product', () => ({ loadProduct: vi.fn() }));
vi.mock('@/components/features/season/load-season', () => ({ loadSeason: vi.fn(), loadSeasonPanel: vi.fn() }));

setupVirtualViewport(1600);

const products = goldenProducts(30);
const mounted = (node: ReactNode) => renderPageUi(h('div', null, node));
const search = (sp: Record<string, string> = {}) => Promise.resolve(sp);
const seasonParams = Promise.resolve({ slug: 'christmas' });

beforeEach(() => {
  currentSearch.value = '';
});
afterEach(() => {
  vi.mocked(loadSeason).mockReset();
});

describe('Collection page: image check hint (row 12)', () => {
  it('is a link to the Image check page with this collection already chosen, not a Claude Code command', async () => {
    vi.mocked(loadCollection).mockResolvedValue(ok(collectionView(products)));
    const view = mounted(await CollectionPage({ params: Promise.resolve({ handle: 'holiday-card-packs' }), searchParams: search() }));
    const link = screen.getByRole('link', { name: 'mở màn Kiểm tra ảnh' });
    expect(link.getAttribute('href')).toBe('/image-check?collection=holiday-card-packs');
    expect(view.container.textContent).toContain('bấm Chuẩn bị rồi làm theo các bước');
    expect(view.container.textContent).not.toContain('/check-images');
    expect(view.container.textContent).not.toContain('Claude Code');
  });

  it('the Done-all-Pass confirmation says it covers the whole collection and ignores the filters (row 5)', async () => {
    vi.mocked(loadCollection).mockResolvedValue(ok(collectionView(products)));
    mounted(await CollectionPage({ params: Promise.resolve({ handle: 'holiday-card-packs' }), searchParams: search({ issues: '1' }) }));
    await userEvent.click(screen.getByRole('button', { name: /^Done mọi sản phẩm PASS/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/sản phẩm của cả collection\?$/)).toBeTruthy();
    expect(within(dialog).getByText(/^Không theo bộ lọc đang chọn\./)).toBeTruthy();
  });
});

describe('Product page (rows 13, 15, 16)', () => {
  const detailWithImageRow = (reason: string, detail: Record<string, unknown>) => {
    const base = productDetail();
    const imageRow = row(
      { handle: base.handle, check_item: IMAGE_ITEM, status: 'PENDING', reason, site_value: '', rule_text: '', basis: '[]', detail: JSON.stringify(detail) },
    );
    return { ...base, rows: [...base.rows.filter((r) => r.item !== IMAGE_ITEM), imageRow] };
  };
  const open = async (product: ReturnType<typeof productDetail>) => {
    vi.mocked(loadProduct).mockResolvedValue(ok(product));
    return mounted(await ProductPage({ params: Promise.resolve({ handle: product.handle }) }));
  };

  it('the breadcrumb says Collections where it leads, and the Done panel is called Tình trạng', async () => {
    await open(productDetail());
    expect(screen.getByRole('link', { name: 'Collections' }).getAttribute('href')).toBe('/collections');
    expect(screen.queryByRole('link', { name: 'Sản phẩm' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Tình trạng' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy(); // the button keeps its name
  });

  it('an image check never done shows the "not checked yet" sentence, not the English reason with a command', async () => {
    const view = await open(detailWithImageRow('Not checked yet – ask Claude Code: /check-images xmas', {}));
    const panel = view.container.querySelector('#image-check-slot')!;
    expect(panel.textContent).toContain('Sản phẩm này chưa được kiểm tra ảnh. Chuẩn bị và nhập kết quả ở màn Kiểm tra ảnh.');
    expect(panel.textContent).toContain('Chờ xử lý');
    expect(panel.textContent).not.toContain('Claude Code');
  });

  it('an image check made stale by a change says so and points to the Image check screen', async () => {
    const view = await open(detailWithImageRow('Images or text changed since the image check on 2026-11-01 (was PASS) – ask Claude Code: /check-images xmas', { stale: true }));
    const panel = view.container.querySelector('#image-check-slot')!;
    expect(panel.textContent).toContain('Ảnh hoặc chữ của sản phẩm đã đổi từ lần kiểm tra ảnh trước. Kiểm tra lại ở màn Kiểm tra ảnh.');
    expect(panel.textContent).not.toContain('Claude Code');
  });

  it('a finished image check still shows the checker summary', async () => {
    const base = productDetail();
    const done = row({ handle: base.handle, check_item: IMAGE_ITEM, status: 'PASS', reason: 'Everything matches', site_value: '', rule_text: '', basis: '[]', detail: '{}' });
    const view = await open({ ...base, rows: [...base.rows.filter((r) => r.item !== IMAGE_ITEM), done] });
    expect(view.container.querySelector('#image-check-slot')!.textContent).toContain('Everything matches');
  });

  it('Configuration and License say they come from Odoo', async () => {
    await open(productDetail());
    expect(screen.getAllByText('Configuration (Odoo)').length).toBeGreaterThan(0);
    expect(screen.getAllByText('License (Odoo)').length).toBeGreaterThan(0);
  });
});

describe('Season page: Part B (rows 20, 21)', () => {
  const withSeason = (over: Record<string, unknown>, view = seasonView(products)) => ({ ...view, season: { ...view.season, ...over } });

  it('only old lists: one sentence, no "0 lists not loaded"', async () => {
    vi.mocked(loadSeason).mockResolvedValue(ok(withSeason({ not_loaded: 0, stale: 2, not_on_site: [] })));
    const view = mounted(await SeasonPage({ params: seasonParams, searchParams: search() }));
    expect(screen.getByText('Danh sách này có thể chưa đầy đủ')).toBeTruthy();
    expect(screen.getByText('2 danh sách collection theo mùa cũ hơn 24 giờ. Bấm Làm mới danh sách và check.')).toBeTruthy();
    expect(view.container.textContent).not.toMatch(/\b0 danh sách/);
  });

  it('lists never loaded, with or without old ones, keep their sentences', async () => {
    vi.mocked(loadSeason).mockResolvedValue(ok(withSeason({ not_loaded: 1, stale: 1, not_on_site: [] })));
    mounted(await SeasonPage({ params: seasonParams, searchParams: search() }));
    expect(screen.getByText('1 danh sách collection theo mùa chưa tải. Bấm Làm mới danh sách và check.')).toBeTruthy();
  });

  it('an empty Part B with no filter says it is really empty', async () => {
    vi.mocked(loadSeason).mockResolvedValue(ok({ ...seasonView(products), products: [], total: 0, shown_count: 0 }));
    mounted(await SeasonPage({ params: seasonParams, searchParams: search() }));
    expect(screen.getByText('Phần B chưa có sản phẩm nào')).toBeTruthy();
    expect(screen.getByText(/^Mọi sản phẩm Odoo của dịp này đã nằm trong một collection theo mùa, hoặc đã Done/)).toBeTruthy();
    expect(screen.queryByText('Không có sản phẩm nào khớp bộ lọc')).toBeNull();
  });

  it('an empty Part B with a filter set keeps the "no match" message', async () => {
    vi.mocked(loadSeason).mockResolvedValue(ok({ ...seasonView(products), products: [], total: 0, shown_count: 0 }));
    mounted(await SeasonPage({ params: seasonParams, searchParams: search({ issues: '1' }) }));
    expect(screen.getByText('Không có sản phẩm nào khớp bộ lọc')).toBeTruthy();
    expect(screen.queryByText('Phần B chưa có sản phẩm nào')).toBeNull();
  });

  it('a collection page keeps the filter message when empty', async () => {
    vi.mocked(loadCollection).mockResolvedValue(ok({ ...collectionView(products), products: [], total: 0, shown_count: 0 }));
    mounted(await CollectionPage({ params: Promise.resolve({ handle: 'holiday-card-packs' }), searchParams: search() }));
    expect(screen.getByText('Không có sản phẩm nào khớp bộ lọc')).toBeTruthy();
  });
});
