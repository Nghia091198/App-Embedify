import { beforeEach, describe, expect, it, vi } from 'vitest';

const { loadPublicBlocks, addToStorefrontCart } = vi.hoisted(() => ({
  loadPublicBlocks: vi.fn(),
  addToStorefrontCart: vi.fn(),
}));
vi.mock('@/server/widget/publicApi/handlers.js', () => ({ loadPublicBlocks }));
vi.mock('@/server/api/storefrontProxy.js', () => ({ addToStorefrontCart }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { buildHonoApp } from '@/server/hono/app';

const BLOCKS_URL = '/api/widget/blocks?content_type=article&content_id=123&org_id=200000883969';

describe('GET /api/widget/blocks (public, hợp đồng với shop)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('thiếu tham số → 400 missing_params (giữ mã cũ) + request_id; CORS mở', async () => {
    const res = await buildHonoApp().request('/api/widget/blocks?content_type=article');
    expect(res.status).toBe(400);
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    expect(await res.json()).toMatchObject({ error: 'missing_params', request_id: expect.any(String) });
    expect(loadPublicBlocks).not.toHaveBeenCalled();
  });

  it('`bid` (tên cũ) được hiểu là blog_id; `bi` hợp lệ → chỉ 1 block; no-store', async () => {
    loadPublicBlocks.mockResolvedValue({ kind: 'ok', body: { has_slider: false, blocks: [], config: {} } });
    const res = await buildHonoApp().request(`${BLOCKS_URL}&bid=456&bi=2`);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(loadPublicBlocks).toHaveBeenCalledWith({
      content_type: 'article',
      content_id: '123',
      org_id: '200000883969',
      blogId: '456',
      blockIndex: 2,
    });
  });

  it('`bi` sai định dạng → bỏ qua (lấy mọi block), không lỗi', async () => {
    loadPublicBlocks.mockResolvedValue({ kind: 'ok', body: {} });
    const res = await buildHonoApp().request(`${BLOCKS_URL}&bi=abc`);
    expect(res.status).toBe(200);
    expect(loadPublicBlocks.mock.calls[0]?.[0]).toMatchObject({ blockIndex: null });
  });

  it('bài viết thiếu blog → 400 blog_id_required', async () => {
    loadPublicBlocks.mockResolvedValue({ kind: 'blog_id_required' });
    const res = await buildHonoApp().request(BLOCKS_URL);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'blog_id_required' });
  });

  it('lỗi DB → 503 service_unavailable (giữ mã cũ), không 500', async () => {
    loadPublicBlocks.mockRejectedValue(new Error('db down'));
    const res = await buildHonoApp().request(BLOCKS_URL);
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: 'service_unavailable' });
  });
});

describe('POST /api/storefront/cart-add (public)', () => {
  beforeEach(() => vi.clearAllMocks());

  const post = (body: unknown, query = '', cookie?: string) =>
    buildHonoApp().request(`/api/storefront/cart-add${query}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      body: JSON.stringify(body),
    });

  it('preflight OPTIONS → 204, cho phép POST + Content-Type', async () => {
    const res = await buildHonoApp().request('/api/storefront/cart-add', {
      method: 'OPTIONS',
      headers: { Origin: 'https://shop.example.com', 'Access-Control-Request-Method': 'POST' },
    });
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-methods')).toContain('POST');
    expect(res.headers.get('access-control-allow-headers')).toContain('Content-Type');
  });

  it('thiếu variantId → 400 missing_variant_id (giữ mã cũ)', async () => {
    const res = await post({ quantity: 2 });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'missing_variant_id' });
  });

  it('chuyển đúng cookie session + org_id; quantity mặc định 1; trả shape cũ', async () => {
    addToStorefrontCart.mockResolvedValue({ kind: 'ok', item: { id: 9 }, shopDomain: 'shop.example.com' });
    const res = await post({ variantId: 1068004597 }, '?org_id=200000883969', 'wg_sid=sess-1');
    expect(addToStorefrontCart).toHaveBeenCalledWith({
      variantId: '1068004597',
      quantity: 1,
      sessionId: 'sess-1',
      orgId: '200000883969',
    });
    expect(await res.json()).toEqual({ ok: true, item: { id: 9 }, shop_domain: 'shop.example.com' });
  });

  it('storefront trả lỗi → giữ nguyên status + body store_error', async () => {
    addToStorefrontCart.mockResolvedValue({ kind: 'store_error', status: 422, detail: { description: 'Hết hàng' } });
    const res = await post({ variantId: '1' });
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: 'store_error', status: 422, detail: { description: 'Hết hàng' } });
  });

  it('không tìm được shop → 401 unauthorized', async () => {
    addToStorefrontCart.mockResolvedValue({ kind: 'unauthorized' });
    const res = await post({ variantId: '1' });
    expect(res.status).toBe(401);
  });
});
