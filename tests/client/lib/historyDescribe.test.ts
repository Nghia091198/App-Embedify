import { describe, expect, it } from 'vitest';
import { describeHistoryItem } from '@/client/lib/historyDescribe';
import type { BlockSettingChange, HistoryItem, ProductHistoryChange } from '@/shared/types/widget';

function item(overrides: Partial<HistoryItem> = {}): HistoryItem {
  return {
    id: 'h1',
    content_type: 'page',
    content_id: '1',
    content_blog_id: null,
    content_title: 'Trang',
    action: 'updated',
    block_index: 0,
    block_label: 'Block sản phẩm 1',
    actor: null,
    product_changes: [],
    setting_changes: [],
    created_at: '2026-11-17T03:00:00.000Z',
    ...overrides,
  };
}

const setting = (field: BlockSettingChange['field'], from: BlockSettingChange['from'], to: BlockSettingChange['to']): BlockSettingChange => ({
  type: 'setting_changed',
  field,
  from,
  to,
});

describe('describeHistoryItem', () => {
  it('đổi tiêu đề', () => {
    expect(describeHistoryItem(item({ setting_changes: [setting('title', null, 'Mới')] }))).toEqual([
      { id: 'h1:0', kind: 'edit', text: 'Đổi tiêu đề Block 1', chips: ['Trống → Mới'] },
    ]);
  });

  it('chuyển vị trí', () => {
    const [line] = describeHistoryItem(
      item({ block_index: 1, setting_changes: [setting('position', 'after_p_1', 'after_p_4')] }),
    );
    expect(line).toMatchObject({ text: 'Chuyển Block 2 tới sau đoạn 4', chips: ['Sau đoạn 1 → Sau đoạn 4'] });
  });

  it('đổi kiểu hiển thị', () => {
    const [line] = describeHistoryItem(item({ setting_changes: [setting('display_type', 'grid', 'slider')] }));
    expect(line).toMatchObject({ text: 'Đổi Block 1 từ lưới sang trượt', chips: ['Lưới → Trượt'] });
  });

  it('số cột, số slide, khoảng cách', () => {
    const lines = describeHistoryItem(
      item({
        setting_changes: [
          setting('grid_desktop_cols', 4, 3),
          setting('grid_mobile_cols', 2, 1),
          setting('slider_desktop_count', 4, 5),
          setting('slider_mobile_count', 1.5, 2),
          setting('grid_gap_px', 12, 16),
        ],
      }),
    );
    expect(lines.map((l) => l.chips[0])).toEqual(['4 → 3', '2 → 1', '4 → 5', '1.5 → 2', '12px → 16px']);
    expect(lines.map((l) => l.id)).toEqual(['h1:0', 'h1:1', 'h1:2', 'h1:3', 'h1:4']);
  });

  it('giá trị null hiện Trống', () => {
    const [line] = describeHistoryItem(item({ setting_changes: [setting('title', 'A', null)] }));
    expect(line?.chips).toEqual(['A → Trống']);
  });

  it('sản phẩm thêm, gỡ, đổi thứ tự thành các dòng riêng', () => {
    const product_changes: ProductHistoryChange[] = [
      { type: 'product_added', product_id: '1', product_title: 'A' },
      { type: 'product_removed', product_id: '2', product_title: 'B' },
      { type: 'product_moved', product_id: '3', product_title: 'C', from_index: 2, to_index: 5 },
      { type: 'product_moved', product_id: '4', product_title: 'D' },
    ];
    expect(describeHistoryItem(item({ product_changes })).map(({ kind, text, chips }) => ({ kind, text, chips }))).toEqual([
      { kind: 'add', text: 'Thêm sản phẩm vào Block 1', chips: ['A'] },
      { kind: 'delete', text: 'Gỡ sản phẩm khỏi Block 1', chips: ['B'] },
      { kind: 'edit', text: 'Đổi thứ tự sản phẩm trong Block 1', chips: ['C: 2 → 5', 'D'] },
    ]);
  });

  it('dòng cũ không có chi tiết thì một dòng Cập nhật', () => {
    expect(describeHistoryItem(item())).toEqual([{ id: 'h1:0', kind: 'edit', text: 'Cập nhật Block 1', chips: [] }]);
  });

  it('kết hợp setting và sản phẩm', () => {
    const lines = describeHistoryItem(
      item({
        setting_changes: [setting('grid_gap_px', 12, 16)],
        product_changes: [{ type: 'product_added', product_id: '1', product_title: 'A' }],
      }),
    );
    expect(lines).toHaveLength(2);
  });

  it('block thêm kèm số sản phẩm', () => {
    const product_changes: ProductHistoryChange[] = [
      { type: 'product_added', product_id: '1', product_title: 'A' },
      { type: 'product_added', product_id: '2', product_title: 'B' },
    ];
    expect(describeHistoryItem(item({ action: 'added', block_index: 2, product_changes }))).toEqual([
      { id: 'h1:0', kind: 'add', text: 'Thêm Block 3', chips: ['2 sản phẩm'] },
    ]);
    expect(describeHistoryItem(item({ action: 'added' }))[0]?.chips).toEqual([]);
  });

  it('block xoá', () => {
    expect(describeHistoryItem(item({ action: 'removed' }))).toEqual([{ id: 'h1:0', kind: 'delete', text: 'Xoá Block 1', chips: [] }]);
  });
});
