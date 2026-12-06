import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

const {
  getHaravanSessionById,
  updateSessionTokens,
  refreshTokens,
  callWidgetEventsSummary,
  listWidgetEvents,
  listEventOccurredAt,
  listProductCacheRows,
  listContentBlogIds,
  listLatestContentTitles,
  fetchProductSnapshotsByIds,
} = vi.hoisted(() => ({
  getHaravanSessionById: vi.fn(),
  updateSessionTokens: vi.fn(),
  refreshTokens: vi.fn(),
  callWidgetEventsSummary: vi.fn(),
  listWidgetEvents: vi.fn(),
  listEventOccurredAt: vi.fn(),
  listProductCacheRows: vi.fn(),
  listContentBlogIds: vi.fn(),
  listLatestContentTitles: vi.fn(),
  fetchProductSnapshotsByIds: vi.fn(),
}));

vi.mock('@/server/db/sessionStore.js', () => ({ getHaravanSessionById, updateSessionTokens }));
vi.mock('@/server/haravan/auth/oauth.js', () => ({ refreshTokens }));
vi.mock('@/server/db/widgetEventsReport.js', () => ({
  callWidgetEventsSummary,
  listWidgetEvents,
  listEventOccurredAt,
  listProductCacheRows,
  listContentBlogIds,
}));
vi.mock('@/server/db/widgetBlockHistory.js', () => ({ listLatestContentTitles, listHistoryPage: vi.fn() }));
vi.mock('@/server/haravan/services/products.js', () => ({ fetchProductSnapshotsByIds }));
vi.mock('@/server/widget/publicApi/handlers.js', () => ({ loadPublicBlocks: vi.fn() }));
vi.mock('@/server/api/storefrontProxy.js', () => ({ addToStorefrontCart: vi.fn() }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { buildHonoApp, HONO_ROUTES } from '@/server/hono/app';
import { encodeEventCursor } from '@/server/widget/tracking/report/eventCursor';
import { ApiRoute } from '@/shared/constants/apiRoutes';
import { assistedEventId } from '@/shared/lib/trackingEventIds';

const ORG_ID = '200000883969';
const CLICK_ID = 'ClickEventIdAAAAAAAAAAAA';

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

const get = (path: string, cookie: string | null = 'wg_sid=sess-1') =>
  buildHonoApp().request(path, { headers: cookie ? { Cookie: cookie } : {} });

const cachedProduct = {
  id: '11',
  title: 'Áo khoác dạ',
  featured_image: 'https://img.test/11.jpg',
  variants: [{ id: '111', title: 'Size M' }],
};

function eventRow(overrides: Record<string, unknown> = {}) {
  return {
    event_id: 'EventIdAAAAAAAAAAAAAAAA',
    type: 'atc_direct',
    occurred_at: '2026-12-05T04:48:12.000Z',
    source: 'block',
    method: 'direct',
    quantity: 1,
    block_index: 0,
    content_type: 'article',
    content_id: '5',
    product_id: '11',
    variant_id: '111',
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('TRACKING_ENABLED', 'true');
  getHaravanSessionById.mockResolvedValue(sessionRow());
  listProductCacheRows.mockResolvedValue([{ content_type: 'article', content_id: '5', products_cache: [cachedProduct] }]);
  listLatestContentTitles.mockResolvedValue(new Map([['article:5', 'Top 5 áo khoác dạ mùa đông']]));
  listEventOccurredAt.mockResolvedValue(new Map());
  listContentBlogIds.mockResolvedValue(new Map([['article:5', '9']]));
  fetchProductSnapshotsByIds.mockResolvedValue([]);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('GET /api/admin/tracking/summary', () => {
  beforeEach(() => {
    callWidgetEventsSummary
      .mockResolvedValueOnce({
        totals: { clicks: 86, atc_direct: 15, atc_assisted: 8 },
        buckets: [{ key: '2026-12-05T00:00:00', clicks: 3, atc_direct: 2, atc_assisted: 1 }],
        top_products: [{ product_id: '11', clicks: 21, atc: 7, content_type: 'article', content_id: '5' }],
        top_contents: [{ content_type: 'article', content_id: '5', clicks: 34, atc: 11 }],
      })
      .mockResolvedValueOnce({ totals: { clicks: 77, atc_direct: 10, atc_assisted: 0 } });
  });

  it('đã đăng ký trong HONO_ROUTES', () => {
    expect(HONO_ROUTES).toContain(ApiRoute.AdminTrackingSummary);
    expect(HONO_ROUTES).toContain(ApiRoute.AdminTrackingEvents);
  });

  it('thiếu cookie thì 401 và không truy vấn DB', async () => {
    const res = await get(ApiRoute.AdminTrackingSummary, null);
    expect(res.status).toBe(401);
    expect(callWidgetEventsSummary).not.toHaveBeenCalled();
  });

  it('khoảng thời gian sai thì 400', async () => {
    const res = await get(`${ApiRoute.AdminTrackingSummary}?range=1y`);
    expect(res.status).toBe(400);
    expect(callWidgetEventsSummary).not.toHaveBeenCalled();
  });

  it('mặc định 7 ngày: gọi hàm tổng hợp cho kỳ này và kỳ trước theo múi giờ shop, chỉ trong org của session', async () => {
    const res = await get(ApiRoute.AdminTrackingSummary);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(callWidgetEventsSummary).toHaveBeenCalledTimes(2);
    const [current, previous] = callWidgetEventsSummary.mock.calls.map((call) => call[0]);
    expect(current).toMatchObject({ orgId: ORG_ID, bucket: 'day', timeZone: 'Asia/Ho_Chi_Minh', topLimit: 5 });
    expect(previous).toMatchObject({ orgId: ORG_ID, topLimit: 0 });
    expect(previous.to.getTime()).toBeLessThanOrEqual(current.from.getTime());
  });

  it('trả tổng, kỳ trước, cột, top sản phẩm có tên và ảnh, top nội dung có tiêu đề', async () => {
    const body = await (await get(`${ApiRoute.AdminTrackingSummary}?range=30d`)).json();
    expect(body).toMatchObject({
      tracking_enabled: true,
      range: '30d',
      bucket: 'day',
      time_zone: 'Asia/Ho_Chi_Minh',
      totals: { clicks: 86, atc_direct: 15, atc_assisted: 8 },
      previous: { clicks: 77, atc_direct: 10, atc_assisted: 0 },
    });
    expect(body.buckets).toEqual([{ key: '2026-12-05T00:00:00', clicks: 3, atc_direct: 2, atc_assisted: 1 }]);
    expect(body.top_products).toEqual([
      { product_id: '11', title: 'Áo khoác dạ', image: 'https://img.test/11.jpg', clicks: 21, atc: 7 },
    ]);
    expect(body.top_contents).toEqual([
      { content_type: 'article', content_id: '5', title: 'Top 5 áo khoác dạ mùa đông', clicks: 34, atc: 11 },
    ]);
    expect(listLatestContentTitles).toHaveBeenCalledWith(ORG_ID, ['5']);
  });

  it('nội dung không có tiêu đề trong lịch sử thì title là null', async () => {
    listLatestContentTitles.mockResolvedValue(new Map());
    const body = await (await get(ApiRoute.AdminTrackingSummary)).json();
    expect(body.top_contents[0].title).toBeNull();
  });

  it('tắt tracking thì báo tracking_enabled=false và không truy vấn', async () => {
    vi.stubEnv('TRACKING_ENABLED', 'false');
    const body = await (await get(ApiRoute.AdminTrackingSummary)).json();
    expect(body.tracking_enabled).toBe(false);
    expect(body.totals).toEqual({ clicks: 0, atc_direct: 0, atc_assisted: 0 });
    expect(callWidgetEventsSummary).not.toHaveBeenCalled();
  });
});

describe('GET /api/admin/tracking/events', () => {
  it('thiếu cookie thì 401', async () => {
    expect((await get(ApiRoute.AdminTrackingEvents, null)).status).toBe(401);
    expect(listWidgetEvents).not.toHaveBeenCalled();
  });

  it.each(['limit=0', 'limit=51', 'limit=abc', 'kind=other'])('tham số sai %s thì 400', async (query) => {
    expect((await get(`${ApiRoute.AdminTrackingEvents}?${query}`)).status).toBe(400);
    expect(listWidgetEvents).not.toHaveBeenCalled();
  });

  it('cursor hỏng thì 400', async () => {
    const res = await get(`${ApiRoute.AdminTrackingEvents}?cursor=khong-hop-le`);
    expect(res.status).toBe(400);
    expect(listWidgetEvents).not.toHaveBeenCalled();
  });

  it('mặc định lấy 20 dòng (hỏi 21), cả ba loại sự kiện, trong org của session', async () => {
    listWidgetEvents.mockResolvedValue([eventRow()]);
    const res = await get(ApiRoute.AdminTrackingEvents);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(listWidgetEvents.mock.calls[0]?.[0]).toMatchObject({
      orgId: ORG_ID,
      types: ['product_click', 'atc_direct', 'atc_assisted'],
      before: null,
      limit: 21,
    });
  });

  it.each([
    ['cart', ['atc_direct', 'atc_assisted']],
    ['click', ['product_click']],
  ])('lọc kind=%s', async (kind, types) => {
    listWidgetEvents.mockResolvedValue([]);
    await get(`${ApiRoute.AdminTrackingEvents}?kind=${kind}`);
    expect(listWidgetEvents.mock.calls[0]?.[0].types).toEqual(types);
  });

  it('chỉ lấy sự kiện trong thời hạn lưu của gói (180 ngày)', async () => {
    listWidgetEvents.mockResolvedValue([]);
    await get(ApiRoute.AdminTrackingEvents);
    const since: Date = listWidgetEvents.mock.calls[0]?.[0].since;
    const days = (Date.now() - since.getTime()) / 86_400_000;
    expect(days).toBeGreaterThan(179.9);
    expect(days).toBeLessThan(180.1);
  });

  it('gắn tên sản phẩm, phân loại, tiêu đề nội dung', async () => {
    listWidgetEvents.mockResolvedValue([eventRow()]);
    const body = await (await get(ApiRoute.AdminTrackingEvents)).json();
    expect(body.items[0]).toMatchObject({
      event_id: 'EventIdAAAAAAAAAAAAAAAA',
      type: 'atc_direct',
      source: 'block',
      quantity: 1,
      block_index: 0,
      content_title: 'Top 5 áo khoác dạ mùa đông',
      content_blog_id: '9',
      product_title: 'Áo khoác dạ',
      variant_title: 'Size M',
      clicked_at: null,
    });
    expect(body.next_cursor).toBeNull();
  });

  it('nội dung chưa có blog_id (hoặc block đã xoá) thì content_blog_id là null', async () => {
    listContentBlogIds.mockResolvedValue(new Map());
    listWidgetEvents.mockResolvedValue([eventRow()]);
    const item = (await (await get(ApiRoute.AdminTrackingEvents)).json()).items[0];
    expect(item.content_blog_id).toBeNull();
    expect(listContentBlogIds).toHaveBeenCalledWith(ORG_ID, ['5']);
  });

  it('thiếu tên thì để null', async () => {
    listProductCacheRows.mockResolvedValue([]);
    listLatestContentTitles.mockResolvedValue(new Map());
    listWidgetEvents.mockResolvedValue([eventRow({ variant_id: null })]);
    const item = (await (await get(ApiRoute.AdminTrackingEvents)).json()).items[0];
    expect(item.product_title).toBeNull();
    expect(item.variant_title).toBeNull();
    expect(item.content_title).toBeNull();
  });

  it('assisted: ghép giờ bấm từ event_id = click_event_id + ":a"', async () => {
    listEventOccurredAt.mockResolvedValue(new Map([[CLICK_ID, '2026-12-05T04:38:20.000Z']]));
    listWidgetEvents.mockResolvedValue([
      eventRow({ event_id: assistedEventId(CLICK_ID), type: 'atc_assisted', method: 'cart_diff' }),
      eventRow({ event_id: 'DirectEventIdBBBBBBBBBB', type: 'atc_direct' }),
    ]);
    const body = await (await get(ApiRoute.AdminTrackingEvents)).json();
    expect(listEventOccurredAt).toHaveBeenCalledWith(ORG_ID, [CLICK_ID]);
    expect(body.items[0].clicked_at).toBe('2026-12-05T04:38:20.000Z');
    expect(body.items[1].clicked_at).toBeNull();
  });

  it('còn dòng sau trang này thì trả next_cursor, và dùng lại được làm điểm bắt đầu', async () => {
    const rows = [
      eventRow({ event_id: 'EventIdAAAAAAAAAAAAAAA1', occurred_at: '2026-12-05T04:00:03.000Z' }),
      eventRow({ event_id: 'EventIdAAAAAAAAAAAAAAA2', occurred_at: '2026-12-05T04:00:02.000Z' }),
      eventRow({ event_id: 'EventIdAAAAAAAAAAAAAAA3', occurred_at: '2026-12-05T04:00:01.000Z' }),
    ];
    listWidgetEvents.mockResolvedValue(rows);
    const body = await (await get(`${ApiRoute.AdminTrackingEvents}?limit=2`)).json();
    expect(body.items).toHaveLength(2);
    expect(body.next_cursor).toBe(
      encodeEventCursor({ occurredAt: '2026-12-05T04:00:02.000Z', eventId: 'EventIdAAAAAAAAAAAAAAA2' }),
    );

    listWidgetEvents.mockResolvedValue([]);
    await get(`${ApiRoute.AdminTrackingEvents}?limit=2&cursor=${body.next_cursor}`);
    expect(listWidgetEvents.mock.calls[1]?.[0].before).toEqual({
      occurredAt: '2026-12-05T04:00:02.000Z',
      eventId: 'EventIdAAAAAAAAAAAAAAA2',
    });
  });

  it('tắt tracking thì trả danh sách rỗng và không truy vấn', async () => {
    vi.stubEnv('TRACKING_ENABLED', 'false');
    const body = await (await get(ApiRoute.AdminTrackingEvents)).json();
    expect(body).toMatchObject({ tracking_enabled: false, items: [], next_cursor: null });
    expect(listWidgetEvents).not.toHaveBeenCalled();
  });
});
