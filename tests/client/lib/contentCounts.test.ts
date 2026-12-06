import { describe, expect, it } from 'vitest';
import { filterCountsOf, formatCount } from '@/client/lib/contentCounts';

describe('filterCountsOf', () => {
  it('chưa có dữ liệu thì null', () => {
    expect(filterCountsOf(undefined)).toBeNull();
  });

  it('chưa có block = tổng trừ đã có block', () => {
    expect(filterCountsOf({ total: 46, configured: 12 })).toEqual({ all: 46, configured: 12, empty: 34 });
  });

  it('không âm khi số đã có block lớn hơn tổng', () => {
    expect(filterCountsOf({ total: 3, configured: 5 })).toEqual({ all: 3, configured: 5, empty: 0 });
  });

  it('không biết tổng thì chỉ còn số đã có block', () => {
    expect(filterCountsOf({ total: null, configured: 4 })).toEqual({ all: null, configured: 4, empty: null });
  });

  it('tổng bằng 0 vẫn là 0', () => {
    expect(filterCountsOf({ total: 0, configured: 0 })).toEqual({ all: 0, configured: 0, empty: 0 });
  });
});

describe('formatCount', () => {
  it('null thì null, số lớn có dấu phân cách', () => {
    expect(formatCount(null)).toBeNull();
    expect(formatCount(0)).toBe('0');
    expect(formatCount(1234)).toBe((1234).toLocaleString('vi-VN'));
  });
});
