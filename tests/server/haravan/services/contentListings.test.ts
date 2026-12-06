import { beforeEach, describe, expect, it, vi } from 'vitest';

const { pagesList, productsList, blogsList, articlesList } = vi.hoisted(() => ({
  pagesList: vi.fn(),
  productsList: vi.fn(),
  blogsList: vi.fn(),
  articlesList: vi.fn(),
}));

vi.mock('@/server/haravan/api/client.js', () => ({
  createOmniClient: () => ({
    pages: { list: pagesList },
    products: { list: productsList },
    blogs: { list: blogsList },
    articles: { list: articlesList },
  }),
}));

import { listArticlesAggregated, listPagesContent } from '@/server/haravan/services/contents';
import { listProductsAsContent } from '@/server/haravan/services/products';
import { CONTENT_SCAN_BATCH_SIZE, CONTENT_SCAN_MAX_API_PAGES } from '@/shared/constants/contentList';

const ok = (data: unknown[]) => ({ ok: true, data });

function pageRows(start: number, count: number) {
  return Array.from({ length: count }, (_, i) => ({ id: start + i, title: `Trang ${start + i}`, handle: `trang-${start + i}` }));
}

function productRow(id: number, overrides: Record<string, unknown> = {}) {
  return { id, title: `Sản phẩm ${id}`, handle: `sp-${id}`, published: true, variants: [{ sku: `SKU${id}` }], ...overrides };
}

describe('listPagesContent', () => {
  beforeEach(() => vi.clearAllMocks());

  it('không q, không excludeIds: đúng 1 lần gọi Haravan theo trang và giới hạn', async () => {
    pagesList.mockResolvedValue(ok(pageRows(1, 20)));
    const result = await listPagesContent({ accessToken: 't', page: 2, limit: 20, q: '' });
    expect(pagesList).toHaveBeenCalledTimes(1);
    expect(pagesList).toHaveBeenCalledWith({ page: 2, limit: 20, published_status: 'any' });
    expect(result).toMatchObject({ has_more: true, truncated: false, scanned: 20 });
  });

  it('excludeIds: bỏ id đã có block, quét theo lô 50, dừng sớm khi đủ', async () => {
    pagesList.mockImplementation(async ({ page }: { page: number }) => ok(pageRows((page - 1) * CONTENT_SCAN_BATCH_SIZE + 1, CONTENT_SCAN_BATCH_SIZE)));
    const exclude = new Set(['1', '2', '3']);
    const result = await listPagesContent({ accessToken: 't', page: 1, limit: 20, q: '', excludeIds: exclude });
    expect(pagesList).toHaveBeenCalledTimes(1);
    expect(result.items[0]?.id).toBe('4');
    expect(result.items).toHaveLength(20);
    expect(result.has_more).toBe(true);
    expect(result.items.some((it) => exclude.has(it.id))).toBe(false);
  });

  it('q chạm giới hạn trang thì truncated, has_more = false', async () => {
    pagesList.mockResolvedValue(ok(pageRows(1, CONTENT_SCAN_BATCH_SIZE)));
    const result = await listPagesContent({ accessToken: 't', page: 1, limit: 20, q: 'không-có' });
    expect(pagesList).toHaveBeenCalledTimes(CONTENT_SCAN_MAX_API_PAGES);
    expect(result).toMatchObject({ items: [], has_more: false, truncated: true, scanned: CONTENT_SCAN_MAX_API_PAGES * CONTENT_SCAN_BATCH_SIZE });
  });
});

