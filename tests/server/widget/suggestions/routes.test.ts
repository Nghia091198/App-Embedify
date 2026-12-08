import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getHaravanSessionById, updateSessionTokens, refreshTokens, listBlocksForContent, fetchContentDetail, fetchProductIndexPage } = vi.hoisted(
  () => ({
    getHaravanSessionById: vi.fn(),
    updateSessionTokens: vi.fn(),
    refreshTokens: vi.fn(),
    listBlocksForContent: vi.fn(),
    fetchContentDetail: vi.fn(),
    fetchProductIndexPage: vi.fn(),
  }),
);

vi.mock('@/server/db/sessionStore.js', () => ({ getHaravanSessionById, updateSessionTokens }));
vi.mock('@/server/haravan/auth/oauth.js', () => ({ refreshTokens }));
vi.mock('@/server/db/widgetBlocks.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/server/db/widgetBlocks')>()),
  listBlocksForContent,
}));
vi.mock('@/server/widget/contents/fetchContentDetail.js', () => ({ fetchContentDetail }));
vi.mock('@/server/haravan/services/products.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/server/haravan/services/products')>()),
  fetchProductIndexPage,
}));
vi.mock('@/server/widget/suggestions/constants.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/server/widget/suggestions/constants')>()),
  PRODUCT_INDEX_WAIT_MS: 30,
}));
vi.mock('@/server/widget/publicApi/handlers.js', () => ({ loadPublicBlocks: vi.fn() }));
vi.mock('@/server/api/storefrontProxy.js', () => ({ addToStorefrontCart: vi.fn() }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { buildHonoApp, HONO_ROUTES } from '@/server/hono/app';
import { ProductCatalogError } from '@/server/haravan/services/products';
import { productIndexCache } from '@/server/widget/suggestions/productIndexCache';
import { ApiRoute } from '@/shared/constants/apiRoutes';
import { rawProduct } from './fixtures';

const ORG_ID = '200000883969';
const CATALOG = [
  rawProduct(1, { title: 'Legging pilates cao cấp', updated_at: '2026-01-01T00:00:00Z' }),
  rawProduct(2, { title: 'Quần legging đen', updated_at: '2026-03-01T00:00:00Z' }),
  rawProduct(3, { title: 'Legging hết hàng', available: false }),
  rawProduct(4, { title: 'Legging đang ẩn', published: false, published_at: null }),
  rawProduct(5, { title: 'Mũ lưỡi trai', updated_at: '2026-05-01T00:00:00Z' }),
  rawProduct(6, { title: 'Sonata legging', updated_at: '2026-02-01T00:00:00Z' }),
];

function sessionRow() {
  return {
    id: 'sess-1',
    user_sub: 'user-1',
    user_email: null,
    user_name: null,
    orgid: ORG_ID,
    orgname: 'Shop',
    access_token: 'access-1',
    id_token: null,
    refresh_token: 'refresh-1',
    token_expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    scope: null,
    shop_info: null,
  };
}

const get = (url: string, cookie: string | null = 'wg_sid=sess-1') =>
  buildHonoApp().request(url, { headers: cookie ? { Cookie: cookie } : {} });
const URL_PAGE = '/api/admin/contents/page/10/suggestions';
const idsOf = (body: { items: { product: { id: string } }[] }) => body.items.map((item) => item.product.id);

describe('GET /api/admin/contents/:type/:id/suggestions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    productIndexCache.clear();
    getHaravanSessionById.mockResolvedValue(sessionRow());
    listBlocksForContent.mockResolvedValue([]);
    fetchContentDetail.mockResolvedValue({ id: '10', title: 'Legging pilates cho mùa đông', handle: 'p', body_html: '<p>Chọn legging pilates</p>' });
    fetchProductIndexPage.mockImplementation(async (_token: string, page: number) => (page === 1 ? CATALOG : []));
  });

  it('đã đăng ký trong HONO_ROUTES', () => {
    expect(HONO_ROUTES).toContain(ApiRoute.AdminContentSuggestions);
  });

  it('thiếu cookie → 401, không đọc gì', async () => {
    const res = await get(URL_PAGE, null);
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: 'unauthorized', request_id: expect.any(String) });
    expect(fetchProductIndexPage).not.toHaveBeenCalled();
    expect(fetchContentDetail).not.toHaveBeenCalled();
  });

  it('loại nội dung sai → 400 bad_params', async () => {
    const res = await get('/api/admin/contents/xyz/10/suggestions');
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'bad_params' });
    expect(fetchProductIndexPage).not.toHaveBeenCalled();
  });

  it('bài viết thiếu blog_id → 400 blog_id_required', async () => {
    const res = await get('/api/admin/contents/article/5/suggestions');
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'blog_id_required' });
    expect(fetchProductIndexPage).not.toHaveBeenCalled();
  });

  it('bài viết có blog_id: truyền blog_id xuống hàm đọc nội dung', async () => {
    await get('/api/admin/contents/article/5/suggestions?blog_id=9');
    expect(fetchContentDetail).toHaveBeenCalledWith('access-1', { type: 'article', id: '5', blogId: '9' });
  });

  it('trả gợi ý liên quan, no-store, chỉ sản phẩm còn hàng và đang hiện, khớp theo từ', async () => {
    const res = await get(URL_PAGE);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const body = await res.json();
    expect(body.basis).toBe('related');
    expect(idsOf(body)).toEqual(['1']);
    expect(body.items[0]).toMatchObject({
      score: expect.any(Number),
      matched: ['legging pilates'],
      product: { id: '1', title: 'Legging pilates cao cấp', available: true, published: true },
    });
    expect(JSON.stringify(body)).not.toContain('hết hàng');
    expect(JSON.stringify(body)).not.toContain('đang ẩn');
  });

  it('loại các sản phẩm đã có trong bất kỳ block nào của nội dung này', async () => {
    listBlocksForContent.mockResolvedValue([{ product_ids: ['2'] }, { product_ids: ['1'] }]);
    const body = await (await get(URL_PAGE)).json();
    expect(idsOf(body)).toEqual(['5', '6']);
    expect(idsOf(body)).not.toContain('1');
    expect(idsOf(body)).not.toContain('2');
    expect(listBlocksForContent).toHaveBeenCalledWith(ORG_ID, 'page', '10');
  });

  it('soạn mô tả sản phẩm thì không gợi ý chính sản phẩm đó', async () => {
    fetchContentDetail.mockResolvedValue({ id: '2', title: 'Quần legging đen', handle: 'q', body_html: '' });
    const body = await (await get('/api/admin/contents/product/2/suggestions')).json();
    expect(idsOf(body)).not.toContain('2');
    expect(idsOf(body)).toEqual(['5', '6', '1']);
  });

  it('không có sản phẩm liên quan thì basis recent: còn hàng, mới cập nhật trước, không trộn', async () => {
    fetchContentDetail.mockResolvedValue({ id: '10', title: 'Chính sách đổi trả', handle: 'p', body_html: '' });
    const body = await (await get(URL_PAGE)).json();
    expect(body.basis).toBe('recent');
    expect(idsOf(body)).toEqual(['5', '2', '6', '1']);
    expect(body.items.every((item: { score: number; matched: string[] }) => item.score === 0 && item.matched.length === 0)).toBe(true);
  });

  it('catalog đủ lớn: cụm khớp đứng đầu, matched là cụm, điểm làm tròn 3 chữ số', async () => {
    fetchProductIndexPage.mockImplementation(async (_token: string, page: number) =>
      page === 1
        ? [
            rawProduct(1, { title: 'Legging pilates cao cấp' }),
            rawProduct(2, { title: 'Legging pilates co giãn' }),
            rawProduct(3, { title: 'Quần legging đen' }),
            ...Array.from({ length: 30 }, (_, i) => rawProduct(100 + i, { title: `Phụ kiện qz${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}` })),
          ]
        : [],
    );
    const body = await (await get(URL_PAGE)).json();
    expect(body.basis).toBe('related');
    expect(idsOf(body).slice(0, 2).sort()).toEqual(['1', '2']);
    expect(body.items[0].matched).toEqual(['legging pilates']);
    expect(idsOf(body).some((id: string) => Number(id) >= 100)).toBe(false);
    for (const item of body.items) expect(Math.round(item.score * 1000) / 1000).toBe(item.score);
  });

  it('trả tối đa 12 mục', async () => {
    fetchProductIndexPage.mockImplementation(async (_token: string, page: number) =>
      page === 1 ? Array.from({ length: 30 }, (_, i) => rawProduct(i + 1, { title: `Legging ${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}` })) : [],
    );
    expect(idsOf(await (await get(URL_PAGE)).json())).toHaveLength(12);
  });

  it('nội dung không tồn tại → 404 not_found', async () => {
    fetchContentDetail.mockResolvedValue(null);
    const res = await get(URL_PAGE);
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: 'not_found' });
  });

  it('chỉ mục dựng một lần cho nhiều request, dùng token và org của session', async () => {
    await Promise.all([get(URL_PAGE), get(URL_PAGE)]);
    await get(URL_PAGE);
    const pages = fetchProductIndexPage.mock.calls.map((call) => call[1]);
    expect(pages).toEqual([1, 2]);
    expect(fetchProductIndexPage.mock.calls.every((call) => call[0] === 'access-1')).toBe(true);
    expect(productIndexCache.cachedOrgIds()).toEqual([ORG_ID]);
  });

  it('dựng chỉ mục lỗi → 503, không lưu; request sau dựng lại từ đầu', async () => {
    fetchProductIndexPage.mockRejectedValueOnce(new ProductCatalogError(1, 500, 'http'));
    const failed = await get(URL_PAGE);
    expect(failed.status).toBe(503);
    expect(await failed.json()).toMatchObject({ error: 'service_unavailable', request_id: expect.any(String) });
    expect(productIndexCache.has(ORG_ID)).toBe(false);
    const retry = await get(URL_PAGE);
    expect(retry.status).toBe(200);
    expect(fetchProductIndexPage.mock.calls.filter((call) => call[1] === 1)).toHaveLength(2);
  });

  it('catalog lớn dựng lâu: trả ngay preparing, không lỗi; dựng xong thì lần hỏi sau có gợi ý', async () => {
    let releaseFirstPage: () => void = () => undefined;
    fetchProductIndexPage.mockImplementation(
      (_token: string, page: number) =>
        new Promise((resolve) => {
          if (page === 1) releaseFirstPage = () => resolve(CATALOG);
          else resolve([]);
        }),
    );
    const first = await get(URL_PAGE);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ items: [], basis: 'recent', preparing: true });
    releaseFirstPage();
    await vi.waitFor(() => expect(productIndexCache.has(ORG_ID)).toBe(true));
    const next = await (await get(URL_PAGE)).json();
    expect(next.preparing).toBe(false);
    expect(idsOf(next)).toEqual(['1']);
  });

  it('dựng chỉ mục chạy ở chế độ nền để nhường Haravan cho việc người dùng đang chờ', async () => {
    const { currentCallPriority } = await import('@/server/haravan/api/callPriority');
    const priorities: string[] = [];
    fetchProductIndexPage.mockImplementation(async (_token: string, page: number) => {
      priorities.push(currentCallPriority());
      return page === 1 ? CATALOG : [];
    });
    await get(URL_PAGE);
    expect(priorities.length).toBeGreaterThan(0);
    expect(new Set(priorities)).toEqual(new Set(['background']));
  });
});
