import type { ContentType } from '../../shared/constants/contentType.js';
import { getSupabaseAdmin } from './client.js';

export interface BlockStats {
  block_count: number;
  product_count: number;
  out_of_stock_count: number;
}

export interface BlockStatsRow {
  content_id: string | number;
  product_ids: unknown;
  products_cache: unknown;
}

export const NO_BLOCK_STATS: Readonly<BlockStats> = { block_count: 0, product_count: 0, out_of_stock_count: 0 };

function asArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string') return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function isOutOfStock(snapshot: unknown): boolean {
  return typeof snapshot === 'object' && snapshot !== null && (snapshot as { available?: unknown }).available === false;
}

export function summarizeBlockStats(rows: readonly BlockStatsRow[]): Map<string, BlockStats> {
  const stats = new Map<string, BlockStats>();
  for (const row of rows) {
    const id = String(row.content_id);
    const current = stats.get(id) ?? { ...NO_BLOCK_STATS };
    current.block_count += 1;
    current.product_count += asArray(row.product_ids).length;
    current.out_of_stock_count += asArray(row.products_cache).filter(isOutOfStock).length;
    stats.set(id, current);
  }
  return stats;
}

/** Số block, số sản phẩm và số sản phẩm hết hàng của từng nội dung trong danh sách — 1 truy vấn cho cả trang danh sách. */
export async function countBlocksByContentIds(
  orgId: string,
  contentType: ContentType,
  contentIds: readonly string[],
): Promise<Map<string, BlockStats>> {
  if (contentIds.length === 0) return new Map();
  const { data, error } = await getSupabaseAdmin()
    .from('widget_blocks')
    .select('content_id, product_ids, products_cache')
    .eq('org_id', orgId)
    .eq('content_type', contentType)
    .in('content_id', [...contentIds])
    .is('deleted_at', null);
  if (error) throw error;
  return summarizeBlockStats((data ?? []) as BlockStatsRow[]);
}