describe('listProductsAsContent', () => {
  beforeEach(() => vi.clearAllMocks());

  it('excludeIds + ẩn sản phẩm không công khai khi showHidden = false', async () => {
    productsList.mockResolvedValueOnce(
      ok([productRow(1), productRow(2, { published: false }), productRow(3), productRow(4)]),
    );
    const result = await listProductsAsContent({
      accessToken: 't',
      page: 1,
      limit: 20,
      q: '',
      showHidden: false,
      excludeIds: new Set(['3']),
    });
    expect(result.items.map((i) => i.id)).toEqual(['1', '4']);
    expect(result.truncated).toBe(false);
    expect(result.scanned).toBe(4);
  });

  it('showHidden = true giữ sản phẩm ẩn', async () => {
    productsList.mockResolvedValueOnce(ok([productRow(1), productRow(2, { published: false })]));
    const result = await listProductsAsContent({
      accessToken: 't',
      page: 1,
      limit: 20,
      q: '',
      showHidden: true,
      excludeIds: new Set(),
    });
    expect(result.items.map((i) => i.id)).toEqual(['1', '2']);
  });

  it('q tìm theo tiêu đề, handle và SKU', async () => {
    productsList.mockResolvedValueOnce(ok([productRow(1), productRow(2), productRow(3)]));
    const bySku = await listProductsAsContent({ accessToken: 't', page: 1, limit: 20, q: 'sku2', showHidden: true });
    expect(bySku.items.map((i) => i.id)).toEqual(['2']);
  });

  it('không q, không excludeIds: giữ cách cũ (1 trang Haravan)', async () => {
    productsList.mockResolvedValueOnce(ok([productRow(1), productRow(2, { published: false })]));
    const result = await listProductsAsContent({ accessToken: 't', page: 1, limit: 20, q: '', showHidden: false });
    expect(productsList).toHaveBeenCalledTimes(1);
    expect(result.items.map((i) => i.id)).toEqual(['1']);
    expect(result.truncated).toBe(false);
  });

  it('chạm giới hạn 200 trang khi quét thì truncated', async () => {
    productsList.mockResolvedValue(ok(Array.from({ length: CONTENT_SCAN_BATCH_SIZE }, (_, i) => productRow(i + 1))));
    const result = await listProductsAsContent({
      accessToken: 't',
      page: 1,
      limit: 20,
      q: '',
      showHidden: true,
      excludeIds: new Set(Array.from({ length: CONTENT_SCAN_BATCH_SIZE }, (_, i) => String(i + 1))),
    });
    expect(productsList).toHaveBeenCalledTimes(CONTENT_SCAN_MAX_API_PAGES);
    expect(result).toMatchObject({ items: [], has_more: false, truncated: true });
  });
});

describe('listArticlesAggregated', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    blogsList.mockResolvedValue(ok([{ id: 1, handle: 'tin' }, { id: 2, handle: 'meo' }]));
  });

  it('gộp mọi blog, mới cập nhật trước, bỏ id trong excludeIds', async () => {
    articlesList.mockImplementation(async (blogId: number) =>
      ok(
        blogId === 1
          ? [{ id: 10, title: 'A', handle: 'a', updated_at: '2026-01-01' }]
          : [
              { id: 20, title: 'B', handle: 'b', updated_at: '2026-03-01' },
              { id: 21, title: 'C', handle: 'c', updated_at: '2026-02-01' },
            ],
      ),
    );
    const result = await listArticlesAggregated({ accessToken: 't', page: 1, limit: 20, q: '', excludeIds: new Set(['21']) });
    expect(result.items.map((i) => i.id)).toEqual(['20', '10']);
    expect(result.items[0]).toMatchObject({ blog_id: '2', blog_handle: 'meo' });
    expect(result).toMatchObject({ has_more: false, truncated: false, scanned: 3 });
  });

  it('một blog đủ 250 bài thì truncated', async () => {
    articlesList.mockImplementation(async (blogId: number) =>
      ok(blogId === 1 ? Array.from({ length: 250 }, (_, i) => ({ id: i + 1, title: `Bài ${i}`, handle: `b${i}`, updated_at: '2026-01-01' })) : []),
    );
    const result = await listArticlesAggregated({ accessToken: 't', page: 1, limit: 20, q: '' });
    expect(result.truncated).toBe(true);
    expect(result.items).toHaveLength(20);
    expect(result.has_more).toBe(true);
  });

  it('không lấy được danh sách blog thì trả rỗng', async () => {
    blogsList.mockResolvedValue({ ok: false, data: null });
    const result = await listArticlesAggregated({ accessToken: 't', page: 1, limit: 20, q: '' });
    expect(result).toMatchObject({ items: [], has_more: false, truncated: false, scanned: 0 });
  });
});
