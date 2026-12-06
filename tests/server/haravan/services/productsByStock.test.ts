import { beforeEach, describe, expect, it, vi } from 'vitest';

const omni = vi.hoisted(() => ({ products: { list: vi.fn() } }));
vi.mock('@/server/haravan/api/client.js', () => ({ createOmniClient: () => omni }));

import { listProductsByStock } from '@/server/haravan/services/products';

interface RawInput {
  id: number;
  title: string;
  available: boolean;
  published?: boolean;
  sku?: string;
}

const raw = ({ id, title, available, published = true, sku }: RawInput) => ({
  id,
  title,
  handle: `sp-${id}`,
  available,
  published,
  published_at: published ? '2026-01-01T00:00:00Z' : null,
  variants: [{ sku, price: 100000, inventory_quantity: available ? 5 : 0 }],
  images: [],
});

const BASE = { accessToken: 'tok', page: 1, limit: 2, q: '', stock: 'in', showHidden: false } as const;

describe('listProductsByStock', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('chỉ giữ sản phẩm còn hàng và phân trang trên kết quả đã lọc', async () => {
    omni.products.list.mockResolvedValue({
      ok: true,
      data: [
        raw({ id: 1, title: 'A', available: true }),
        raw({ id: 2, title: 'B', available: false }),
        raw({ id: 3, title: 'C', available: true }),
        raw({ id: 4, title: 'D', available: true }),
      ],
    });
    const page1 = await listProductsByStock({ ...BASE });
    expect(page1.items.map((i) => i.id)).toEqual(['1', '3']);
    expect(page1.has_more).toBe(true);
    const page2 = await listProductsByStock({ ...BASE, page: 2 });
    expect(page2.items.map((i) => i.id)).toEqual(['4']);
    expect(page2.has_more).toBe(false);
  });

  it('lọc hết hàng', async () => {
    omni.products.list.mockResolvedValue({
      ok: true,
      data: [raw({ id: 1, title: 'A', available: true }), raw({ id: 2, title: 'B', available: false })],
    });
    const result = await listProductsByStock({ ...BASE, stock: 'out' });
    expect(result.items.map((i) => i.id)).toEqual(['2']);
  });

  it('kết hợp từ khoá (tên hoặc SKU) với lọc tồn kho', async () => {
    omni.products.list.mockResolvedValue({
      ok: true,
      data: [
        raw({ id: 1, title: 'Legging pilates', available: true }),
        raw({ id: 2, title: 'Legging gym', available: false }),
        raw({ id: 3, title: 'Áo', available: true, sku: 'LEG-01' }),
        raw({ id: 4, title: 'Mũ', available: true }),
      ],
    });
    const result = await listProductsByStock({ ...BASE, q: 'leg', limit: 10 });
    expect(result.items.map((i) => i.id)).toEqual(['1', '3']);
  });

  it('ẩn sản phẩm đang ẩn trừ khi cho phép hiện', async () => {
    omni.products.list.mockResolvedValue({
      ok: true,
      data: [raw({ id: 1, title: 'A', available: true, published: false }), raw({ id: 2, title: 'B', available: true })],
    });
    expect((await listProductsByStock({ ...BASE, limit: 10 })).items.map((i) => i.id)).toEqual(['2']);
    expect((await listProductsByStock({ ...BASE, limit: 10, showHidden: true })).items.map((i) => i.id)).toEqual(['1', '2']);
  });

  it('truyền nhóm sản phẩm xuống Haravan và dừng khi hết trang', async () => {
    omni.products.list.mockResolvedValue({ ok: true, data: [] });
    const result = await listProductsByStock({ ...BASE, collectionId: ' 77 ' });
    expect(result).toMatchObject({ items: [], has_more: false, page: 1, page_size: 2 });
    expect(omni.products.list).toHaveBeenCalledTimes(1);
    expect(omni.products.list.mock.calls[0]?.[0]).toMatchObject({ collection_id: '77', page: 1, limit: 50 });
  });

  it('Haravan lỗi thì trả rỗng, không ném', async () => {
    omni.products.list.mockResolvedValue({ ok: false, data: null });
    expect((await listProductsByStock({ ...BASE })).items).toEqual([]);
  });
});
