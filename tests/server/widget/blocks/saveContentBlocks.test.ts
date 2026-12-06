import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listBlocksForContent: vi.fn(),
  replaceBlocksForContent: vi.fn(),
  getWidgetConfigParsed: vi.fn(),
  fetchProductSnapshotsByIdsWithRetry: vi.fn(),
  pushWidgetBlocksToHaravanBody: vi.fn(),
  insertBlockHistoryEvents: vi.fn(),
  hydrateProductsCache: vi.fn(),
}));

vi.mock('@/server/db/widgetBlocks.js', () => ({
  listBlocksForContent: mocks.listBlocksForContent,
  replaceBlocksForContent: mocks.replaceBlocksForContent,
}));
vi.mock('@/server/db/widgetConfig.js', () => ({ getWidgetConfigParsed: mocks.getWidgetConfigParsed }));
vi.mock('@/server/haravan/services/products.js', () => ({
  fetchProductSnapshotsByIdsWithRetry: mocks.fetchProductSnapshotsByIdsWithRetry,
}));
vi.mock('@/server/haravan/services/widgetBody.js', () => ({
  pushWidgetBlocksToHaravanBody: mocks.pushWidgetBlocksToHaravanBody,
}));
vi.mock('@/server/db/widgetBlockHistory.js', () => ({ insertBlockHistoryEvents: mocks.insertBlockHistoryEvents }));
vi.mock('@/server/widget/blocks/hydrateBlocksCache.js', () => ({ hydrateProductsCache: mocks.hydrateProductsCache }));
vi.mock('@/server/widget/renderFlags.js', () => ({ publicFlags: () => ({ flags: true }) }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { saveContentBlocks } from '@/server/widget/blocks/saveContentBlocks';

const SHOP = { orgId: 'org1', token: 'tok', session: { orgname: 'Shop', user_sub: 'sub-1', user_name: 'An', user_email: 'an@shop.test', shop_info: { email: 'owner@shop.test' } } } as never;
const ORIGIN = { origin: 'https://app.example.com', source: 'env' } as const;
const SNAPSHOT = { id: '1', title: 'Son' };

function storedRow(index: number, extra: Record<string, unknown> = {}) {
  return {
    id: `b${index}`,
    org_id: 'org1',
    content_type: 'product',
    content_id: '555',
    block_index: index,
    title: null,
    position: 'end',
    display_type: 'grid',
    grid_desktop_cols: 4,
    grid_mobile_cols: 2,
    grid_gap_px: 12,
    slider_desktop_count: 4,
    slider_mobile_count: 1.5,
    product_ids: [],
    products_cache: [],
    created_at: '',
    updated_at: '',
    ...extra,
  };
}

function save(blocks: unknown[], extra: Record<string, unknown> = {}, content = { type: 'product', id: '555' } as never) {
  return saveContentBlocks({
    shop: SHOP,
    content,
    body: { content_title: 'Son kem', content_thumbnail: '', blocks, ...extra } as never,
    appOrigin: ORIGIN,
  });
}

describe('saveContentBlocks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getWidgetConfigParsed.mockResolvedValue({ max_blocks_per_content: 2, max_products_per_block: 3 });
    mocks.listBlocksForContent.mockResolvedValue([]);
    mocks.fetchProductSnapshotsByIdsWithRetry.mockResolvedValue([SNAPSHOT]);
    mocks.replaceBlocksForContent.mockImplementation(async () => [storedRow(0, { product_ids: ['1'], products_cache: [SNAPSHOT] })]);
    mocks.hydrateProductsCache.mockImplementation(async (_t: string, _o: string, blocks: unknown[]) => blocks);
    mocks.pushWidgetBlocksToHaravanBody.mockResolvedValue({ ok: true });
    mocks.insertBlockHistoryEvents.mockResolvedValue(undefined);
  });

  it('bài viết thiếu blog_id → bị từ chối, không đọc cấu hình, không ghi gì', async () => {
    const result = await save([], {}, { type: 'article', id: '5' } as never);
    expect(result).toEqual({ kind: 'rejected', code: 'blog_id_required' });
    expect(mocks.getWidgetConfigParsed).not.toHaveBeenCalled();
    expect(mocks.replaceBlocksForContent).not.toHaveBeenCalled();
  });

  it('quá số block cho phép → too_many_blocks, chưa gọi Haravan hay ghi DB', async () => {
    const result = await save([{}, {}, {}]);
    expect(result).toEqual({ kind: 'rejected', code: 'too_many_blocks' });
    expect(mocks.fetchProductSnapshotsByIdsWithRetry).not.toHaveBeenCalled();
    expect(mocks.replaceBlocksForContent).not.toHaveBeenCalled();
  });

  it('quá số sản phẩm trong một block → too_many_products', async () => {
    const result = await save([{ product_ids: ['1', '2', '3', '4'] }]);
    expect(result).toEqual({ kind: 'rejected', code: 'too_many_products' });
    expect(mocks.replaceBlocksForContent).not.toHaveBeenCalled();
  });

  it('chỉ lấy snapshot cho block có sản phẩm; ghi DB kèm products_cache và blog_id', async () => {
    const content = { type: 'article', id: '5', blogId: '9' } as never;
    await save([{ position: 'after_p_1', product_ids: ['1'] }, { position: 'end' }], {}, content);
    expect(mocks.fetchProductSnapshotsByIdsWithRetry).toHaveBeenCalledTimes(1);
    expect(mocks.fetchProductSnapshotsByIdsWithRetry).toHaveBeenCalledWith('tok', ['1']);
    const [org, type, id, blocks, blogId] = mocks.replaceBlocksForContent.mock.calls[0] as unknown[];
    expect([org, type, id, blogId]).toEqual(['org1', 'article', '5', '9']);
    expect(blocks).toMatchObject([
      { position: 'after_p_1', product_ids: ['1'], products_cache: [SNAPSHOT], block_index: 0 },
      { position: 'end', product_ids: [], products_cache: [], block_index: 1 },
    ]);
  });

  it('trả shape cũ: ok, blocks, haravan_touched, haravan_embed, history_events', async () => {
    const result = await save([{ product_ids: ['1'] }]);
    expect(result).toMatchObject({
      kind: 'ok',
      body: {
        ok: true,
        haravan_touched: true,
        haravan_embed: { iframe_in_body: true, app_origin_source: 'env', app_origin_used: 'https://app.example.com' },
        history_events: expect.any(Number),
      },
    });
    expect(mocks.pushWidgetBlocksToHaravanBody).toHaveBeenCalledWith(
      expect.objectContaining({ accessToken: 'tok', appOrigin: 'https://app.example.com', orgId: 'org1', flags: { flags: true } }),
    );
  });

  it('chỉ bài viết mới truyền blogId khi đẩy lên Haravan', async () => {
    await save([], {}, { type: 'product', id: '555', blogId: 'x' } as never);
    expect(mocks.pushWidgetBlocksToHaravanBody.mock.calls[0]?.[0].content.blogId).toBeUndefined();
    await save([], {}, { type: 'article', id: '5', blogId: '9' } as never);
    expect(mocks.pushWidgetBlocksToHaravanBody.mock.calls[1]?.[0].content.blogId).toBe('9');
  });

  it('lỗi ghi lịch sử KHÔNG chặn việc lưu: trả history_error và vẫn đẩy lên Haravan', async () => {
    mocks.insertBlockHistoryEvents.mockRejectedValue(new Error('history table missing'));
    const result = await save([{ product_ids: ['1'] }]);
    expect(result).toMatchObject({
      kind: 'ok',
      body: { ok: true, history_events: 0, history_error: 'history table missing', haravan_touched: true },
    });
    expect(mocks.pushWidgetBlocksToHaravanBody).toHaveBeenCalledTimes(1);
  });

  it('touch_haravan = false → chỉ lưu DB, không đẩy lên Haravan', async () => {
    const result = await save([{ product_ids: ['1'] }], { touch_haravan: false });
    expect(mocks.pushWidgetBlocksToHaravanBody).not.toHaveBeenCalled();
    expect(result).toMatchObject({ kind: 'ok', body: { ok: true, haravan_touched: false } });
    expect(result).not.toHaveProperty('body.haravan_embed');
  });

  it('đẩy Haravan thất bại → haravan_touched false kèm lý do, DB vẫn đã lưu', async () => {
    mocks.pushWidgetBlocksToHaravanBody.mockResolvedValue({ ok: false, message: 'put_product_failed:422:x' });
    const result = await save([{ product_ids: ['1'] }]);
    expect(mocks.replaceBlocksForContent).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      kind: 'ok',
      body: { ok: true, haravan_touched: false, haravan_touch_error: 'put_product_failed:422:x' },
    });
  });

  it('không có origin app → không chèn iframe (iframe_in_body = false)', async () => {
    const result = await saveContentBlocks({
      shop: SHOP,
      content: { type: 'product', id: '555' },
      body: { content_title: '', content_thumbnail: '', blocks: [{ product_ids: ['1'] }] } as never,
      appOrigin: { origin: '', source: 'none' },
    });
    expect(result).toMatchObject({ body: { haravan_embed: { iframe_in_body: false, app_origin_source: 'none' } } });
  });

  it('danh sách block rỗng → iframe_in_body = false; lịch sử đọc block cũ để so sánh', async () => {
    mocks.replaceBlocksForContent.mockResolvedValue([]);
    mocks.listBlocksForContent.mockResolvedValue([storedRow(0, { product_ids: ['1'], products_cache: [SNAPSHOT] })]);
    const result = await save([]);
    expect(result).toMatchObject({ body: { blocks: [], haravan_embed: { iframe_in_body: false } } });
    expect(mocks.insertBlockHistoryEvents).toHaveBeenCalledTimes(1);
  });

  it('đọc block cũ lỗi thì bỏ qua (chỉ ảnh hưởng lịch sử), vẫn lưu', async () => {
    mocks.listBlocksForContent.mockRejectedValue(new Error('db'));
    const result = await save([{ product_ids: ['1'] }]);
    expect(result).toMatchObject({ kind: 'ok', body: { ok: true } });
  });

  it('lỗi ghi DB được ném ra (onAppError trả 500)', async () => {
    mocks.replaceBlocksForContent.mockRejectedValue(new Error('db down'));
    await expect(save([{ product_ids: ['1'] }])).rejects.toThrow('db down');
    expect(mocks.pushWidgetBlocksToHaravanBody).not.toHaveBeenCalled();
  });

  it('ghi lịch sử theo tài khoản đang đăng nhập, không dùng tên shop', async () => {
    await save([{ product_ids: ['1'] }], {}, { type: 'article', id: '5', blogId: '9' } as never);
    expect(mocks.insertBlockHistoryEvents).toHaveBeenCalledWith(
      'org1',
      expect.objectContaining({
        actor_sub: 'sub-1',
        actor_name: 'An',
        actor_email: 'an@shop.test',
        content_blog_id: '9',
      }),
    );
    expect(mocks.insertBlockHistoryEvents.mock.calls[0]?.[1]).not.toHaveProperty('content_thumbnail');
  });

  it('thiếu email tài khoản thì dùng email trong shop_info, bỏ email dịch vụ Haravan', async () => {
    const shop = { ...(SHOP as object), session: { user_sub: 's', user_name: 'B', user_email: null, shop_info: { email: 'owner@shop.test' } } } as never;
    await saveContentBlocks({ shop, content: { type: 'product', id: '555' }, body: { content_title: 'T', blocks: [{ product_ids: ['1'] }] } as never, appOrigin: ORIGIN });
    expect(mocks.insertBlockHistoryEvents.mock.calls[0]?.[1]).toMatchObject({ actor_email: 'owner@shop.test' });
    const service = { ...(SHOP as object), session: { user_sub: 's', user_name: null, user_email: 'app-services-1@s-1.haravan.com', shop_info: null } } as never;
    await saveContentBlocks({ shop: service, content: { type: 'product', id: '555' }, body: { content_title: 'T', blocks: [{ product_ids: ['1'] }] } as never, appOrigin: ORIGIN });
    expect(mocks.insertBlockHistoryEvents.mock.calls[1]?.[1]).toMatchObject({ actor_email: null, actor_name: null });
  });
});