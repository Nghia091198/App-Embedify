import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getHaravanSessionById, updateSessionTokens, refreshTokens, listHistoryPage, listHistoryActors } = vi.hoisted(() => ({
  getHaravanSessionById: vi.fn(),
  updateSessionTokens: vi.fn(),
  refreshTokens: vi.fn(),
  listHistoryPage: vi.fn(),
  listHistoryActors: vi.fn(),
}));

vi.mock('@/server/db/sessionStore.js', () => ({ getHaravanSessionById, updateSessionTokens }));
vi.mock('@/server/haravan/auth/oauth.js', () => ({ refreshTokens }));
vi.mock('@/server/db/widgetBlockHistory.js', () => ({ listHistoryPage, listHistoryActors }));
vi.mock('@/server/widget/publicApi/handlers.js', () => ({ loadPublicBlocks: vi.fn() }));
vi.mock('@/server/api/storefrontProxy.js', () => ({ addToStorefrontCart: vi.fn() }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { buildHonoApp, HONO_ROUTES } from '@/server/hono/app';
import { logger } from '@/server/lib/logger.js';
import { ApiRoute } from '@/shared/constants/apiRoutes';
import { decodeHistoryCursor, encodeHistoryCursor } from '@/shared/lib/historyCursor';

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

function record(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    content_type: 'article',
    content_id: '5',
    content_blog_id: '9',
    content_title: 'Bài 1',
    action: 'updated',
    block_index: 0,
    block_label: 'Block sản phẩm 1',
    actor_sub: 's1',
    actor_name: 'An',
    actor_email: 'an@shop.test',
    product_changes: [],
    setting_changes: [],
    created_at: '2026-11-17T03:00:00.000Z',
    ...overrides,
  };
}

const get = (url: string, cookie: string | null = 'wg_sid=sess-1') =>
  buildHonoApp().request(url, { headers: cookie ? { Cookie: cookie } : {} });

describe('GET /api/admin/history', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getHaravanSessionById.mockResolvedValue(sessionRow());
    listHistoryPage.mockResolvedValue({ records: [record('2'), record('1')], hasMore: false });
    listHistoryActors.mockResolvedValue([
      { actor_sub: 's1', actor_name: 'An', actor_email: 'an@shop.test' },
      { actor_sub: null, actor_name: 'Shop Xinh', actor_email: null },
    ]);
  });

  it('đã đăng ký trong HONO_ROUTES', () => {
    expect(ApiRoute.AdminHistory).toBe('/api/admin/history');
    expect(HONO_ROUTES).toContain(ApiRoute.AdminHistory);
  });

  it('thiếu cookie → 401, không truy vấn DB', async () => {
    const res = await get('/api/admin/history', null);
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: 'unauthorized', request_id: expect.any(String) });
    expect(listHistoryPage).not.toHaveBeenCalled();
  });

  it('cursor sai → 400 bad_params, không truy vấn DB', async () => {
    const res = await get('/api/admin/history?cursor=rac');
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'bad_params', request_id: expect.any(String) });
    expect(listHistoryPage).not.toHaveBeenCalled();
  });

  it('trang đầu: items, next_cursor null, actors, no-store', async () => {
    const res = await get('/api/admin/history');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const body = await res.json();
    expect(body.next_cursor).toBeNull();
    expect(body.items).toHaveLength(2);
    expect(body.items[0]).toMatchObject({
      id: '2',
      content_blog_id: '9',
      actor: { key: 'sub:s1', name: 'An', email: 'an@shop.test' },
    });
    expect(body.items[0]).not.toHaveProperty('actor_sub');
    expect(body.items[0]).not.toHaveProperty('actor_email');
    expect(body.actors).toEqual([
      { key: 'sub:s1', name: 'An', email: 'an@shop.test' },
      { key: 'unknown', name: null, email: null },
    ]);
    expect(listHistoryActors).toHaveBeenCalledWith(ORG_ID, 1000, expect.any(String));
  });

  it('chuyển bộ lọc xuống DB theo org của session; range mặc định 7 ngày', async () => {
    await get('/api/admin/history?type=page&user=sub:s1&limit=10');
    const [orgId, query] = listHistoryPage.mock.calls[0] as [string, Record<string, unknown>];
    expect(orgId).toBe(ORG_ID);
    expect(query).toMatchObject({ contentType: 'page', user: { kind: 'sub', sub: 's1' }, limit: 10 });
    const since = new Date(String(query.since)).getTime();
    expect(Date.now() - since).toBeGreaterThan(7 * 24 * 3600 * 1000 - 60_000);
    expect(Date.now() - since).toBeLessThan(7 * 24 * 3600 * 1000 + 60_000);
  });

  it('range=all chỉ xem được 6 tháng gần nhất (180 ngày), dù dữ liệu trong DB giữ 8 tháng', async () => {
    await get('/api/admin/history?range=all');
    const since = new Date(String((listHistoryPage.mock.calls[0] as [string, Record<string, unknown>])[1].since)).getTime();
    const days = (Date.now() - since) / 86_400_000;
    expect(days).toBeGreaterThan(179.9);
    expect(days).toBeLessThan(180.1);
    const actorsSince = new Date(String(listHistoryActors.mock.calls[0]?.[2])).getTime();
    expect(Math.abs(actorsSince - since)).toBeLessThan(60_000);
  });

  it('còn trang sau thì trả next_cursor trỏ tới dòng cuối', async () => {
    listHistoryPage.mockResolvedValue({ records: [record('9', { created_at: '2026-11-17T05:00:00.000Z' })], hasMore: true });
    const body = await (await get('/api/admin/history')).json();
    expect(decodeHistoryCursor(body.next_cursor)).toEqual({ createdAt: '2026-11-17T05:00:00.000Z', id: '9' });
  });

  it('trang kế (có cursor): không trả actors, không truy vấn actors', async () => {
    const cursor = encodeHistoryCursor({ createdAt: '2026-11-17T05:00:00.000Z', id: '9' });
    const body = await (await get(`/api/admin/history?cursor=${cursor}`)).json();
    expect(body).not.toHaveProperty('actors');
    expect(listHistoryActors).not.toHaveBeenCalled();
    expect((listHistoryPage.mock.calls[0] as [string, Record<string, unknown>])[1].cursor).toEqual({
      createdAt: '2026-11-17T05:00:00.000Z',
      id: '9',
    });
  });

  it('dòng cũ lưu tên shop làm người sửa thì không hiện tên shop', async () => {
    listHistoryPage.mockResolvedValue({
      records: [record('3', { actor_sub: null, actor_name: 'shop xinh', actor_email: null })],
      hasMore: false,
    });
    const body = await (await get('/api/admin/history')).json();
    expect(body.items[0].actor).toBeNull();
  });

  it('lỗi DB → không lộ email trong log', async () => {
    listHistoryPage.mockRejectedValue(new Error('db down'));
    const res = await get('/api/admin/history');
    expect(res.status).toBe(500);
    const logged = JSON.stringify([
      ...vi.mocked(logger).mock.calls,
      ...vi.mocked(logger.error).mock.calls,
      ...vi.mocked(logger.warn).mock.calls,
    ]);
    expect(logged).not.toContain('an@shop.test');
  });
});
