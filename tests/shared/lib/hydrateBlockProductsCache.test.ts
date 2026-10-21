import { describe, expect, it } from 'vitest';
import {
  blocksNeedProductHydration,
  collectMissingProductIds,
  mergeSnapshotsIntoBlocks,
} from '@/shared/lib/hydrateBlockProductsCache.js';
import type { WidgetBlockRow } from '@/shared/types/widget.js';

function block(partial: Partial<WidgetBlockRow> & Pick<WidgetBlockRow, 'product_ids'>): WidgetBlockRow {
  return {
    id: 'b1',
    org_id: 'o1',
    content_type: 'article',
    content_id: 'c1',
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
    products_cache: partial.products_cache ?? [],
    created_at: '',
    updated_at: '',
    ...partial,
  };
}

describe('collectMissingProductIds', () => {
  it('trả id thiếu snapshot', () => {
    expect(
      collectMissingProductIds([
        block({ product_ids: ['1', '2'], products_cache: [{ id: '1' } as never] }),
      ]),
    ).toEqual(['2']);
  });

  it('không cần hydrate khi đủ cache', () => {
    const rows = [
      block({
        product_ids: ['1'],
        products_cache: [{ id: '1', title: 'A' } as never],
      }),
    ];
    expect(blocksNeedProductHydration(rows)).toBe(false);
  });
});

describe('mergeSnapshotsIntoBlocks', () => {
  it('bổ sung cache theo thứ tự product_ids', () => {
    const rows = [block({ product_ids: ['2', '1'], products_cache: [] })];
    const merged = mergeSnapshotsIntoBlocks(rows, [
      { id: '1', title: 'One' } as never,
      { id: '2', title: 'Two' } as never,
    ]);
    expect(merged[0].products_cache.map((p) => p.id)).toEqual(['2', '1']);
    expect(merged[0].products_cache[0].title).toBe('Two');
  });
});
