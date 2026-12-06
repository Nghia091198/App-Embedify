import { describe, expect, it } from 'vitest';
import { moveItem, nearestRectIndex } from '@/client/lib/verticalDrag';

describe('nearestRectIndex', () => {
  const rects = [
    { top: 0, height: 20 },
    { top: 40, height: 20 },
    { top: 100, height: 40 },
  ];

  it('chọn phần tử có tâm gần con trỏ nhất', () => {
    expect(nearestRectIndex(rects, 0)).toBe(0);
    expect(nearestRectIndex(rects, 12)).toBe(0);
    expect(nearestRectIndex(rects, 48)).toBe(1);
    expect(nearestRectIndex(rects, 118)).toBe(2);
  });

  it('con trỏ ngoài mép trên và dưới thì chọn phần tử đầu và cuối', () => {
    expect(nearestRectIndex(rects, -500)).toBe(0);
    expect(nearestRectIndex(rects, 5000)).toBe(2);
  });

  it('hai phần tử cách đều thì lấy phần tử đứng trước', () => {
    expect(nearestRectIndex(rects, 25)).toBe(0);
  });

  it('danh sách rỗng trả -1', () => {
    expect(nearestRectIndex([], 10)).toBe(-1);
  });

  it('một phần tử thì luôn chọn nó', () => {
    expect(nearestRectIndex([{ top: 300, height: 10 }], 0)).toBe(0);
  });
});

describe('moveItem', () => {
  it('đưa phần tử xuống và lên, các phần tử khác dịch chỗ', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(moveItem(['a', 'b'], 0, 1)).toEqual(['b', 'a']);
  });

  it('cùng vị trí thì giữ nguyên', () => {
    expect(moveItem(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'b', 'c']);
  });

  it('chỉ số ngoài phạm vi, âm, hoặc không nguyên thì không đổi', () => {
    expect(moveItem(['a', 'b', 'c'], -1, 1)).toEqual(['a', 'b', 'c']);
    expect(moveItem(['a', 'b', 'c'], 0, 3)).toEqual(['a', 'b', 'c']);
    expect(moveItem(['a', 'b', 'c'], 1.5, 0)).toEqual(['a', 'b', 'c']);
    expect(moveItem(['a', 'b', 'c'], Number.NaN, 0)).toEqual(['a', 'b', 'c']);
  });

  it('danh sách rỗng thì trả rỗng', () => {
    expect(moveItem([], 0, 0)).toEqual([]);
  });

  it('không sửa mảng gốc', () => {
    const original = ['a', 'b', 'c'];
    const moved = moveItem(original, 0, 2);
    expect(original).toEqual(['a', 'b', 'c']);
    expect(moved).not.toBe(original);
  });
});
