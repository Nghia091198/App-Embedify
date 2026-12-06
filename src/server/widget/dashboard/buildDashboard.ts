import { CONTENT_TYPES, type ContentType } from '../../../shared/constants/contentType.js';
import type { DashboardAttentionItem, DashboardStats } from '../../../shared/types/widget.js';
import { summarizeBlockStats } from '../../db/widgetBlockCounts.js';
import type { DashboardBlockRow } from '../../db/widgetDashboard.js';

export interface DashboardSummary {
  stats: DashboardStats;
  attention: Omit<DashboardAttentionItem, 'title'>[];
}

export function dashboardContentKey(type: ContentType, id: string): string {
  return `${type}:${id}`;
}

export function buildDashboardSummary(rows: readonly DashboardBlockRow[], attentionLimit: number): DashboardSummary {
  const contentsWithBlocks: Record<ContentType, number> = { article: 0, page: 0, product: 0 };
  const attention: DashboardSummary['attention'] = [];
  let blockCount = 0;
  let productCount = 0;
  let outOfStockCount = 0;

  for (const type of CONTENT_TYPES) {
    const ofType = rows.filter((row) => row.content_type === type);
    const stats = summarizeBlockStats(ofType);
    contentsWithBlocks[type] = stats.size;
    for (const [contentId, value] of stats) {
      blockCount += value.block_count;
      productCount += value.product_count;
      outOfStockCount += value.out_of_stock_count;
      if (value.out_of_stock_count > 0) {
        const blogId = ofType.find((row) => String(row.content_id) === contentId && row.blog_id)?.blog_id ?? null;
        attention.push({
          content_type: type,
          content_id: contentId,
          content_blog_id: blogId,
          out_of_stock_count: value.out_of_stock_count,
        });
      }
    }
  }

  attention.sort(
    (a, b) => b.out_of_stock_count - a.out_of_stock_count || a.content_id.localeCompare(b.content_id),
  );

  return {
    stats: {
      contents_with_blocks: contentsWithBlocks,
      block_count: blockCount,
      product_count: productCount,
      out_of_stock_count: outOfStockCount,
    },
    attention: attention.slice(0, attentionLimit),
  };
}
