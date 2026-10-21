import { describe, expect, it } from 'vitest';
import {
  blockHistoryMessageParts,
  computeBlockSaveEvents,
  formatBlockHistoryMessage,
  formatBlockLabel,
} from '@/shared/lib/blockHistoryDiff.js';
import type { WidgetBlockRow } from '@/shared/types/widget.js';

function row(block_index: number, title: string | null = null, productIds: string[] = []): WidgetBlockRow {
  const now = '2026-01-01T00:00:00.000Z';
  return {
    id: `id-${block_index}`,
    org_id: 'org1',
    content_type: 'product',
    content_id: '1',
    blog_id: null,
    block_index,
    title,
    position: 'end',
    display_type: 'grid',
    grid_desktop_cols: 4,
    grid_mobile_cols: 2,
    grid_gap_px: 12,
    slider_desktop_count: 4,
    slider_mobile_count: 1.5,
    product_ids: productIds,
    products_cache: [],
    created_at: now,
    updated_at: now,
  };
}

describe('blockHistoryDiff', () => {
  it('formatBlockLabel', () => {
    expect(formatBlockLabel(0, null)).toBe('Block sản phẩm 1');
    expect(formatBlockLabel(1, 'Khuyến mãi')).toBe('Khuyến mãi');
  });

  it('phát hiện thêm block', () => {
    const events = computeBlockSaveEvents([row(0)], [row(0), row(1)]);
    expect(events).toHaveLength(1);
    expect(events[0]?.action).toBe('added');
    expect(events[0]?.block_index).toBe(1);
    expect(events[0]?.product_changes).toEqual([]);
  });

  it('phát hiện xóa block', () => {
    const events = computeBlockSaveEvents([row(0), row(1)], [row(0)]);
    expect(events).toHaveLength(1);
    expect(events[0]?.action).toBe('removed');
    expect(events[0]?.block_index).toBe(1);
  });

  it('phát hiện cập nhật block kèm thêm SP', () => {
    const events = computeBlockSaveEvents([row(0, null, ['1'])], [row(0, null, ['1', '2'])]);
    expect(events).toHaveLength(1);
    expect(events[0]?.action).toBe('updated');
    expect(events[0]?.product_changes.some((c) => c.type === 'product_added' && c.product_id === '2')).toBe(
      true,
    );
  });

  it('formatBlockHistoryMessage', () => {
    expect(formatBlockHistoryMessage('sản phẩm test demo', 'added', 'Block sản phẩm 1')).toBe(
      'sản phẩm test demo đã thêm Block sản phẩm 1',
    );
    expect(formatBlockHistoryMessage('bài viết test', 'removed', 'Block sản phẩm 1')).toBe(
      'bài viết test đã xóa Block sản phẩm 1',
    );
  });

  it('blockHistoryMessageParts tách cụm động từ', () => {
    const parts = blockHistoryMessageParts('SP A', 'updated', 'Block sản phẩm 1');
    expect(parts.actionPhrase).toBe('đã cập nhật');
  });
});

