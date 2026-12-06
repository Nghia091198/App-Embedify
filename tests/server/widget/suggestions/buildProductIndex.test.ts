import { beforeEach, describe, expect, it, vi } from 'vitest';

const { fetchProductIndexPage } = vi.hoisted(() => ({ fetchProductIndexPage: vi.fn() }));
vi.mock('@/server/haravan/services/products.js', () => ({ fetchProductIndexPage }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { logger } from '@/server/lib/logger.js';
import { buildProductIndex } from '@/server/widget/suggestions/buildProductIndex';
import {
  PRODUCT_INDEX_MAX_PAGES,
  PRODUCT_INDEX_MAX_TOTAL_PRODUCTS,
  PRODUCT_INDEX_PAGE_LIMIT,
} from '@/server/widget/suggestions/constants';
import { rawProduct } from './fixtures';

const pageOf = (from: number, count: number) => Array.from({ length: count }, (_, i) => rawProduct(from + i));
const pageLogs = () =>
  vi.mocked(logger).mock.calls.filter((call) => call[0] === 'buildProductIndex' && (call[3] as { page?: number })?.page !== undefined);
const summaryLog = () =>
  vi.mocked(logger).mock.calls.find((call) => call[0] === 'buildProductIndex' && (call[3] as { product_count?: number })?.product_count !== undefined);

describe('buildProductIndex', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('xin 250 sản phẩm mỗi trang và dừng khi gặp trang rỗng', async () => {
    fetchProductIndexPage.mockImplementation(async (_token: string, page: number) => {
      if (page === 1) return pageOf(1, 250);
      if (page === 2) return pageOf(251, 100);
      return [];
    });
    const index = await buildProductIndex({ orgId: 'org1', accessToken: 'tok' });
    expect(index.products.size).toBe(350);
    expect(index.truncated).toBe(false);
    expect(fetchProductIndexPage.mock.calls.map((call) => [call[1], call[2]])).toEqual([
      [1, PRODUCT_INDEX_PAGE_LIMIT],
      [2, PRODUCT_INDEX_PAGE_LIMIT],
      [3, PRODUCT_INDEX_PAGE_LIMIT],
    ]);
  });

  it('Haravan âm thầm giới hạn 50 mỗi trang: vẫn đọc tiếp tới trang rỗng', async () => {
    fetchProductIndexPage.mockImplementation(async (_token: string, page: number) => (page <= 3 ? pageOf((page - 1) * 50 + 1, 50) : []));
    const index = await buildProductIndex({ orgId: 'org1', accessToken: 'tok' });
    expect(index.products.size).toBe(150);
    expect(fetchProductIndexPage).toHaveBeenCalledTimes(4);
  });

  it('log số sản phẩm thực nhận mỗi trang và tóm tắt cuối cùng', async () => {
    fetchProductIndexPage.mockImplementation(async (_token: string, page: number) => (page === 1 ? pageOf(1, 50) : []));
    await buildProductIndex({ orgId: 'org1', accessToken: 'tok', now: vi.fn().mockReturnValueOnce(1000).mockReturnValue(1750) });
    expect(pageLogs().map((call) => call[3])).toEqual([
      { org_id: 'org1', page: 1, received: 50, added: 50 },
      { org_id: 'org1', page: 2, received: 0, added: 0 },
    ]);
    expect(summaryLog()?.[3]).toMatchObject({ org_id: 'org1', product_count: 50, pages: 2, duration_ms: 750, truncated: false });
    expect(vi.mocked(logger).mock.calls.every((call) => call[1] === '/api/admin/contents/:type/:id/suggestions')).toBe(true);
  });

  it('lỗi giữa chừng thì ném lỗi, không trả chỉ mục thiếu', async () => {
    fetchProductIndexPage.mockImplementation(async (_token: string, page: number) => {
      if (page === 2) throw new Error('haravan 500');
      return pageOf(1, 250);
    });
    await expect(buildProductIndex({ orgId: 'org1', accessToken: 'tok' })).rejects.toThrow('haravan 500');
  });

  it('shop không có sản phẩm thì chỉ mục rỗng', async () => {
    fetchProductIndexPage.mockResolvedValue([]);
    const index = await buildProductIndex({ orgId: 'org1', accessToken: 'tok' });
    expect(index.products.size).toBe(0);
    expect(index.truncated).toBe(false);
  });

  it('chạm giới hạn số trang thì đánh dấu truncated', async () => {
    let next = 1;
    fetchProductIndexPage.mockImplementation(async () => {
      const page = pageOf(next, 2);
      next += 2;
      return page;
    });
    const index = await buildProductIndex({ orgId: 'org1', accessToken: 'tok' });
    expect(fetchProductIndexPage).toHaveBeenCalledTimes(PRODUCT_INDEX_MAX_PAGES);
    expect(index.truncated).toBe(true);
    expect(index.products.size).toBe(PRODUCT_INDEX_MAX_PAGES * 2);
  });

  it('trang trả lại đúng dữ liệu cũ (Haravan bỏ qua tham số page) thì dừng, không lặp tới giới hạn', async () => {
    fetchProductIndexPage.mockResolvedValue(pageOf(1, 50));
    const index = await buildProductIndex({ orgId: 'org1', accessToken: 'tok' });
    expect(fetchProductIndexPage).toHaveBeenCalledTimes(2);
    expect(index.products.size).toBe(50);
    expect(index.truncated).toBe(false);
  });

  it('mục chỉ mục có đủ trường: tên không dấu, tags, loại, hãng, cập nhật', async () => {
    fetchProductIndexPage.mockImplementation(async (_token: string, page: number) =>
      page === 1 ? [rawProduct(7, { title: 'Son dưỡng môi', tags: 'hot, new ' })] : [],
    );
    const entry = (await buildProductIndex({ orgId: 'org1', accessToken: 'tok' })).products.get('7');
    expect(entry).toMatchObject({
      id: '7',
      title: 'Son dưỡng môi',
      tags: ['hot', 'new'],
      productType: 'Áo',
      vendor: 'Hãng',
      available: true,
      published: true,
      updatedAt: '2026-02-01T00:00:00Z',
    });
    expect(entry?.titleSegments).toEqual([['son', 'duong', 'moi']]);
  });
});

describe('buildProductIndex: thống kê và trần số sản phẩm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('tính sẵn thống kê catalog khi dựng chỉ mục', async () => {
    fetchProductIndexPage.mockImplementation(async (_token: string, page: number) =>
      page === 1 ? [rawProduct(1, { title: 'Son lì Velvet' }), rawProduct(2, { title: 'Áo thun' })] : [],
    );
    const index = await buildProductIndex({ orgId: 'org1', accessToken: 'tok' });
    expect(index.stats?.productCount).toBe(2);
    expect([...(index.stats?.postings.get('son') ?? [])]).toEqual(['1']);
    expect(index.stats?.averageLength.title).toBeCloseTo(2.5);
  });

  it('chạm trần số sản phẩm thì dừng và đánh dấu truncated', async () => {
    fetchProductIndexPage.mockImplementation(async (_token: string, page: number) => pageOf((page - 1) * PRODUCT_INDEX_PAGE_LIMIT + 1, PRODUCT_INDEX_PAGE_LIMIT));
    const index = await buildProductIndex({ orgId: 'org1', accessToken: 'tok' });
    expect(index.products.size).toBe(PRODUCT_INDEX_MAX_TOTAL_PRODUCTS);
    expect(index.truncated).toBe(true);
    expect(fetchProductIndexPage).toHaveBeenCalledTimes(PRODUCT_INDEX_MAX_TOTAL_PRODUCTS / PRODUCT_INDEX_PAGE_LIMIT);
  }, 60_000);

  it('trần chỉ mục là 25.000 sản phẩm', () => {
    expect(PRODUCT_INDEX_MAX_TOTAL_PRODUCTS).toBe(25_000);
  });
});
