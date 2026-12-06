import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { emitProductChange } from '@/server/haravan/webhook/productEvents';
import { connectProductIndexToWebhooks } from '@/server/widget/suggestions/connectProductEvents';
import { ProductIndexCache } from '@/server/widget/suggestions/productIndexCache';
import { makeIndex, makeProduct, rawProduct } from './fixtures';

const TTL = 10 * 60 * 1000;
let cache: ProductIndexCache;
let stop: () => void;
const build = vi.fn(async () => makeIndex([makeProduct('1', 'Son lì', { price: '100.000 ₫' }), makeProduct('2', 'Áo thun')], 0));

describe('webhook sản phẩm cập nhật chỉ mục gợi ý', () => {
  beforeEach(async () => {
    build.mockClear();
    cache = new ProductIndexCache({ ttlMs: TTL, maxTotalProducts: 50_000, now: () => 0 });
    stop = connectProductIndexToWebhooks(cache);
    await cache.get('org1', build);
    await cache.get('org2', build);
    build.mockClear();
  });

  afterEach(() => {
    stop();
  });

  it('products/update đổi giá và tồn kho đúng mục, không dựng lại chỉ mục', async () => {
    emitProductChange({
      kind: 'upsert',
      orgId: 'org1',
      payload: rawProduct(1, {
        title: 'Son lì',
        available: false,
        variants: [{ sku: 'A', price: 250000, inventory_quantity: 0 }],
      }),
    });
    const index = await cache.get('org1', build);
    expect(build).not.toHaveBeenCalled();
    expect(index.products.get('1')).toMatchObject({ available: false });
    expect(index.products.get('1')?.price).not.toBe('100.000 ₫');
    expect(index.products.get('2')?.title).toBe('Áo thun');
    expect((await cache.get('org2', build)).products.get('1')?.price).toBe('100.000 ₫');
  });

  it('sản phẩm mới qua products/update được thêm vào chỉ mục', async () => {
    emitProductChange({ kind: 'upsert', orgId: 'org1', payload: rawProduct(99, { title: 'Son dưỡng mới' }) });
    const index = await cache.get('org1', build);
    expect(build).not.toHaveBeenCalled();
    expect(index.products.get('99')?.title).toBe('Son dưỡng mới');
    expect(index.products.get('99')?.titleSegments.flat()).toContain('duong');
  });

  it('sản phẩm chuyển sang ẩn vẫn nằm trong chỉ mục nhưng đánh dấu published false', async () => {
    emitProductChange({ kind: 'upsert', orgId: 'org1', payload: rawProduct(2, { title: 'Áo thun', published: false, published_at: null }) });
    expect((await cache.get('org1', build)).products.get('2')?.published).toBe(false);
  });

  it('payload không đọc được thì xoá chỉ mục của org đó và chỉ org đó', async () => {
    emitProductChange({ kind: 'upsert', orgId: 'org1', payload: { foo: 'bar' } });
    expect(cache.has('org1')).toBe(false);
    expect(cache.has('org2')).toBe(true);
    await cache.get('org1', build);
    expect(build).toHaveBeenCalledTimes(1);
  });

  it.each([null, 'text', [], { id: 5 }, { title: 'Không có id' }, { id: '', title: 'x' }])('payload %j không dùng được → xoá chỉ mục org', (payload) => {
    emitProductChange({ kind: 'upsert', orgId: 'org1', payload });
    expect(cache.has('org1')).toBe(false);
  });

  it('products/deleted xoá đúng một mục', async () => {
    emitProductChange({ kind: 'delete', orgId: 'org1', productId: '1' });
    const index = await cache.get('org1', build);
    expect(build).not.toHaveBeenCalled();
    expect([...index.products.keys()]).toEqual(['2']);
    expect((await cache.get('org2', build)).products.size).toBe(2);
  });

  it('sự kiện invalidate xoá chỉ mục org', () => {
    emitProductChange({ kind: 'invalidate', orgId: 'org2' });
    expect(cache.has('org2')).toBe(false);
    expect(cache.has('org1')).toBe(true);
  });

  it('org chưa có chỉ mục: sự kiện không dựng gì', () => {
    emitProductChange({ kind: 'upsert', orgId: 'orgNew', payload: rawProduct(5) });
    emitProductChange({ kind: 'delete', orgId: 'orgNew', productId: '5' });
    expect(cache.has('orgNew')).toBe(false);
    expect(build).not.toHaveBeenCalled();
  });

  it('kết nối lại thì chỉ còn một bộ lắng nghe', async () => {
    const other = new ProductIndexCache({ ttlMs: TTL, maxTotalProducts: 50_000, now: () => 0 });
    await other.get('org1', build);
    const spy = vi.spyOn(cache, 'remove');
    stop = connectProductIndexToWebhooks(other);
    emitProductChange({ kind: 'delete', orgId: 'org1', productId: '1' });
    expect(spy).not.toHaveBeenCalled();
    expect(other.has('org1')).toBe(true);
    expect([...(await other.get('org1', build)).products.keys()]).toEqual(['2']);
  });
});
