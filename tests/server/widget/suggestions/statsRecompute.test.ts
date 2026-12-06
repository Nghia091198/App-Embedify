import { describe, expect, it } from 'vitest';
import { getCatalogStats } from '@/server/widget/suggestions/catalogStats';
import { extractKeywords } from '@/server/widget/suggestions/keywords';
import type { IndexedProduct, ProductIndex } from '@/server/widget/suggestions/productIndex';
import { ProductIndexCache } from '@/server/widget/suggestions/productIndexCache';
import { suggestFromIndex } from '@/server/widget/suggestions/scoreSuggestions';
import { makeFillers, makeProduct } from './fixtures';

class CountingMap<K, V> extends Map<K, V> {
  scans = 0;

  override values() {
    this.scans += 1;
    return super.values();
  }
}

const CONCURRENT_REQUESTS = 12;
const keywords = extractKeywords({ title: 'Son lì Velvet', bodyHtml: '' });

function setup() {
  const products = new CountingMap<string, IndexedProduct>();
  for (const product of [makeProduct('1', 'Son lì Velvet'), makeProduct('2', 'Son kem Silk'), ...makeFillers(20)]) products.set(product.id, product);
  const index: ProductIndex = { builtAt: 0, truncated: false, products, stats: null };
  const cache = new ProductIndexCache({ ttlMs: 1_000_000, maxTotalProducts: 25_000, now: () => 0 });
  const request = async () => {
    const current = await cache.get('org1', async () => index);
    return suggestFromIndex({ index: current, keywords, excludeIds: new Set(), limit: 12 });
  };
  return { index, products, cache, request };
}

describe('tính lại thống kê sau webhook đổi chữ', () => {
  it('nhiều request đồng thời chỉ tính lại một lần', async () => {
    const { index, products, cache, request } = setup();
    await request();
    expect(products.scans).toBe(1);

    cache.upsert('org1', makeProduct('1', 'Son lì Velvet nhung'));
    expect(index.stats).toBeNull();
    const results = await Promise.all(Array.from({ length: CONCURRENT_REQUESTS }, request));

    expect(products.scans).toBe(2);
    expect(results.every((result) => result.basis === 'related')).toBe(true);
    expect(new Set(results.map((result) => result.items.map((item) => item.product.id).join(','))).size).toBe(1);
    expect(getCatalogStats(index)).toBe(index.stats);
  });

  it('đổi giá hoặc tồn kho không tính lại thống kê', async () => {
    const { products, cache, request } = setup();
    await request();
    cache.upsert('org1', makeProduct('1', 'Son lì Velvet', { price: '999.000 ₫', available: false }));
    await Promise.all(Array.from({ length: CONCURRENT_REQUESTS }, request));
    expect(products.scans).toBe(1);
  });

  it('mỗi lần webhook đổi chữ mới thì tính lại đúng một lần cho loạt request kế tiếp', async () => {
    const { products, cache, request } = setup();
    await request();
    cache.upsert('org1', makeProduct('1', 'Son lì Velvet nhung'));
    await Promise.all(Array.from({ length: CONCURRENT_REQUESTS }, request));
    cache.remove('org1', '2');
    await Promise.all(Array.from({ length: CONCURRENT_REQUESTS }, request));
    expect(products.scans).toBe(3);
  });

  it('nhiều webhook liên tiếp trước khi có request chỉ tính lại một lần', async () => {
    const { products, cache, request } = setup();
    await request();
    cache.upsert('org1', makeProduct('1', 'Son lì Velvet nhung'));
    cache.upsert('org1', makeProduct('3', 'Son bóng'));
    cache.remove('org1', '2');
    await Promise.all(Array.from({ length: CONCURRENT_REQUESTS }, request));
    expect(products.scans).toBe(2);
  });
});
