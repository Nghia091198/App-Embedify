import { beforeEach, describe, expect, it, vi } from 'vitest';

const omni = vi.hoisted(() => ({ products: { list: vi.fn() } }));
const warn = vi.hoisted(() => vi.fn());
vi.mock('@/server/haravan/api/client.js', () => ({ createOmniClient: () => omni }));
const aroundBroken = vi.hoisted(() => vi.fn());
vi.mock('@/server/haravan/services/productWindows.js', () => ({ HTTP_UNPROCESSABLE: 422, listProductsAroundBroken: aroundBroken }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn, error: vi.fn(), child: vi.fn() }),
}));

import { listProductsAsContent, listProductsByStock } from '@/server/haravan/services/products';

const product = (id: number, publishedAt: string | null) => ({
  id,
  title: `SP ${id}`,
  handle: `sp-${id}`,
  available: true,
  published_at: publishedAt,
  variants: [{ price: 100000, inventory_quantity: 3 }],
  images: [],
});

const CONTENT = { accessToken: 'tok', page: 1, limit: 20, q: '', showHidden: false } as const;
const PICKER = { ...CONTENT, stock: 'all' } as const;

describe('log chẩn đoán danh sách sản phẩm rỗng', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('Haravan trả lỗi khi lấy danh sách: ghi cảnh báo kèm mã lỗi thay vì im lặng', async () => {
    omni.products.list.mockResolvedValue({ ok: false, status: 403, error: 'forbidden', data: null });
    const result = await listProductsAsContent(CONTENT);
    expect(result.items).toEqual([]);
    expect(warn).toHaveBeenCalledWith('haravan products.list failed, treated as empty', expect.objectContaining({ status: 403, error: 'forbidden' }));
  });

  it('mọi sản phẩm bị coi là ẩn: ghi cảnh báo, kèm số sản phẩm thiếu published_at', async () => {
    omni.products.list.mockResolvedValueOnce({ ok: true, data: [product(1, null), product(2, null)] }).mockResolvedValue({ ok: true, data: [] });
    const result = await listProductsByStock(PICKER);
    expect(result.items).toEqual([]);
    expect(warn).toHaveBeenCalledWith(
      'product list empty: every product treated as hidden (published=false)',
      expect.objectContaining({ source: 'picker', scanned: 2, hidden: 2, missing_published_at: 2 }),
    );
  });

  it('tab Sản phẩm ở danh sách nội dung cũng báo khi mọi sản phẩm bị ẩn', async () => {
    omni.products.list.mockResolvedValue({ ok: true, data: [product(1, null)] });
    await listProductsAsContent(CONTENT);
    expect(warn).toHaveBeenCalledWith(
      'product list empty: every product treated as hidden (published=false)',
      expect.objectContaining({ source: 'content_list', scanned: 1, hidden: 1 }),
    );
  });

  it('có sản phẩm hiển thị hoặc bật hiện sản phẩm ẩn thì không ghi cảnh báo', async () => {
    omni.products.list.mockResolvedValue({ ok: true, data: [product(1, '2026-01-01T00:00:00Z'), product(2, null)] });
    await listProductsAsContent(CONTENT);
    omni.products.list.mockResolvedValue({ ok: true, data: [product(3, null)] });
    await listProductsAsContent({ ...CONTENT, showHidden: true });
    expect(warn).not.toHaveBeenCalled();
  });

  it('Haravan trả 422 vì catalog có sản phẩm hỏng: đọc vòng qua sản phẩm hỏng và ghi log', async () => {
    omni.products.list.mockResolvedValue({ ok: false, status: 422, error: 'http', data: null });
    aroundBroken.mockResolvedValue({ ok: true, status: 200, data: [product(7, '2026-01-01T00:00:00Z')] });
    const result = await listProductsAsContent(CONTENT);
    expect(result.items.map((item) => item.id)).toEqual(['7']);
    expect(aroundBroken).toHaveBeenCalledWith('tok', expect.objectContaining({ page: 1, limit: 20 }));
    expect(warn).toHaveBeenCalledWith('haravan products.list 422, retried around broken products', expect.objectContaining({ retry_ok: true, returned: 1 }));
  });

  it('không khoanh được sản phẩm hỏng: giữ lỗi 422 gốc, danh sách rỗng kèm cảnh báo', async () => {
    omni.products.list.mockResolvedValue({ ok: false, status: 422, error: 'http', data: null });
    aroundBroken.mockResolvedValue(null);
    const result = await listProductsAsContent(CONTENT);
    expect(result.items).toEqual([]);
    expect(warn).toHaveBeenCalledWith('haravan products.list failed, treated as empty', expect.objectContaining({ status: 422 }));
  });

  it('lỗi khác 422 (vd. 429, 5xx) thì không đọc vòng qua sản phẩm hỏng', async () => {
    omni.products.list.mockResolvedValue({ ok: false, status: 503, error: 'http', data: null });
    await listProductsAsContent(CONTENT);
    expect(omni.products.list).toHaveBeenCalledTimes(1);
    expect(aroundBroken).not.toHaveBeenCalled();
  });
});
