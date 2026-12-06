import { beforeEach, describe, expect, it, vi } from 'vitest';

const { countBlocksByContentIds, listDistinctConfiguredContentKeys, getWidgetConfigParsed } = vi.hoisted(() => ({
  countBlocksByContentIds: vi.fn(),
  listDistinctConfiguredContentKeys: vi.fn(),
  getWidgetConfigParsed: vi.fn(),
}));
const { listArticlesAggregated, listPagesContent, listProductsAsContent, hydrateConfiguredContentItems } = vi.hoisted(
  () => ({
    listArticlesAggregated: vi.fn(),
    listPagesContent: vi.fn(),
    listProductsAsContent: vi.fn(),
    hydrateConfiguredContentItems: vi.fn(),
  }),
);

vi.mock('@/server/db/widgetBlockCounts.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/server/db/widgetBlockCounts')>()),
  countBlocksByContentIds,
}));
vi.mock('@/server/db/widgetBlocksConfigured.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/server/db/widgetBlocksConfigured')>()),
  listDistinctConfiguredContentKeys,
}));
vi.mock('@/server/db/widgetConfig.js', () => ({ getWidgetConfigParsed }));
vi.mock('@/server/haravan/services/contents.js', () => ({ listArticlesAggregated, listPagesContent }));
vi.mock('@/server/haravan/services/products.js', () => ({ listProductsAsContent }));
vi.mock('@/server/widget/contents/configuredContentList.js', () => ({ hydrateConfiguredContentItems }));

import { DatabaseUnavailableError, loadAdminContentList } from '@/server/widget/contents/loadAdminContentList';

const BASE = { orgId: 'org1', token: 'tok', q: '', page: 1, pageSize: 20 } as const;

function content(id: string, title = `Nội dung ${id}`) {
  return { id, title, handle: `handle-${id}` };
}

function scanPage(items: Array<ReturnType<typeof content>>, extra: Partial<{ has_more: boolean; truncated: boolean; scanned: number }> = {}) {
  return { items, page: 1, page_size: 20, has_more: false, truncated: false, scanned: items.length, ...extra };
}

function key(id: string, updated_at = '2026-01-01') {
  return { content_id: id, blog_id: null, updated_at, block_count: 1 };
}

const STATS = { block_count: 2, product_count: 7, out_of_stock_count: 3 };

beforeEach(() => {
  vi.clearAllMocks();
  getWidgetConfigParsed.mockResolvedValue({ show_hidden_products: false });
  listDistinctConfiguredContentKeys.mockResolvedValue([]);
  countBlocksByContentIds.mockImplementation(async (_org: string, _type: string, ids: string[]) => new Map(ids.map((id) => [id, { ...STATS }])));
  hydrateConfiguredContentItems.mockImplementation(async ({ keys }: { keys: Array<ReturnType<typeof key>> }) =>
    keys.map((k) => ({ ...content(k.content_id), block_count: k.block_count })),
  );
});

describe('loadAdminContentList — tất cả', () => {
  it('gắn số block, số sản phẩm, số hết hàng; thiếu số liệu thì 0', async () => {
    listArticlesAggregated.mockResolvedValue(scanPage([content('1'), content('2')], { has_more: true, scanned: 40 }));
    countBlocksByContentIds.mockResolvedValue(new Map([['1', STATS]]));

    const body = await loadAdminContentList({ ...BASE, type: 'article', status: undefined });

    expect(body.items).toEqual([
      { ...content('1'), ...STATS },
      { ...content('2'), block_count: 0, product_count: 0, out_of_stock_count: 0 },
    ]);
    expect(body).toMatchObject({ page: 1, page_size: 20, has_more: true, truncated: false, scanned: 40 });
    expect(countBlocksByContentIds).toHaveBeenCalledTimes(1);
    expect(countBlocksByContentIds).toHaveBeenCalledWith('org1', 'article', ['1', '2']);
  });

  it('chuyển q, page, giới hạn trang và không có excludeIds', async () => {
    listPagesContent.mockResolvedValue(scanPage([]));
    await loadAdminContentList({ ...BASE, type: 'page', q: 'giao hàng', page: 3, status: undefined });
    expect(listPagesContent).toHaveBeenCalledWith({
      accessToken: 'tok',
      page: 3,
      limit: 20,
      q: 'giao hàng',
      excludeIds: undefined,
    });
  });

  it('sản phẩm: cờ hiện sản phẩm ẩn lấy từ cấu hình', async () => {
    getWidgetConfigParsed.mockResolvedValue({ show_hidden_products: true });
    listProductsAsContent.mockResolvedValue(scanPage([content('9')]));
    await loadAdminContentList({ ...BASE, type: 'product', status: undefined });
    expect(listProductsAsContent).toHaveBeenCalledWith(expect.objectContaining({ showHidden: true, accessToken: 'tok' }));
  });

  it('giữ nguyên thứ tự và cờ truncated từ Haravan', async () => {
    listPagesContent.mockResolvedValue(scanPage([content('c'), content('a'), content('b')], { truncated: true, scanned: 10000 }));
    const body = await loadAdminContentList({ ...BASE, type: 'page', status: undefined });
    expect(body.items.map((i) => i.id)).toEqual(['c', 'a', 'b']);
    expect(body.truncated).toBe(true);
    expect(body.scanned).toBe(10000);
  });
});

