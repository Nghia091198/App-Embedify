import { describe, expect, it } from 'vitest';
import {
  findFirstUnsavedExistingBlockStt,
  hasUnsavedChangesOnExistingBlocks,
  serializeBlocksSignature,
} from '@/shared/lib/blockPersistSignature';
import type { WidgetBlockRow } from '@/shared/types/widget';

function block(id: string, productIds: string[], extra: Partial<WidgetBlockRow> = {}): WidgetBlockRow {
  return {
    id,
    org_id: 'o',
    content_type: 'product',
    content_id: '1',
    block_index: 0,
    title: null,
    position: 'end',
    display_type: 'grid',
    grid_desktop_cols: 4,
    grid_mobile_cols: 2,
    grid_gap_px: 12,
    slider_desktop_count: 4,
    slider_mobile_count: 1.5,
    product_ids: productIds,
    products_cache: [],
    created_at: '',
    updated_at: '',
    ...extra,
  };
}

describe('serializeBlocksSignature', () => {
  it('đổi thứ tự sản phẩm trong block làm chữ ký thay đổi (để nút Lưu bật)', () => {
    expect(serializeBlocksSignature([block('a', ['1', '2', '3'])])).not.toBe(
      serializeBlocksSignature([block('a', ['3', '1', '2'])]),
    );
  });

  it('cùng dữ liệu thì cùng chữ ký, id cục bộ không ảnh hưởng', () => {
    expect(serializeBlocksSignature([block('local-1', ['1', '2'])])).toBe(serializeBlocksSignature([block('b2', ['1', '2'])]));
  });

  it('đổi tiêu đề, vị trí hoặc kiểu hiển thị cũng đổi chữ ký', () => {
    const base = serializeBlocksSignature([block('a', ['1'])]);
    expect(serializeBlocksSignature([block('a', ['1'], { title: 'Mới' })])).not.toBe(base);
    expect(serializeBlocksSignature([block('a', ['1'], { position: 'start' })])).not.toBe(base);
    expect(serializeBlocksSignature([block('a', ['1'], { display_type: 'slider' })])).not.toBe(base);
  });

  it('id sản phẩm số được chuẩn hoá thành chuỗi', () => {
    expect(serializeBlocksSignature([block('a', [1 as unknown as string])])).toBe(serializeBlocksSignature([block('a', ['1'])]));
  });
});

describe('hasUnsavedChangesOnExistingBlocks', () => {
  const saved = serializeBlocksSignature([block('a', ['1', '2']), block('b', ['3'])]);

  it('không đổi gì thì không có thay đổi chưa lưu', () => {
    expect(hasUnsavedChangesOnExistingBlocks([block('a', ['1', '2']), block('b', ['3'])], saved)).toBe(false);
  });

  it('block mới thêm ở cuối không tính là thay đổi trên block cũ', () => {
    expect(hasUnsavedChangesOnExistingBlocks([block('a', ['1', '2']), block('b', ['3']), block('new', [])], saved)).toBe(false);
  });

  it('đổi thứ tự sản phẩm là thay đổi chưa lưu, chỉ ra đúng block', () => {
    const edited = [block('a', ['2', '1']), block('b', ['3'])];
    expect(hasUnsavedChangesOnExistingBlocks(edited, saved)).toBe(true);
    expect(findFirstUnsavedExistingBlockStt(edited, saved)).toBe(1);
    expect(findFirstUnsavedExistingBlockStt([block('a', ['1', '2']), block('b', ['4'])], saved)).toBe(2);
  });

  it('thiếu block đã lưu thì có thay đổi chưa lưu', () => {
    expect(hasUnsavedChangesOnExistingBlocks([block('a', ['1', '2'])], saved)).toBe(true);
    expect(findFirstUnsavedExistingBlockStt([block('a', ['1', '2'])], saved)).toBe(2);
  });

  it('chưa có bản lưu hoặc bản lưu hỏng', () => {
    expect(hasUnsavedChangesOnExistingBlocks([block('a', [])], '')).toBe(false);
    expect(hasUnsavedChangesOnExistingBlocks([block('a', [])], '{hỏng')).toBe(true);
    expect(findFirstUnsavedExistingBlockStt([], '')).toBe(1);
  });
});
