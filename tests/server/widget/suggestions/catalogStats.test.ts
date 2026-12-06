import { describe, expect, it } from 'vitest';
import { buildCatalogStats, fieldLength, getCatalogStats } from '@/server/widget/suggestions/catalogStats';
import { makeIndex, makeProduct } from './fixtures';

describe('buildCatalogStats', () => {
  const products = [
    makeProduct('1', 'Son lì Velvet', { productType: 'Son môi', tags: ['lâu trôi'], vendor: 'Velvet' }),
    makeProduct('2', 'Son kem 01', { productType: 'Son môi', tags: [], vendor: null }),
    makeProduct('3', 'Áo thun'),
  ];

  it('đếm số sản phẩm và độ dài trung bình từng trường', () => {
    const stats = buildCatalogStats(products);
    expect(stats.productCount).toBe(3);
    expect(stats.averageLength.title).toBeCloseTo((3 + 3 + 2) / 3);
    expect(stats.averageLength.typeTag).toBeCloseTo((2 + 2 + 2 + 0) / 3);
    expect(stats.averageLength.vendor).toBeCloseTo(1 / 3);
  });

  it('danh sách sản phẩm theo từng âm tiết, gộp mọi trường, bỏ token toàn số', () => {
    const { postings } = buildCatalogStats(products);
    expect([...(postings.get('son') ?? [])]).toEqual(['1', '2']);
    expect([...(postings.get('velvet') ?? [])]).toEqual(['1']);
    expect([...(postings.get('troi') ?? [])]).toEqual(['1']);
    expect(postings.has('01')).toBe(false);
  });

  it('catalog rỗng thì không chia cho 0', () => {
    const stats = buildCatalogStats([]);
    expect(stats.productCount).toBe(0);
    expect(stats.averageLength).toEqual({ title: 0, typeTag: 0, vendor: 0 });
    expect(stats.postings.size).toBe(0);
  });
});

describe('fieldLength', () => {
  it('cộng số âm tiết của mọi đoạn trong trường', () => {
    const product = makeProduct('1', 'Son lì, Velvet 01', { tags: ['lâu trôi', 'hot'] });
    expect(fieldLength(product, 'title')).toBe(4);
    expect(fieldLength(product, 'typeTag')).toBe(3);
    expect(fieldLength(product, 'vendor')).toBe(0);
  });
});

describe('getCatalogStats', () => {
  it('tính một lần rồi dùng lại cho tới khi bị đánh dấu cũ', () => {
    const index = makeIndex([makeProduct('1', 'Son lì')]);
    const first = getCatalogStats(index);
    expect(getCatalogStats(index)).toBe(first);
    index.stats = null;
    const rebuilt = getCatalogStats(index);
    expect(rebuilt).not.toBe(first);
    expect(rebuilt.productCount).toBe(1);
  });
});