describe('loadAdminContentList — chưa có block', () => {
  it('loại id đã có block khỏi lần quét Haravan', async () => {
    listDistinctConfiguredContentKeys.mockResolvedValue([key('5'), key('9')]);
    listPagesContent.mockResolvedValue(scanPage([content('1'), content('2')]));
    countBlocksByContentIds.mockResolvedValue(new Map());

    await loadAdminContentList({ ...BASE, type: 'page', status: 'empty' });

    const input = listPagesContent.mock.calls[0]?.[0] as { excludeIds: Set<string> };
    expect([...input.excludeIds].sort()).toEqual(['5', '9']);
  });

  it('mọi mục trả về đều có block_count = 0, kể cả khi DB vừa có thêm block', async () => {
    listPagesContent.mockResolvedValue(scanPage([content('1'), content('2'), content('3')], { has_more: true }));
    countBlocksByContentIds.mockResolvedValue(new Map([['2', STATS]]));

    const body = await loadAdminContentList({ ...BASE, type: 'page', status: 'empty' });

    expect(body.items.map((i) => i.id)).toEqual(['1', '3']);
    expect(body.items.every((i) => i.block_count === 0 && i.product_count === 0 && i.out_of_stock_count === 0)).toBe(true);
    expect(body.has_more).toBe(true);
  });

  it('chuyển cờ truncated và số đã quét', async () => {
    listPagesContent.mockResolvedValue(scanPage([], { truncated: true, scanned: 10000 }));
    const body = await loadAdminContentList({ ...BASE, type: 'page', status: 'empty' });
    expect(body).toMatchObject({ items: [], has_more: false, truncated: true, scanned: 10000 });
  });
});

