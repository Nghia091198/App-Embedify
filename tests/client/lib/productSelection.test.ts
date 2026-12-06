import { describe, expect, it } from 'vitest';
import {
  confirmSelectionLabel,
  productRowLockReason,
  remainingProductSlots,
  selectionSummary,
  toggleProductSelection,
} from '@/client/lib/productSelection';

describe('remainingProductSlots', () => {
  it('trừ số sản phẩm đã có, không âm', () => {
    expect(remainingProductSlots(15, 4)).toBe(11);
    expect(remainingProductSlots(15, 15)).toBe(0);
    expect(remainingProductSlots(15, 20)).toBe(0);
    expect(remainingProductSlots(0, 0)).toBe(0);
  });
});

describe('toggleProductSelection', () => {
  it('thêm khi còn chỗ, bỏ chọn khi đã chọn', () => {
    expect(toggleProductSelection([], 'a', 2)).toEqual(['a']);
    expect(toggleProductSelection(['a'], 'b', 2)).toEqual(['a', 'b']);
    expect(toggleProductSelection(['a', 'b'], 'a', 2)).toEqual(['b']);
  });

  it('hết chỗ thì không thêm được nữa nhưng vẫn bỏ chọn được', () => {
    expect(toggleProductSelection(['a', 'b'], 'c', 2)).toEqual(['a', 'b']);
    expect(toggleProductSelection(['a', 'b'], 'b', 2)).toEqual(['a']);
  });

  it('không còn chỗ nào (0) thì không chọn được gì', () => {
    expect(toggleProductSelection([], 'a', 0)).toEqual([]);
  });

  it('không sửa mảng gốc', () => {
    const original = ['a'];
    const next = toggleProductSelection(original, 'b', 3);
    expect(original).toEqual(['a']);
    expect(next).not.toBe(original);
    expect(toggleProductSelection(original, 'c', 1)).not.toBe(original);
  });

  it('giữ thứ tự chọn', () => {
    expect(toggleProductSelection(toggleProductSelection(['c'], 'a', 5), 'b', 5)).toEqual(['c', 'a', 'b']);
  });
});

describe('productRowLockReason', () => {
  const base = { inBlock: false, selected: false, selectedCount: 0, remaining: 3, max: 15 };

  it('sản phẩm đã có trong block luôn bị khoá, kèm lý do', () => {
    expect(productRowLockReason({ ...base, inBlock: true })).toBe('Đã có trong block');
    expect(productRowLockReason({ ...base, inBlock: true, selected: true, selectedCount: 3 })).toBe('Đã có trong block');
  });

  it('còn chỗ thì không khoá', () => {
    expect(productRowLockReason(base)).toBeNull();
    expect(productRowLockReason({ ...base, selectedCount: 2 })).toBeNull();
  });

  it('đã chọn đủ chỗ còn lại thì khoá các dòng chưa chọn, nói rõ số chỗ', () => {
    expect(productRowLockReason({ ...base, selectedCount: 3 })).toBe('Đã chọn đủ 3 chỗ còn lại');
  });

  it('dòng đã được chọn không bị khoá để còn bỏ chọn được', () => {
    expect(productRowLockReason({ ...base, selected: true, selectedCount: 3 })).toBeNull();
  });

  it('block đã đầy từ đầu thì nói rõ số sản phẩm tối đa', () => {
    expect(productRowLockReason({ ...base, remaining: 0, max: 12 })).toBe('Block đã đủ 12 sản phẩm');
  });
});

describe('selectionSummary và confirmSelectionLabel', () => {
  it('N đã chọn · còn chỗ M', () => {
    expect(selectionSummary(0, 11)).toBe('0 đã chọn · còn chỗ 11');
    expect(selectionSummary(3, 11)).toBe('3 đã chọn · còn chỗ 8');
    expect(selectionSummary(11, 11)).toBe('11 đã chọn · còn chỗ 0');
    expect(selectionSummary(5, 3)).toBe('5 đã chọn · còn chỗ 0');
  });

  it('nhãn nút Thêm N sản phẩm; N = 0 thì nhãn chung', () => {
    expect(confirmSelectionLabel(0)).toBe('Thêm sản phẩm');
    expect(confirmSelectionLabel(1)).toBe('Thêm 1 sản phẩm');
    expect(confirmSelectionLabel(7)).toBe('Thêm 7 sản phẩm');
  });
});
