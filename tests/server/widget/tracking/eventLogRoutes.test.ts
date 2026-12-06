import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const {
  getHaravanSessionById,
  updateSessionTokens,
  refreshTokens,
  listWidgetEventLog,
  countWidgetEventLogByType,
  listBlockContentRefs,
  listEventOccurredAt,
  listProductCacheRows,
  listContentBlogIds,
  listLatestContentTitles,
  listDashboardBlockRows,
  fetchProductSnapshotsByIds,
} = vi.hoisted(() => ({
  getHaravanSessionById: vi.fn(),
  updateSessionTokens: vi.fn(),
  refreshTokens: vi.fn(),
  listWidgetEventLog: vi.fn(),
  countWidgetEventLogByType: vi.fn(),
  listBlockContentRefs: vi.fn(),
  listEventOccurredAt: vi.fn(),
  listProductCacheRows: vi.fn(),
  listContentBlogIds: vi.fn(),
  listLatestContentTitles: vi.fn(),
  listDashboardBlockRows: vi.fn(),
  fetchProductSnapshotsByIds: vi.fn(),
}));

vi.mock('@/server/db/sessionStore.js', () => ({ getHaravanSessionById, updateSessionTokens }));
vi.mock('@/server/haravan/auth/oauth.js', () => ({ refreshTokens }));
vi.mock('@/server/db/widgetEventsReport.js', () => ({
  callWidgetEventsSummary: vi.fn(),
  listWidgetEvents: vi.fn(),
  listWidgetEventLog,
  countWidgetEventLogByType,
  listBlockContentRefs,
  listEventOccurredAt,
  listProductCacheRows,
  listContentBlogIds,
}));
vi.mock('@/server/db/widgetBlockHistory.js', () => ({ listLatestContentTitles, listHistoryPage: vi.fn() }));
vi.mock('@/server/db/widgetDashboard.js', () => ({ listDashboardBlockRows }));
vi.mock('@/server/haravan/services/products.js', () => ({ fetchProductSnapshotsByIds }));
vi.mock('@/server/widget/publicApi/handlers.js', () => ({ loadPublicBlocks: vi.fn() }));
vi.mock('@/server/api/storefrontProxy.js', () => ({ addToStorefrontCart: vi.fn() }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { buildHonoApp, HONO_ROUTES } from '@/server/hono/app';
import { ApiRoute } from '@/shared/constants/apiRoutes';

const ORG_ID = '200000883969';
const LOG_URL = ApiRoute.AdminTrackingEventLog;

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
  title: 'Áo khoác dạ dáng dài',
  featured_image: null,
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
  listWidgetEventLog.mockResolvedValue({ rows: [eventRow()], total: 1 });
  countWidgetEventLogByType.mockResolvedValue({ clicks: 3, atc_direct: 1, atc_assisted: 0 });
  listBlockContentRefs.mockResolvedValue([
    { content_type: 'article', content_id: '5' },
    { content_type: 'page', content_id: '7' },
    { content_type: 'article', content_id: '5' },
  ]);
  listProductCacheRows.mockResolvedValue([{ content_type: 'article', content_id: '5', products_cache: [cachedProduct] }]);
  listLatestContentTitles.mockResolvedValue(new Map([['article:5', 'Top 5 áo khoác'], ['page:7', 'Bảng size']]));
  listContentBlogIds.mockResolvedValue(new Map([['article:5', '9']]));
  listEventOccurredAt.mockResolvedValue(new Map());
  listDashboardBlockRows.mockResolvedValue({
    rows: [{ content_type: 'article', content_id: '5', blog_id: '9', product_ids: ['11'], products_cache: [cachedProduct] }],
    truncated: false,
  });
  fetchProductSnapshotsByIds.mockResolvedValue([]);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('GET /api/admin/tracking/event-log', () => {
  it('đã đăng ký trong HONO_ROUTES', () => {
    expect(HONO_ROUTES).toContain(LOG_URL);
  });

  it('thiếu cookie thì 401, không truy vấn', async () => {
    expect((await get(LOG_URL, null)).status).toBe(401);
    expect(listWidgetEventLog).not.toHaveBeenCalled();
  });

  it.each([
    'range=1y',
    'kind=x',
    'page=0',
    'page=1001',
    'page=abc',
    'content=blog:5',
    'content=article',
    'content=article:5:6',
    `q=${'a'.repeat(101)}`,
    'format=xml',
  ])('tham số sai %s thì 400', async (query) => {
    expect((await get(`${LOG_URL}?${query}`)).status).toBe(400);
    expect(listWidgetEventLog).not.toHaveBeenCalled();
  });

  it('mặc định: trang 1, 20 dòng, đủ ba loại, 7 ngày, chỉ trong org của session', async () => {
    const res = await get(LOG_URL);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const args = listWidgetEventLog.mock.calls[0]?.[0];
    expect(args).toMatchObject({ offset: 0, limit: 20, types: ['product_click', 'atc_direct', 'atc_assisted'] });
    expect(args.filter).toMatchObject({ orgId: ORG_ID, content: null, productIds: null });
    expect(args.filter.to.getTime() - args.filter.from.getTime()).toBeGreaterThan(6 * 86_400_000);
  });

  it('trả tổng, số theo loại, dòng đã gắn tên, danh sách nội dung có tiêu đề', async () => {
    const body = await (await get(LOG_URL)).json();
    expect(body).toMatchObject({
      tracking_enabled: true,
      range: '7d',
      time_zone: 'Asia/Ho_Chi_Minh',
      page: 1,
      page_size: 20,
      total: 1,
      counts: { clicks: 3, atc_direct: 1, atc_assisted: 0 },
    });
    expect(body.items[0]).toMatchObject({
      product_title: 'Áo khoác dạ dáng dài',
      variant_title: 'Size M',
      content_title: 'Top 5 áo khoác',
      content_blog_id: '9',
    });
    expect(body.contents).toEqual([
      { content_type: 'page', content_id: '7', title: 'Bảng size' },
      { content_type: 'article', content_id: '5', title: 'Top 5 áo khoác' },
    ]);
    expect(listLatestContentTitles).toHaveBeenCalledWith(ORG_ID, ['5', '7']);
  });

  it('không có q thì không đọc products_cache của toàn bộ block', async () => {
    await get(LOG_URL);
    expect(listDashboardBlockRows).not.toHaveBeenCalled();
  });

  it('trang 3 → bỏ qua 40 dòng', async () => {
    await get(`${LOG_URL}?page=3`);
    expect(listWidgetEventLog.mock.calls[0]?.[0]).toMatchObject({ offset: 40, limit: 20 });
  });

  it.each([
    ['cart', ['atc_direct', 'atc_assisted']],
    ['click', ['product_click']],
  ])('kind=%s chỉ lọc danh sách, số theo loại vẫn đếm đủ', async (kind, types) => {
    await get(`${LOG_URL}?kind=${kind}`);
    expect(listWidgetEventLog.mock.calls[0]?.[0].types).toEqual(types);
    expect(countWidgetEventLogByType.mock.calls[0]?.[0]).not.toHaveProperty('types');
  });

  it('khoảng thời gian đổi from/to', async () => {
    await get(`${LOG_URL}?range=today`);
    const today = listWidgetEventLog.mock.calls[0]?.[0].filter;
    expect(today.to.getTime() - today.from.getTime()).toBeLessThanOrEqual(86_400_000);
    await get(`${LOG_URL}?range=6m`);
    const halfYear = listWidgetEventLog.mock.calls[1]?.[0].filter;
    expect(halfYear.to.getTime() - halfYear.from.getTime()).toBeGreaterThan(170 * 86_400_000);
  });

  it('content=article:5 lọc theo nội dung', async () => {
    await get(`${LOG_URL}?content=article:5`);
    expect(listWidgetEventLog.mock.calls[0]?.[0].filter.content).toEqual({ type: 'article', id: '5' });
    expect(countWidgetEventLogByType.mock.calls[0]?.[0].content).toEqual({ type: 'article', id: '5' });
  });

  it('q tìm tên sản phẩm không phân biệt dấu và hoa thường, mọi từ phải có mặt', async () => {
    await get(`${LOG_URL}?q=${encodeURIComponent('AO khoac da')}`);
    expect(listWidgetEventLog.mock.calls[0]?.[0].filter.productIds).toEqual(['11']);
  });

  it('q không khớp sản phẩm nào → rỗng, không truy vấn sự kiện, vẫn trả danh sách nội dung', async () => {
    const body = await (await get(`${LOG_URL}?q=${encodeURIComponent('khong co')}`)).json();
    expect(body).toMatchObject({ total: 0, items: [], counts: { clicks: 0, atc_direct: 0, atc_assisted: 0 } });
    expect(body.contents).toHaveLength(2);
    expect(listWidgetEventLog).not.toHaveBeenCalled();
  });

  it('assisted: ghép giờ bấm qua click_event_id', async () => {
    listWidgetEventLog.mockResolvedValue({
      rows: [eventRow({ event_id: 'ClickEventIdAAAAAAAAAAAA:a', type: 'atc_assisted', method: 'cart_event' })],
      total: 1,
    });
    listEventOccurredAt.mockResolvedValue(new Map([['ClickEventIdAAAAAAAAAAAA', '2026-12-05T04:38:20.000Z']]));
    const body = await (await get(LOG_URL)).json();
    expect(body.items[0].clicked_at).toBe('2026-12-05T04:38:20.000Z');
    expect(body.items[0].method).toBe('cart_event');
  });

  it('tắt tracking thì rỗng và không truy vấn', async () => {
    vi.stubEnv('TRACKING_ENABLED', 'false');
    const body = await (await get(LOG_URL)).json();
    expect(body).toMatchObject({ tracking_enabled: false, total: 0, items: [], contents: [] });
    expect(listWidgetEventLog).not.toHaveBeenCalled();
    expect(listBlockContentRefs).not.toHaveBeenCalled();
  });
});

describe('GET /api/admin/tracking/event-log?format=csv', () => {
  async function csv(query = ''): Promise<{ res: Response; text: string }> {
    const res = await get(`${LOG_URL}?format=csv${query}`);
    return { res, text: Buffer.from(await res.arrayBuffer()).toString('utf8') };
  }

  it('trả file CSV có BOM, tiêu đề tiếng Việt, tải về, không lưu cache', async () => {
    const { res, text } = await csv();
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/csv');
    expect(res.headers.get('Content-Disposition')).toMatch(/^attachment; filename="embedify-su-kien-\d{4}-\d{2}-\d{2}\.csv"$/);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(text.startsWith('\uFEFFThời gian,Sự kiện,Sản phẩm')).toBe(true);
    const [header, row] = text.replace('\uFEFF', '').split('\r\n');
    expect(header).toContain('Mã sự kiện');
    expect(row).toContain('2026-12-05 11:48:12');
    expect(row).toContain('Thêm giỏ · trực tiếp');
    expect(row).toContain('Áo khoác dạ dáng dài');
    expect(row).toContain('Bài viết');
    expect(row).toContain('Trên thẻ');
  });

  it('chặn chèn công thức: ô bắt đầu bằng = + - @ được thêm dấu nháy; ô có dấu phẩy được bao ngoặc kép', async () => {
    listProductCacheRows.mockResolvedValue([
      { content_type: 'article', content_id: '5', products_cache: [{ ...cachedProduct, title: '=HYPERLINK("http://x","a,b")', variants: [] }] },
    ]);
    listWidgetEventLog.mockResolvedValue({ rows: [eventRow({ variant_id: null })], total: 1 });
    const { text } = await csv();
    expect(text).toContain(`"'=HYPERLINK(""http://x"",""a,b"")"`);
    expect(text).not.toMatch(/,=HYPERLINK/);
  });

  it('lọc giống bản JSON, không phân trang; lấy theo lô 1000 và dừng ở 5000 dòng', async () => {
    let next = 0;
    listWidgetEventLog.mockImplementation(async ({ limit }: { limit: number }) => ({
      rows: Array.from({ length: limit }, () => {
        next += 1;
        return eventRow({ event_id: `EventId${String(next).padStart(12, '0')}` });
      }),
      total: 9999,
    }));
    const { text } = await csv('&kind=cart&page=3');
    expect(listWidgetEventLog).toHaveBeenCalledTimes(5);
    expect(listWidgetEventLog.mock.calls.map((call) => call[0].offset)).toEqual([0, 1000, 2000, 3000, 4000]);
    expect(listWidgetEventLog.mock.calls[0]?.[0].types).toEqual(['atc_direct', 'atc_assisted']);
    expect(text.trim().split('\r\n')).toHaveLength(5001);
  });

  it('ít hơn 1000 dòng thì chỉ gọi một lần', async () => {
    listWidgetEventLog.mockResolvedValue({ rows: [eventRow()], total: 1 });
    await csv();
    expect(listWidgetEventLog).toHaveBeenCalledTimes(1);
  });

  it('tắt tracking thì chỉ có dòng tiêu đề', async () => {
    vi.stubEnv('TRACKING_ENABLED', 'false');
    const { text } = await csv();
    expect(text.trim().split('\r\n')).toHaveLength(1);
    expect(listWidgetEventLog).not.toHaveBeenCalled();
  });
});
