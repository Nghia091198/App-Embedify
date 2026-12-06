import { beforeEach, describe, expect, it, vi } from 'vitest';

const { listBlocksForContent, replaceBlocksForContent, fetchHaravanBodyHtml, shouldDeleteOrphanBlocks, hydrateProductsCache } =
  vi.hoisted(() => ({
    listBlocksForContent: vi.fn(),
    replaceBlocksForContent: vi.fn(),
    fetchHaravanBodyHtml: vi.fn(),
    shouldDeleteOrphanBlocks: vi.fn(),
    hydrateProductsCache: vi.fn(),
  }));

vi.mock('@/server/db/widgetBlocks.js', () => ({ listBlocksForContent, replaceBlocksForContent }));
vi.mock('@/server/widget/blocks/orphanBlocks.js', () => ({ fetchHaravanBodyHtml, shouldDeleteOrphanBlocks }));
vi.mock('@/server/widget/blocks/hydrateBlocksCache.js', () => ({ hydrateProductsCache }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { loadContentBlocks } from '@/server/widget/blocks/loadContentBlocks';

const SHOP = { orgId: 'org1', token: 'tok', session: {} } as never;
const ROW = { id: 'b1', block_index: 0 };

describe('loadContentBlocks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listBlocksForContent.mockResolvedValue([ROW]);
    hydrateProductsCache.mockImplementation(async (_token: string, _org: string, blocks: unknown[]) => blocks);
    shouldDeleteOrphanBlocks.mockResolvedValue(false);
    fetchHaravanBodyHtml.mockResolvedValue(null);
  });

  it('bài viết thiếu blog_id → bị từ chối, không đụng DB', async () => {
    const result = await loadContentBlocks({ shop: SHOP, content: { type: 'article', id: '5' } });
    expect(result).toEqual({ kind: 'rejected', code: 'blog_id_required' });
    expect(listBlocksForContent).not.toHaveBeenCalled();
  });

  it('có block: hydrate cache và sửa lại DB, không gọi Haravan lấy body', async () => {
    const result = await loadContentBlocks({ shop: SHOP, content: { type: 'product', id: '555' } });
    expect(listBlocksForContent).toHaveBeenCalledWith('org1', 'product', '555');
    expect(hydrateProductsCache).toHaveBeenCalledWith('tok', 'org1', [ROW], { repairDb: true });
    expect(fetchHaravanBodyHtml).not.toHaveBeenCalled();
    expect(result).toEqual({ kind: 'ok', body: { blocks: [ROW], haravan_has_widget_markup: false } });
  });

  it('không có block: đọc body Haravan để biết còn mã widget cũ không', async () => {
    listBlocksForContent.mockResolvedValue([]);
    fetchHaravanBodyHtml.mockResolvedValue('<p>x</p><!--wg:iframe-widget:0--><!--/wg:iframe-widget:0-->');
    const withMarkup = await loadContentBlocks({ shop: SHOP, content: { type: 'page', id: '7' } });
    expect(withMarkup).toMatchObject({ kind: 'ok', body: { blocks: [], haravan_has_widget_markup: true } });

    fetchHaravanBodyHtml.mockResolvedValue('<p>sạch</p>');
    const clean = await loadContentBlocks({ shop: SHOP, content: { type: 'page', id: '7' } });
    expect(clean).toMatchObject({ body: { haravan_has_widget_markup: false } });

    fetchHaravanBodyHtml.mockResolvedValue(null);
    const unknown = await loadContentBlocks({ shop: SHOP, content: { type: 'page', id: '7' } });
    expect(unknown).toMatchObject({ body: { haravan_has_widget_markup: false } });
  });

  it('trang đã bị xoá trên Haravan: dọn block mồ côi và báo số block đã xoá', async () => {
    listBlocksForContent.mockResolvedValue([ROW, { id: 'b2' }]);
    shouldDeleteOrphanBlocks.mockResolvedValue(true);
    const result = await loadContentBlocks({ shop: SHOP, content: { type: 'page', id: '7' } });
    expect(replaceBlocksForContent).toHaveBeenCalledWith('org1', 'page', '7', []);
    expect(result).toEqual({
      kind: 'ok',
      body: { blocks: [], haravan_has_widget_markup: false, _cleanup: { removed: 2 } },
    });
    expect(hydrateProductsCache).not.toHaveBeenCalled();
  });

  it('bài viết cũng được kiểm tra mồ côi; sản phẩm thì không', async () => {
    await loadContentBlocks({ shop: SHOP, content: { type: 'article', id: '5', blogId: '9' } });
    expect(shouldDeleteOrphanBlocks).toHaveBeenCalledWith('tok', { type: 'article', id: '5', blogId: '9' });

    shouldDeleteOrphanBlocks.mockClear();
    await loadContentBlocks({ shop: SHOP, content: { type: 'product', id: '555' } });
    expect(shouldDeleteOrphanBlocks).not.toHaveBeenCalled();
  });

  it('lỗi DB được ném ra để onAppError xử lý', async () => {
    listBlocksForContent.mockRejectedValue(new Error('db down'));
    await expect(loadContentBlocks({ shop: SHOP, content: { type: 'product', id: '555' } })).rejects.toThrow('db down');
  });
});
