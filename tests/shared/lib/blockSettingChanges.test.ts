import { describe, expect, it } from 'vitest';
import { computeBlockSaveEvents, computeBlockSettingChanges } from '@/shared/lib/blockHistoryDiff.js';
import type { WidgetBlockRow } from '@/shared/types/widget.js';

function block(overrides: Partial<WidgetBlockRow> = {}): WidgetBlockRow {
  return {
    id: 'id',
    org_id: 'org1',
    content_type: 'product',
    content_id: '1',
    blog_id: null,
    block_index: 0,
    title: null,
    position: 'end',
    display_type: 'grid',
    grid_desktop_cols: 4,
    grid_mobile_cols: 2,
    grid_gap_px: 12,
    slider_desktop_count: 4,
    slider_mobile_count: 1.5,
    product_ids: [],
    products_cache: [],
    created_at: '',
    updated_at: '',
    ...overrides,
  };
}

describe('computeBlockSettingChanges', () => {
  it('không đổi gì thì rỗng', () => {
    expect(computeBlockSettingChanges(block(), block())).toEqual([]);
  });

  it('ghi từng trường đổi kèm giá trị cũ và mới', () => {
    const changes = computeBlockSettingChanges(
      block(),
      block({
        title: 'Mới',
        position: 'after_p_4',
        display_type: 'slider',
        grid_desktop_cols: 3,
        grid_mobile_cols: 1,
        slider_desktop_count: 5,
        slider_mobile_count: 2,
        grid_gap_px: 16,
      }),
    );
    expect(changes).toEqual([
      { type: 'setting_changed', field: 'title', from: null, to: 'Mới' },
      { type: 'setting_changed', field: 'position', from: 'end', to: 'after_p_4' },
      { type: 'setting_changed', field: 'display_type', from: 'grid', to: 'slider' },
      { type: 'setting_changed', field: 'grid_desktop_cols', from: 4, to: 3 },
      { type: 'setting_changed', field: 'grid_mobile_cols', from: 2, to: 1 },
      { type: 'setting_changed', field: 'slider_desktop_count', from: 4, to: 5 },
      { type: 'setting_changed', field: 'slider_mobile_count', from: 1.5, to: 2 },
      { type: 'setting_changed', field: 'grid_gap_px', from: 12, to: 16 },
    ]);
  });

  it('tiêu đề null, rỗng và toàn khoảng trắng coi là như nhau', () => {
    expect(computeBlockSettingChanges(block({ title: null }), block({ title: '' }))).toEqual([]);
    expect(computeBlockSettingChanges(block({ title: '  ' }), block({ title: null }))).toEqual([]);
  });

  it('xoá tiêu đề cho ra giá trị mới null', () => {
    expect(computeBlockSettingChanges(block({ title: 'A' }), block({ title: '' }))).toEqual([
      { type: 'setting_changed', field: 'title', from: 'A', to: null },
    ]);
  });
});

describe('computeBlockSaveEvents với setting_changes', () => {
  it('block sửa có cả setting_changes và product_changes', () => {
    const events = computeBlockSaveEvents([block({ product_ids: ['1'] })], [block({ product_ids: ['1', '2'], position: 'start' })]);
    expect(events).toHaveLength(1);
    expect(events[0]?.setting_changes).toEqual([{ type: 'setting_changed', field: 'position', from: 'end', to: 'start' }]);
    expect(events[0]?.product_changes.map((c) => c.type)).toEqual(['product_added']);
  });

  it('chỉ đổi sản phẩm thì setting_changes rỗng', () => {
    const events = computeBlockSaveEvents([block()], [block({ product_ids: ['9'] })]);
    expect(events[0]?.setting_changes).toEqual([]);
  });

  it('block thêm và block xoá không ghi setting_changes', () => {
    const added = computeBlockSaveEvents([], [block({ title: 'X' })]);
    const removed = computeBlockSaveEvents([block({ title: 'X' })], []);
    expect(added[0]?.setting_changes).toEqual([]);
    expect(removed[0]?.setting_changes).toEqual([]);
  });
});
