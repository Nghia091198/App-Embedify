import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getHaravanSessionById, updateSessionTokens, refreshTokens, listDashboardBlockRows, listHistoryPage, listLatestContentTitles } =
  vi.hoisted(() => ({
    getHaravanSessionById: vi.fn(),
    updateSessionTokens: vi.fn(),
    refreshTokens: vi.fn(),
    listDashboardBlockRows: vi.fn(),
    listHistoryPage: vi.fn(),
    listLatestContentTitles: vi.fn(),
  }));

vi.mock('@/server/db/sessionStore.js', () => ({ getHaravanSessionById, updateSessionTokens }));
vi.mock('@/server/haravan/auth/oauth.js', () => ({ refreshTokens }));
vi.mock('@/server/db/widgetDashboard.js', () => ({ listDashboardBlockRows }));
vi.mock('@/server/db/widgetBlockHistory.js', () => ({ listHistoryPage, listLatestContentTitles }));
vi.mock('@/server/widget/publicApi/handlers.js', () => ({ loadPublicBlocks: vi.fn() }));
vi.mock('@/server/api/storefrontProxy.js', () => ({ addToStorefrontCart: vi.fn() }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { buildHonoApp, HONO_ROUTES } from '@/server/hono/app';
import { ApiRoute } from '@/shared/constants/apiRoutes';

const ORG_ID = '200000883969';

function sessionRow() {
  return {
    id: 'sess-1',
    user_sub: 'user-1',
    user_email: null,
    user_name: null,
    orgid: ORG_ID,
    orgname: 'Shop Xinh',
    access_token: 'access-1',
    id_token: null,
    refresh_token: 'refresh-1',
    token_expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    scope: null,
    shop_info: null,
  };
}

const get = (cookie: string | null = 'wg_sid=sess-1') =>
  buildHonoApp().request('/api/admin/dashboard', { headers: cookie ? { Cookie: cookie } : {} });

describe('GET /api/admin/dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getHaravanSessionById.mockResolvedValue(sessionRow());
    listDashboardBlockRows.mockResolvedValue({
      rows: [
        { content_type: 'page', content_id: '2', blog_id: null, product_ids: ['1', '2'], products_cache: [{ available: false }, { available: true }] },
        { content_type: 'article', content_id: '5', blog_id: '9', product_ids: ['1'], products_cache: [{ available: true }] },
      ],
      truncated: false,
    });
    listHistoryPage.mockResolvedValue({
      records: [
        {
          id: 'h1',
          content_type: 'page',
          content_id: '2',
          content_blog_id: null,
          content_title: 'Trang',
          action: 'removed',
          block_index: 0,
          block_label: 'B',
          actor_sub: 's1',
          actor_name: 'An',
          actor_email: 'an@shop.test',
          product_changes: [],
          setting_changes: [],
          created_at: '2026-11-17T03:00:00.000Z',
        },
      ],
      hasMore: false,
    });
    listLatestContentTitles.mockResolvedValue(new Map([['page:2', 'Trang chính sách']]));
  });

  it('đã đăng ký trong HONO_ROUTES', () => {
    expect(HONO_ROUTES).toContain(ApiRoute.AdminDashboard);
  });

  it('thiếu cookie → 401, không truy vấn DB', async () => {
    const res = await get(null);
    expect(res.status).toBe(401);
    expect(listDashboardBlockRows).not.toHaveBeenCalled();
  });

  it('trả số liệu, mục cần xử lý có tên, hoạt động gần đây, no-store', async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const body = await res.json();
    expect(body.stats).toEqual({
      contents_with_blocks: { article: 1, page: 1, product: 0 },
      block_count: 2,
      product_count: 3,
      out_of_stock_count: 1,
    });
    expect(body.attention).toEqual([
      { content_type: 'page', content_id: '2', content_blog_id: null, title: 'Trang chính sách', out_of_stock_count: 1 },
    ]);
    expect(body.recent[0]).toMatchObject({ id: 'h1', actor: { key: 'sub:s1', name: 'An' } });
    expect(body.recent[0]).not.toHaveProperty('actor_email');
    expect(body.truncated).toBe(false);
  });

  it('chỉ truy vấn trong org của session', async () => {
    await get();
    expect(listDashboardBlockRows.mock.calls[0]?.[0]).toBe(ORG_ID);
    expect(listHistoryPage.mock.calls[0]?.[0]).toBe(ORG_ID);
    expect(listHistoryPage.mock.calls[0]?.[1]).toMatchObject({ limit: 5 });
  });

  it('hoạt động gần đây chỉ lấy trong 6 tháng (180 ngày)', async () => {
    await get();
    const since = new Date(String((listHistoryPage.mock.calls[0] as [string, { since?: string }])[1].since)).getTime();
    const days = (Date.now() - since) / 86_400_000;
    expect(days).toBeGreaterThan(179.9);
    expect(days).toBeLessThan(180.1);
  });

  it('thiếu tên nội dung thì title là null', async () => {
    listLatestContentTitles.mockResolvedValue(new Map());
    const body = await (await get()).json();
    expect(body.attention[0].title).toBeNull();
  });

  it('báo truncated khi quá giới hạn dòng', async () => {
    listDashboardBlockRows.mockResolvedValue({ rows: [], truncated: true });
    const body = await (await get()).json();
    expect(body.truncated).toBe(true);
    expect(listLatestContentTitles).toHaveBeenCalledWith(ORG_ID, []);
  });
});