describe('loadAdminContentList — đã có block', () => {
  it('không có q: phân trang theo khoá trong DB, thứ tự theo lần sửa gần nhất', async () => {
    const keys = Array.from({ length: 25 }, (_, i) => key(String(i + 1)));
    listDistinctConfiguredContentKeys.mockResolvedValue(keys);

    const page1 = await loadAdminContentList({ ...BASE, type: 'product', status: 'configured' });
    expect(page1.items.map((i) => i.id)).toEqual(keys.slice(0, 20).map((k) => k.content_id));
    expect(page1.has_more).toBe(true);
    expect(page1.truncated).toBe(false);
    expect(page1.scanned).toBe(25);

    const page2 = await loadAdminContentList({ ...BASE, type: 'product', status: 'configured', page: 2 });
    expect(page2.items.map((i) => i.id)).toEqual(['21', '22', '23', '24', '25']);
    expect(page2.has_more).toBe(false);
    expect(hydrateConfiguredContentItems).toHaveBeenLastCalledWith({
      accessToken: 'tok',
      contentType: 'product',
      keys: keys.slice(20),
    });
    expect(listProductsAsContent).not.toHaveBeenCalled();
  });

  it('thứ tự theo DB khác thứ tự Haravan của chế độ tất cả', async () => {
    listDistinctConfiguredContentKeys.mockResolvedValue([key('c'), key('a'), key('b')]);
    listPagesContent.mockResolvedValue(scanPage([content('a'), content('b'), content('c')]));

    const configured = await loadAdminContentList({ ...BASE, type: 'page', status: 'configured' });
    const all = await loadAdminContentList({ ...BASE, type: 'page', status: undefined });

    expect(configured.items.map((i) => i.id)).toEqual(['c', 'a', 'b']);
    expect(all.items.map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });

  it('mọi mục trả về đều có block_count > 0; bỏ mục DB không còn block', async () => {
    listDistinctConfiguredContentKeys.mockResolvedValue([key('1'), key('2')]);
    countBlocksByContentIds.mockResolvedValue(new Map([['1', STATS]]));

    const body = await loadAdminContentList({ ...BASE, type: 'page', status: 'configured' });

    expect(body.items).toEqual([{ ...content('1'), ...STATS }]);
  });

  it('q: chỉ tìm trong 200 khoá gần nhất, truncated khi có nhiều hơn, has_more chỉ tính trong phần đã tìm', async () => {
    const keys = Array.from({ length: 250 }, (_, i) => key(String(i + 1)));
    listDistinctConfiguredContentKeys.mockResolvedValue(keys);
    hydrateConfiguredContentItems.mockImplementation(async ({ keys: given }: { keys: Array<ReturnType<typeof key>> }) =>
      given.map((k) => ({
        ...content(k.content_id, Number(k.content_id) % 2 === 0 ? `Áo thun ${k.content_id}` : `Quần ${k.content_id}`),
        block_count: 1,
      })),
    );

    const page1 = await loadAdminContentList({ ...BASE, type: 'product', status: 'configured', q: 'áo' });
    expect(hydrateConfiguredContentItems).toHaveBeenCalledWith(
      expect.objectContaining({ keys: keys.slice(0, 200) }),
    );
    expect(page1.items).toHaveLength(20);
    expect(page1.items.every((i) => i.title.startsWith('Áo'))).toBe(true);
    expect(page1).toMatchObject({ has_more: true, truncated: true, scanned: 200 });

    const page5 = await loadAdminContentList({ ...BASE, type: 'product', status: 'configured', q: 'ÁO', page: 5 });
    expect(page5.items).toHaveLength(20);
    expect(page5).toMatchObject({ has_more: false, truncated: true, scanned: 200 });
  });

  it('q: không truncated khi số khoá không vượt giới hạn; tìm theo handle', async () => {
    listDistinctConfiguredContentKeys.mockResolvedValue([key('1'), key('2')]);
    const body = await loadAdminContentList({ ...BASE, type: 'page', status: 'configured', q: 'handle-2' });
    expect(body.items.map((i) => i.id)).toEqual(['2']);
    expect(body).toMatchObject({ truncated: false, scanned: 2, has_more: false });
  });
});

describe('loadAdminContentList — lỗi DB', () => {
  it('lỗi đếm block → DatabaseUnavailableError', async () => {
    listPagesContent.mockResolvedValue(scanPage([content('1')]));
    countBlocksByContentIds.mockRejectedValue(new Error('db down'));
    await expect(loadAdminContentList({ ...BASE, type: 'page', status: undefined })).rejects.toBeInstanceOf(DatabaseUnavailableError);
  });

  it('lỗi đọc khoá đã cấu hình → DatabaseUnavailableError (cả hai chế độ)', async () => {
    listDistinctConfiguredContentKeys.mockRejectedValue(new Error('db down'));
    await expect(loadAdminContentList({ ...BASE, type: 'page', status: 'empty' })).rejects.toBeInstanceOf(DatabaseUnavailableError);
    await expect(loadAdminContentList({ ...BASE, type: 'page', status: 'configured' })).rejects.toBeInstanceOf(DatabaseUnavailableError);
  });

  it('lỗi đọc cấu hình → DatabaseUnavailableError', async () => {
    getWidgetConfigParsed.mockRejectedValue(new Error('db down'));
    await expect(loadAdminContentList({ ...BASE, type: 'product', status: undefined })).rejects.toBeInstanceOf(DatabaseUnavailableError);
  });

  it('lỗi từ Haravan không bị coi là lỗi DB', async () => {
    listPagesContent.mockRejectedValue(new Error('haravan down'));
    await expect(loadAdminContentList({ ...BASE, type: 'page', status: undefined })).rejects.not.toBeInstanceOf(DatabaseUnavailableError);
  });
});
