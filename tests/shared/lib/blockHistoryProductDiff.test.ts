import { describe, expect, it } from 'vitest';
import { computeProductHistoryChanges, formatProductHistoryChangeLabel } from '@/shared/lib/blockHistoryProductDiff.js';
import type { WidgetBlockRow } from '@/shared/types/widget.js';

function row(productIds: string[], titles: string[]): WidgetBlockRow {
  const now = '2026-01-01T00:00:00.000Z';
  return {
    id: 'id-0',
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
    product_ids: productIds,
    products_cache: productIds.map((id, i) => ({
      id,
      title: titles[i] ?? `P${id}`,
      handle: `p-${id}`,
      url: `/products/p-${id}`,
      description: '',
      body_html: null,
      vendor: null,
      type: null,
      tags: [],
      options: [],
      price: null,
      price_min: null,
      price_max: null,
      price_varies: false,
      compare_at_price: null,
      compare_at_price_min: null,
      compare_at_price_max: null,
      compare_at_price_varies: false,
      formatted_price: null,
      formatted_compare_at_price: null,
      available: true,
      published: true,
      published_at: null,
      created_at: null,
      updated_at: null,
      featured_image: null,
      images: [],
      variants: [],
      sku: null,
    })),
    created_at: now,
    updated_at: now,
  };
}

describe('blockHistoryProductDiff', () => {
  it('thêm và xóa sản phẩm', () => {
    const changes = computeProductHistoryChanges(row(['1'], ['A']), row(['2'], ['B']));
    expect(changes).toEqual([
      { type: 'product_removed', product_id: '1', product_title: 'A' },
      { type: 'product_added', product_id: '2', product_title: 'B' },
    ]);
  });

  it('đổi thứ tự', () => {
    const changes = computeProductHistoryChanges(row(['1', '2'], ['A', 'B']), row(['2', '1'], ['A', 'B']));
    const moved = changes.filter((c) => c.type === 'product_moved');
    expect(moved).toHaveLength(2);
    expect(moved.find((c) => c.product_id === '1')).toMatchObject({ from_index: 1, to_index: 2 });
    expect(moved.find((c) => c.product_id === '2')).toMatchObject({ from_index: 2, to_index: 1 });
  });

  it('formatProductHistoryChangeLabel', () => {
    expect(
      formatProductHistoryChangeLabel({
        type: 'product_moved',
        product_id: '1',
        product_title: 'Quần short',
        from_index: 1,
        to_index: 3,
      }),
    ).toBe('Dời sản phẩm「Quần short」từ vị trí 1 → 3');
  });
});
