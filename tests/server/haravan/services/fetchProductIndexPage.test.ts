import { beforeEach, describe, expect, it, vi } from 'vitest';

const omni = vi.hoisted(() => ({ products: { list: vi.fn() } }));
vi.mock('@/server/haravan/api/client.js', () => ({ createOmniClient: () => omni }));

import { fetchProductIndexPage, ProductCatalogError } from '@/server/haravan/services/products';

describe('fetchProductIndexPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('xin trang với limit và thêm tags, product_type, vendor, updated_at vào fields', async () => {
    omni.products.list.mockResolvedValue({ ok: true, status: 200, data: [{ id: 1 }], error: null });
    expect(await fetchProductIndexPage('tok', 3, 250)).toEqual([{ id: 1 }]);
    const query = omni.products.list.mock.calls[0]?.[0] as { page: number; limit: number; fields: string };
    expect(query).toMatchObject({ page: 3, limit: 250 });
    for (const field of ['id', 'title', 'variants', 'available', 'tags', 'product_type', 'vendor', 'updated_at']) {
      expect(query.fields.split(',')).toContain(field);
    }
  });

  it('trang rỗng là hợp lệ', async () => {
    omni.products.list.mockResolvedValue({ ok: true, status: 200, data: [], error: null });
    expect(await fetchProductIndexPage('tok', 9, 250)).toEqual([]);
  });

  it('Haravan lỗi thì ném, không coi là hết catalog', async () => {
    omni.products.list.mockResolvedValue({ ok: false, status: 429, data: null, error: 'http' });
    await expect(fetchProductIndexPage('tok', 2, 250)).rejects.toBeInstanceOf(ProductCatalogError);
    await expect(fetchProductIndexPage('tok', 2, 250)).rejects.toMatchObject({ page: 2, status: 429 });
  });

  it('phản hồi sai dạng (không phải mảng) cũng ném', async () => {
    omni.products.list.mockResolvedValue({ ok: true, status: 200, data: null, error: null });
    await expect(fetchProductIndexPage('tok', 1, 250)).rejects.toBeInstanceOf(ProductCatalogError);
  });
});
