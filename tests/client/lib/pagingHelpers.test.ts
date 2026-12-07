import { describe, expect, it } from 'vitest';
import { pageNumbers, pageRange, totalPagesOf } from '@/client/lib/pageRange';
import { readStoredPageSize, storePageSize } from '@/client/lib/pageSizePreference';
import { indicatorBoxOf, sameIndicatorBox } from '@/client/lib/tabIndicator';

describe('pageRange', () => {
  it('tính khoảng từ trang và số dòng', () => {
    expect(pageRange({ page: 1, pageSize: 20, itemCount: 20 })).toEqual({ from: 1, to: 20 });
    expect(pageRange({ page: 2, pageSize: 20, itemCount: 20 })).toEqual({ from: 21, to: 40 });
    expect(pageRange({ page: 3, pageSize: 50, itemCount: 7 })).toEqual({ from: 101, to: 107 });
  });

  it('không có dòng hoặc tham số sai thì null', () => {
    expect(pageRange({ page: 1, pageSize: 20, itemCount: 0 })).toBeNull();
    expect(pageRange({ page: 0, pageSize: 20, itemCount: 5 })).toBeNull();
    expect(pageRange({ page: 1, pageSize: 0, itemCount: 5 })).toBeNull();
  });
});

describe('pageSizePreference', () => {
  const memory = (initial: string | null) => {
    let value = initial;
    return {
      getItem: () => value,
      setItem: (_key: string, next: string) => {
        value = next;
      },
    };
  };

  it('không có giá trị hoặc giá trị sai thì dùng 20', () => {
    expect(readStoredPageSize(memory(null))).toBe(20);
    expect(readStoredPageSize(memory('7'))).toBe(20);
    expect(readStoredPageSize(null)).toBe(20);
  });

  it('ghi rồi đọc lại', () => {
    const storage = memory(null);
    storePageSize(100, storage);
    expect(readStoredPageSize(storage)).toBe(100);
  });

  it('ghi giá trị không hợp lệ thì lưu 20', () => {
    const storage = memory(null);
    storePageSize(33, storage);
    expect(readStoredPageSize(storage)).toBe(20);
  });

  it('storage ném lỗi thì không văng', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(readStoredPageSize(broken)).toBe(20);
    expect(() => storePageSize(50, broken)).not.toThrow();
  });
});

describe('tabIndicator', () => {
  it('lấy vị trí từ phần tử, bỏ qua phần tử chưa có kích thước', () => {
    expect(indicatorBoxOf({ offsetLeft: 8, offsetWidth: 120 })).toEqual({ left: 8, width: 120 });
    expect(indicatorBoxOf({ offsetLeft: 8, offsetWidth: 0 })).toBeNull();
    expect(indicatorBoxOf(null)).toBeNull();
  });

  it('so sánh hai vị trí', () => {
    expect(sameIndicatorBox({ left: 1, width: 2 }, { left: 1, width: 2 })).toBe(true);
    expect(sameIndicatorBox({ left: 1, width: 2 }, { left: 1, width: 3 })).toBe(false);
    expect(sameIndicatorBox(null, null)).toBe(true);
    expect(sameIndicatorBox(null, { left: 0, width: 1 })).toBe(false);
  });
});

describe('pageNumbers và totalPagesOf', () => {
  it('ít trang thì hiện hết', () => {
    expect(pageNumbers(1, 1)).toEqual([1]);
    expect(pageNumbers(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('nhiều trang: đầu, cuối, trang hiện tại và hai bên, có dấu …', () => {
    expect(pageNumbers(1, 20)).toEqual([1, 2, 'gap', 20]);
    expect(pageNumbers(10, 20)).toEqual([1, 'gap', 9, 10, 11, 'gap', 20]);
    expect(pageNumbers(20, 20)).toEqual([1, 'gap', 19, 20]);
    expect(pageNumbers(3, 8)).toEqual([1, 2, 3, 4, 'gap', 8]);
  });

  it('tổng số trang làm tròn lên, tối thiểu 1', () => {
    expect(totalPagesOf(0, 20)).toBe(1);
    expect(totalPagesOf(20, 20)).toBe(1);
    expect(totalPagesOf(21, 20)).toBe(2);
    expect(totalPagesOf(128, 20)).toBe(7);
    expect(totalPagesOf(5, 0)).toBe(1);
  });
});
