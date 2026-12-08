import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getHaravanSessionById, updateSessionTokens, refreshTokens, listDistinctConfiguredContentKeys, countHaravanContents, warmProductIndex } = vi.hoisted(
  () => ({
    warmProductIndex: vi.fn(),
    getHaravanSessionById: vi.fn(),
    updateSessionTokens: vi.fn(),
    refreshTokens: vi.fn(),
    listDistinctConfiguredContentKeys: vi.fn(),
    countHaravanContents: vi.fn(),
  }),
);

vi.mock('@/server/db/sessionStore.js', () => ({ getHaravanSessionById, updateSessionTokens }));
vi.mock('@/server/haravan/auth/oauth.js', () => ({ refreshTokens }));
vi.mock('@/server/db/widgetBlocksConfigured.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/server/db/widgetBlocksConfigured')>()),
  listDistinctConfiguredContentKeys,
}));
vi.mock('@/server/haravan/services/contentCounts.js', () => ({ countHaravanContents }));
vi.mock('@/server/widget/suggestions/loadSuggestions.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/server/widget/suggestions/loadSuggestions')>()),
  warmProductIndex,
}));
vi.mock('@/server/widget/publicApi/handlers.js', () => ({ loadPublicBlocks: vi.fn() }));
vi.mock('@/server/api/storefrontProxy.js', () => ({ addToStorefrontCart: vi.fn() }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { buildHonoApp, HONO_ROUTES } from '@/server/hono/app';
import { ApiRoute } from '@/shared/constants/apiRoutes';
import { clearContentTotalsCache } from '@/server/widget/contents/contentTotalsCache';

const ORG_ID = '200000883969';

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

const get = (cookie: string | null = 'wg_sid=sess-1') =>
  buildHonoApp().request('/api/admin/content-counts', { headers: cookie ? { Cookie: cookie } : {} });

describe('GET /api/admin/content-counts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearContentTotalsCache();
    getHaravanSessionById.mockResolvedValue(sessionRow());
    countHaravanContents.mockResolvedValue({ article: 23, page: 9, product: 46 });
    listDistinctConfiguredContentKeys.mockImplementation(async (_org: string, type: string) =>
      Array.from({ length: type === 'article' ? 7 : type === 'page' ? 3 : 12 }, (_, i) => ({ content_id: String(i) })),
    );
  });

  it('đã đăng ký trong HONO_ROUTES', () => {
    expect(HONO_ROUTES).toContain(ApiRoute.AdminContentCounts);
  });

  it('thiếu cookie → 401, không truy vấn gì', async () => {
    const res = await get(null);
    expect(res.status).toBe(401);
    expect(countHaravanContents).not.toHaveBeenCalled();
    expect(listDistinctConfiguredContentKeys).not.toHaveBeenCalled();
  });

  it('trả tổng và số đã có block theo từng loại, no-store, đúng org', async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      article: { total: 23, configured: 7 },
      page: { total: 9, configured: 3 },
      product: { total: 46, configured: 12 },
    });
    expect(listDistinctConfiguredContentKeys.mock.calls.every((call) => call[0] === ORG_ID)).toBe(true);
    expect(countHaravanContents).toHaveBeenCalledWith('access-1');
  });

  it('đếm Haravan lỗi thì total null nhưng vẫn trả 200', async () => {
    countHaravanContents.mockRejectedValue(new Error('haravan down'));
    const body = await (await get()).json();
    expect(body.article).toEqual({ total: null, configured: 7 });
  });

  it('một loại không đếm được thì chỉ loại đó null', async () => {
    countHaravanContents.mockResolvedValue({ article: null, page: 9, product: 46 });
    const body = await (await get()).json();
    expect(body.article.total).toBeNull();
    expect(body.page.total).toBe(9);
  });

  it('DB lỗi → 503 service_unavailable', async () => {
    listDistinctConfiguredContentKeys.mockRejectedValue(new Error('db down'));
    const res = await get();
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: 'service_unavailable', request_id: expect.any(String) });
  });

  it('mở danh sách thì làm ấm chỉ mục gợi ý của đúng shop (chạy nền, không chờ)', async () => {
    await get();
    expect(warmProductIndex).toHaveBeenCalledTimes(1);
    expect(warmProductIndex.mock.calls[0]?.[0]).toMatchObject({ orgId: ORG_ID, token: 'access-1' });
  });

  it('số tổng Haravan được nhớ tạm: mở lại danh sách không đếm lại', async () => {
    await get();
    await get();
    expect(countHaravanContents).toHaveBeenCalledTimes(1);
    expect(listDistinctConfiguredContentKeys.mock.calls.length).toBeGreaterThan(3);
  });

  it('lần đếm lỗi hoặc thiếu loại thì không nhớ, lần sau đếm lại', async () => {
    countHaravanContents.mockResolvedValueOnce({ article: null, page: 9, product: 46 });
    await get();
    await get();
    expect(countHaravanContents).toHaveBeenCalledTimes(2);
  });
});
