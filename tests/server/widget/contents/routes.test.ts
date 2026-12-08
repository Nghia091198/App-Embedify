import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getHaravanSessionById, updateSessionTokens, refreshTokens, loadAdminContentList } = vi.hoisted(() => ({
  getHaravanSessionById: vi.fn(),
  updateSessionTokens: vi.fn(),
  refreshTokens: vi.fn(),
  loadAdminContentList: vi.fn(),
}));

vi.mock('@/server/db/sessionStore.js', () => ({ getHaravanSessionById, updateSessionTokens }));
vi.mock('@/server/haravan/auth/oauth.js', () => ({ refreshTokens }));
vi.mock('@/server/widget/contents/loadAdminContentList.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/server/widget/contents/loadAdminContentList')>()),
  loadAdminContentList,
}));
vi.mock('@/server/widget/publicApi/handlers.js', () => ({ loadPublicBlocks: vi.fn() }));
vi.mock('@/server/api/storefrontProxy.js', () => ({ addToStorefrontCart: vi.fn() }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { buildHonoApp, HONO_ROUTES } from '@/server/hono/app';
import { logger } from '@/server/lib/logger.js';
import { getRequestContext } from '@/server/lib/requestContext';
import { DatabaseUnavailableError } from '@/server/widget/contents/loadAdminContentList';
import { ApiRoute } from '@/shared/constants/apiRoutes';

const ORG_ID = '200000883969';
const OK_BODY = {
  items: [{ id: '1', title: 'Bài 1', handle: 'bai-1', block_count: 2, product_count: 7, out_of_stock_count: 3 }],
  page: 1,
  page_size: 20,
  has_more: false,
  truncated: false,
  scanned: 1,
};

function sessionRow(overrides: Record<string, unknown> = {}) {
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
    ...overrides,
  };
}

const get = (url: string, cookie: string | null = 'wg_sid=sess-1') =>
  buildHonoApp().request(url, { headers: cookie ? { Cookie: cookie } : {} });

describe('GET /api/admin/contents/:type', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getHaravanSessionById.mockResolvedValue(sessionRow());
    loadAdminContentList.mockResolvedValue(OK_BODY);
  });

  it('đã đăng ký trong HONO_ROUTES và ApiRoute', () => {
    expect(ApiRoute.AdminContentsByType).toBe('/api/admin/contents/:type');
    expect(HONO_ROUTES).toContain(ApiRoute.AdminContentsByType);
  });

  describe('session', () => {
    it('thiếu cookie → 401 unauthorized kèm request_id', async () => {
      const res = await get('/api/admin/contents/article', null);
      expect(res.status).toBe(401);
      expect(await res.json()).toMatchObject({ error: 'unauthorized', request_id: expect.any(String) });
      expect(getHaravanSessionById).not.toHaveBeenCalled();
      expect(loadAdminContentList).not.toHaveBeenCalled();
    });

    it('cookie không có session trong DB → 401 unauthorized', async () => {
      getHaravanSessionById.mockResolvedValue(null);
      const res = await get('/api/admin/contents/article');
      expect(res.status).toBe(401);
      expect(await res.json()).toMatchObject({ error: 'unauthorized' });
    });

    it('401 đến trước kiểm tra tham số', async () => {
      const res = await get('/api/admin/contents/xyz?status=bad', null);
      expect(res.status).toBe(401);
    });

    it('lỗi DB khi đọc session → 500 session_error', async () => {
      getHaravanSessionById.mockRejectedValue(new Error('db down'));
      const res = await get('/api/admin/contents/article');
      expect(res.status).toBe(500);
      expect(await res.json()).toMatchObject({ error: 'session_error' });
      expect(logger.error).toHaveBeenCalledWith('load session failed', expect.objectContaining({ err: expect.any(Error) }));
    });

    it('đọc session bằng đúng id trong cookie wg_sid', async () => {
      await get('/api/admin/contents/article', 'other=1; wg_sid=sess-77');
      expect(getHaravanSessionById).toHaveBeenCalledWith('sess-77');
    });

    it('session thiếu org → 403 no_org', async () => {
      getHaravanSessionById.mockResolvedValue(sessionRow({ orgid: null }));
      const res = await get('/api/admin/contents/article');
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ error: 'no_org' });
    });

    it('gắn org_id vào request context cho các log sau đó', async () => {
      let seenOrg: string | null | undefined;
      loadAdminContentList.mockImplementation(async () => {
        seenOrg = getRequestContext()?.orgId;
        return OK_BODY;
      });
      await get('/api/admin/contents/article');
      expect(seenOrg).toBe(ORG_ID);
    });

    it('refresh token lỗi → logger.warn rồi vẫn dùng token cũ, không chặn request', async () => {
      getHaravanSessionById.mockResolvedValue(
        sessionRow({ token_expires_at: new Date(Date.now() + 30 * 1000).toISOString() }),
      );
      refreshTokens.mockRejectedValue(new Error('refresh failed'));
      const res = await get('/api/admin/contents/article');
      expect(res.status).toBe(200);
      expect(logger.warn).toHaveBeenCalledWith(
        'token refresh failed — dùng token hiện tại',
        expect.objectContaining({ org_id: ORG_ID }),
      );
      expect(loadAdminContentList).toHaveBeenCalledWith(expect.objectContaining({ token: 'access-1' }));
    });
  });

  describe('tham số', () => {
    it('type sai → 400 bad_params kèm danh sách trường sai', async () => {
      const res = await get('/api/admin/contents/articles');
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ error: 'bad_params', issues: [{ path: 'type' }] });
      expect(loadAdminContentList).not.toHaveBeenCalled();
    });

    it('status sai → 400 bad_params', async () => {
      const res = await get('/api/admin/contents/article?status=all');
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ error: 'bad_params', issues: [{ path: 'status' }] });
      expect(loadAdminContentList).not.toHaveBeenCalled();
    });

    it('không có q, status, page → mặc định', async () => {
      await get('/api/admin/contents/product');
      expect(loadAdminContentList).toHaveBeenCalledWith({
        orgId: ORG_ID,
        token: 'access-1',
        type: 'product',
        q: '',
        status: undefined,
        page: 1,
        pageSize: 20,
      });
    });

    it('chuyển page_size hợp lệ 20, 50, 100; giá trị khác về 20', async () => {
      for (const [raw, expected] of [['50', 50], ['100', 100], ['20', 20], ['30', 20], ['abc', 20], ['1000', 20]] as const) {
        loadAdminContentList.mockClear();
        await get(`/api/admin/contents/product?page_size=${raw}`);
        expect(loadAdminContentList).toHaveBeenCalledWith(expect.objectContaining({ pageSize: expected }));
      }
    });

    it('chuyển đúng status, q đã cắt khoảng trắng và page', async () => {
      await get('/api/admin/contents/page?status=configured&q=%20giao%20h%C3%A0ng%20&page=3');
      expect(loadAdminContentList).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'page', status: 'configured', q: 'giao hàng', page: 3 }),
      );
      await get('/api/admin/contents/page?status=empty');
      expect(loadAdminContentList).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'empty' }));
    });

    it.each(['0', '-1', '10000', 'abc', '2.5', ''])('page=%s → bỏ qua, dùng trang 1', async (page) => {
      const res = await get(`/api/admin/contents/article?page=${page}`);
      expect(res.status).toBe(200);
      expect(loadAdminContentList).toHaveBeenCalledWith(expect.objectContaining({ page: 1 }));
    });

    it('q dài hơn 200 ký tự bị cắt, q lặp tham số bị bỏ qua', async () => {
      await get(`/api/admin/contents/article?q=${'a'.repeat(300)}`);
      expect((loadAdminContentList.mock.calls[0]?.[0] as { q: string }).q).toHaveLength(200);
      await get('/api/admin/contents/article?q=a&q=b');
      expect((loadAdminContentList.mock.calls[1]?.[0] as { q: string }).q).toBe('');
    });
  });

  describe('kết quả', () => {
    it('trả nguyên body, no-store, có block_count, product_count, out_of_stock_count', async () => {
      const res = await get('/api/admin/contents/article');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(await res.json()).toEqual(OK_BODY);
    });

    it('chạm giới hạn → log logger(fn, api) kèm số đã quét', async () => {
      loadAdminContentList.mockResolvedValue({ ...OK_BODY, truncated: true, scanned: 200, has_more: false });
      const res = await get('/api/admin/contents/article?status=configured&q=a');
      expect(res.status).toBe(200);
      expect(logger).toHaveBeenCalledWith(
        'listAdminContents',
        '/api/admin/contents/:type',
        undefined,
        expect.objectContaining({ org_id: ORG_ID, content_type: 'article', status: 'configured', scanned: 200, truncated: true }),
      );
    });

    it('không chạm giới hạn → không log truncated', async () => {
      await get('/api/admin/contents/article');
      expect(logger).not.toHaveBeenCalled();
    });

    it('lỗi DB khi đếm → 503 service_unavailable, có log', async () => {
      loadAdminContentList.mockRejectedValue(new DatabaseUnavailableError('database query failed'));
      const res = await get('/api/admin/contents/article');
      expect(res.status).toBe(503);
      expect(await res.json()).toMatchObject({ error: 'service_unavailable', request_id: expect.any(String) });
      expect(logger).toHaveBeenCalledWith(
        'listAdminContents',
        '/api/admin/contents/:type',
        expect.any(DatabaseUnavailableError),
        expect.objectContaining({ org_id: ORG_ID }),
      );
    });

    it('lỗi khác → 500 internal_error do onAppError xử lý', async () => {
      loadAdminContentList.mockRejectedValue(new Error('haravan down'));
      const res = await get('/api/admin/contents/article');
      expect(res.status).toBe(500);
      expect(await res.json()).toMatchObject({ error: 'internal_error' });
      expect(logger).toHaveBeenCalledWith('listAdminContents', '/api/admin/contents/:type', expect.any(Error), expect.anything());
    });
  });
});
