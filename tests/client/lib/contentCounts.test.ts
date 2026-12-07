import { describe, expect, it } from 'vitest';
import { contentListTotal, filterCountsOf, formatCount, listTotalOf } from '@/client/lib/contentCounts';
import { ContentBlockStatus } from '@/shared/constants/contentStatus';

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

describe('tổng số dòng cho phân trang danh sách nội dung', () => {
  const counts = { all: 23, configured: 7, empty: 16 };
  const base = { page: 1, pageSize: 10, itemCount: 10, hasMore: true, searching: false, counts, status: undefined };

  it('theo bộ lọc trạng thái', () => {
    expect(listTotalOf(counts, undefined)).toBe(23);
    expect(listTotalOf(counts, ContentBlockStatus.Configured)).toBe(7);
    expect(listTotalOf(counts, ContentBlockStatus.Empty)).toBe(16);
    expect(listTotalOf(null, undefined)).toBeNull();
  });

  it('còn trang sau: lấy tổng từ bộ đếm', () => {
    expect(contentListTotal(base)).toBe(23);
    expect(contentListTotal({ ...base, status: ContentBlockStatus.Empty })).toBe(16);
  });

  it('hết trang: tổng là số dòng đã hiện, kể cả khi bộ đếm lệch', () => {
    expect(contentListTotal({ ...base, page: 3, itemCount: 3, hasMore: false })).toBe(23);
    expect(contentListTotal({ ...base, page: 2, itemCount: 4, hasMore: false })).toBe(14);
  });

  it('đang tìm kiếm, chưa có bộ đếm, hoặc bộ đếm nhỏ hơn số đã hiện thì không biết tổng', () => {
    expect(contentListTotal({ ...base, searching: true })).toBeNull();
    expect(contentListTotal({ ...base, counts: null })).toBeNull();
    expect(contentListTotal({ ...base, page: 3, counts: { all: 25, configured: 0, empty: 25 } })).toBeNull();
  });
});
