import { describe, expect, it } from 'vitest';
import { matchesStockFilter, parseProductStockFilter, ProductStockFilter } from '@/shared/constants/productStock';

describe('parseProductStockFilter', () => {
  it('nhận in và out', () => {
    expect(parseProductStockFilter('in')).toBe(ProductStockFilter.InStock);
    expect(parseProductStockFilter('out')).toBe(ProductStockFilter.OutOfStock);
  });

  it('giá trị khác về all', () => {
    for (const value of [undefined, null, '', 'all', 'IN', 'yes', 1, ['in'], {}]) {
      expect(parseProductStockFilter(value)).toBe(ProductStockFilter.All);
    }
  });
});

describe('matchesStockFilter', () => {
  it('all nhận mọi sản phẩm', () => {
    expect(matchesStockFilter(true, 'all')).toBe(true);
    expect(matchesStockFilter(false, 'all')).toBe(true);
    expect(matchesStockFilter(undefined, 'all')).toBe(true);
  });

  it('in nhận sản phẩm còn hàng và chưa rõ, loại hết hàng', () => {
    expect(matchesStockFilter(true, 'in')).toBe(true);
    expect(matchesStockFilter(undefined, 'in')).toBe(true);
    expect(matchesStockFilter(false, 'in')).toBe(false);
  });

  it('out chỉ nhận sản phẩm hết hàng', () => {
    expect(matchesStockFilter(false, 'out')).toBe(true);
    expect(matchesStockFilter(true, 'out')).toBe(false);
    expect(matchesStockFilter(undefined, 'out')).toBe(false);
  });
});
