import { describe, expect, it } from 'vitest';
import type { DashboardBlockRow } from '@/server/db/widgetDashboard.js';
import { buildDashboardSummary, dashboardContentKey } from '@/server/widget/dashboard/buildDashboard.js';

function row(type: DashboardBlockRow['content_type'], id: string, ids: string[], soldOut = 0, blogId: string | null = null): DashboardBlockRow {
  return {
    content_type: type,
    content_id: id,
    blog_id: blogId,
    product_ids: ids,
    products_cache: ids.map((_, i) => ({ id: String(i), available: i >= soldOut })),
  };
}

describe('buildDashboardSummary', () => {
  it('không có dữ liệu thì toàn số 0', () => {
    expect(buildDashboardSummary([], 5)).toEqual({
      stats: { contents_with_blocks: { article: 0, page: 0, product: 0 }, block_count: 0, product_count: 0, out_of_stock_count: 0 },
      attention: [],
    });
  });

  it('đếm nội dung có block theo loại, không trộn id giữa các loại', () => {
    const { stats } = buildDashboardSummary(
      [row('article', '1', ['a']), row('article', '1', ['b']), row('page', '1', ['c']), row('product', '9', [])],
      5,
    );
    expect(stats.contents_with_blocks).toEqual({ article: 1, page: 1, product: 1 });
    expect(stats.block_count).toBe(4);
    expect(stats.product_count).toBe(3);
  });

  it('cộng sản phẩm hết hàng và liệt kê nội dung cần xử lý, nhiều nhất trước', () => {
    const { stats, attention } = buildDashboardSummary(
      [row('article', '1', ['a', 'b'], 1, '7'), row('page', '2', ['a', 'b', 'c'], 3), row('product', '3', ['a'])],
      5,
    );
    expect(stats.out_of_stock_count).toBe(4);
    expect(attention).toEqual([
      { content_type: 'page', content_id: '2', content_blog_id: null, out_of_stock_count: 3 },
      { content_type: 'article', content_id: '1', content_blog_id: '7', out_of_stock_count: 1 },
    ]);
  });

  it('giới hạn số mục cần xử lý', () => {
    const rows = ['1', '2', '3'].map((id) => row('page', id, ['a'], 1));
    expect(buildDashboardSummary(rows, 2).attention).toHaveLength(2);
    expect(buildDashboardSummary(rows, 2).stats.out_of_stock_count).toBe(3);
  });
});

describe('dashboardContentKey', () => {
  it('ghép loại và id', () => {
    expect(dashboardContentKey('article', '5')).toBe('article:5');
  });
});
